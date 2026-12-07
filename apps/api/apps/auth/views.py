import logging

from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response

from apps.users.models import User

from . import browser_demo
from .models import OTPSession
from .services import (
    create_otp_session,
    create_refresh_token,
    get_demo_guest,
    get_or_create_guest,
    is_demo_phone,
    refresh_otp_session,
    revoke_refresh_token,
    seconds_until_resend,
    use_demo_otp,
    verify_otp_session,
)
from .sms import SmsError, send_otp_sms
from .serializers import (
    OTPRequestSerializer,
    OTPVerifySerializer,
    TokenRefreshSerializer,
    LogoutSerializer,
    UserMeSerializer,
    UserUpdateSerializer,
)

logger = logging.getLogger(__name__)


def authenticate_request(request):
    """
    Аутентифицирует запрос используя signed tokens.
    Возвращает (user, error_response).
    Если error_response не None - запрос не аутентифицирован.
    """
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    
    if not auth_header.startswith('Bearer '):
        return None, Response(
            {'detail': 'Учетные данные не были предоставлены.'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    token = auth_header[7:]
    
    try:
        from django.core.signing import Signer, BadSignature, SignatureExpired
        signer = Signer(salt='access_token')
        payload = signer.unsign_object(token)  # Без TTL - токен валиден пока не подделан
        
        user_id = payload.get('user_id')
        if not user_id:
            return None, Response(
                {'detail': 'Недействительный токен'},
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        user = User.objects.get(id=user_id)
        if user.status == 'demo' and not use_demo_otp(user.phone):
            return None, Response(
                {'detail': 'Тестовый вход выключен.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return user, None
        
    except (BadSignature, SignatureExpired) as e:
        logger.warning(f"Auth failed: {e}")
        return None, Response(
            {'detail': 'Недействительный или истёкший токен'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    except User.DoesNotExist:
        return None, Response(
            {'detail': 'Пользователь не найден'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    except Exception as e:
        logger.error(f"Auth error: {e}", exc_info=True)
        return None, Response(
            {'detail': f'Ошибка аутентификации: {str(e)}'},
            status=status.HTTP_401_UNAUTHORIZED
        )


class AllowAny(permissions.AllowAny):
    """Permission class allowing all requests."""
    pass


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def request_otp(request):
    """Request an OTP code for the given phone number.

    Creates an OTP session and sends the code via SMS.
    Unknown phones are registered later, on successful verification.
    """
    serializer = OTPRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    phone = serializer.validated_data['phone']

    browser_key = None
    if browser_demo.enabled():
        browser_key = browser_demo.browser_key(request) or browser_demo.new_browser_key()
        phone = browser_demo.identity(phone, browser_key)
    demo = use_demo_otp(phone)
    if is_demo_phone(phone) and not demo:
        return Response({'detail': 'Тестовый вход выключен.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    session = OTPSession.objects.filter(
        phone=phone,
        is_verified=False,
        expires_at__gt=timezone.now(),
    ).order_by('-created_at').first()

    wait_seconds = seconds_until_resend(session)
    if session and wait_seconds > 0:
        return Response({
            'detail': f'Повторная отправка возможна через {wait_seconds} сек.',
            'retry_after': wait_seconds,
        }, status=status.HTTP_429_TOO_MANY_REQUESTS)

    if not session:
        session = create_otp_session(phone)
    else:
        session = refresh_otp_session(session)

    plain_otp = getattr(session, '_plain_otp', '')
    if demo:
        logger.info('Demo OTP requested for %s', phone)
    else:
        try:
            send_otp_sms(phone, plain_otp)
        except SmsError as exc:
            logger.error('OTP SMS failed for %s: %s', phone, exc)
            session.delete()
            return Response(
                {'detail': 'Не удалось отправить SMS. Попробуйте позже.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        logger.info('OTP requested for %s', phone)

    response = Response({
        'status': 'otp_demo' if demo else 'otp_sent',
        'message': 'Тестовый код готов' if demo else 'Код отправлен по SMS',
    }, status=status.HTTP_200_OK)
    if browser_key:
        browser_demo.save_browser_key(response, browser_key)
    return response


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def verify_otp(request):
    """Verify OTP code and return access + refresh tokens.

    If user doesn't exist, creates a new user with the given phone.
    """
    serializer = OTPVerifySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    phone = serializer.validated_data['phone']
    otp_code = serializer.validated_data['otp_code']
    device_info = serializer.validated_data.get('device_info', '')

    try:
        if browser_demo.enabled():
            key = browser_demo.browser_key(request)
            if not key:
                raise ValueError('Запросите код заново в этом браузере.')
            identity_key = browser_demo.identity(phone, key)
            verify_otp_session(identity_key, otp_code)
            user, created = browser_demo.get_or_create_guest(identity_key, phone)
        elif is_demo_phone(phone):
            verify_otp_session(phone, otp_code)
            user, created = get_demo_guest(phone), False
        else:
            verify_otp_session(phone, otp_code)
            user, created = get_or_create_guest(phone)
    except ValueError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    refresh_token, plain_refresh = create_refresh_token(user, device_info)

    from django.core.signing import Signer
    signer = Signer(salt='access_token')
    access_payload = {'user_id': user.id, 'phone': user.contact_phone}
    access_token = signer.sign_object(access_payload)

    logger.info('OTP verified for %s, user created: %s', phone, created)

    return Response({
        'access_token': access_token,
        'refresh_token': plain_refresh,
        'user_created': created,
        'user': UserMeSerializer(user).data,
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def token_refresh(request):
    """Refresh access token using a valid refresh token."""
    serializer = TokenRefreshSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    token_hash = serializer.validated_data['refresh_token']

    # Find active refresh token
    from .selectors import get_active_refresh_token
    refresh = get_active_refresh_token(token_hash)

    if not refresh:
        return Response({
            'detail': 'Недействительный или истёкший refresh-токен',
        }, status=status.HTTP_401_UNAUTHORIZED)
    if refresh.user.status == 'demo' and not use_demo_otp(refresh.user.phone):
        return Response({'detail': 'Тестовый вход выключен.'}, status=status.HTTP_401_UNAUTHORIZED)

    if timezone.now() > refresh.expires_at:
        return Response({
            'detail': 'Refresh-токен истёк',
        }, status=status.HTTP_401_UNAUTHORIZED)

    # Generate new access token
    from django.core.signing import Signer
    signer = Signer(salt='access_token')
    access_payload = {'user_id': refresh.user.id, 'phone': refresh.user.contact_phone}
    access_token = signer.sign_object(access_payload)

    return Response({
        'access_token': access_token,
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def logout(request):
    """Revoke the current refresh token."""
    serializer = LogoutSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    token_hash = serializer.validated_data['refresh_token']
    revoked = revoke_refresh_token(token_hash)

    if not revoked:
        return Response({
            'detail': 'Refresh-токен не найден',
        }, status=status.HTTP_404_NOT_FOUND)

    return Response({
        'status': 'logged_out',
        'message': 'Вы вышли из аккаунта',
    }, status=status.HTTP_200_OK)


@api_view(['GET', 'PATCH'])
@permission_classes([AllowAny])  # Аутентификация внутри функции
def user_me(request):
    """Get or update current user profile."""
    # Используем отдельную функцию аутентификации
    user, error = authenticate_request(request)
    
    if error:
        return error
    
    try:
        if request.method == 'GET':
            serializer = UserMeSerializer(user)
            return Response(serializer.data)
        
        elif request.method == 'PATCH':
            if user.status == 'demo':
                return Response(
                    {'detail': 'В тестовом профиле данные только для просмотра.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            serializer = UserUpdateSerializer(user, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(UserMeSerializer(user).data)
            
    except Exception as e:
        logger.error(f"user_me error: {e}", exc_info=True)
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
