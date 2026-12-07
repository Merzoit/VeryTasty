from django.contrib.auth import authenticate, get_user_model
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.core.signing import BadSignature, Signer


class AllowAny(permissions.AllowAny):
    pass


def get_staff_admin(request):
    token = request.headers.get('X-Admin-Token')
    if not token:
        return None
    try:
        payload = Signer(salt='admin_access_token').unsign_object(token)
    except BadSignature:
        return None
    return get_user_model().objects.filter(pk=payload.get('user_id'), is_active=True, is_staff=True).first()


@api_view(['POST'])
@permission_classes([AllowAny])
def admin_login(request):
    """Login with username/password for admin panel."""
    username = request.data.get('username', '')
    password = request.data.get('password', '')

    if not username or not password:
        return Response({
            'detail': 'Введите логин и пароль'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Authenticate with Django auth
    user = authenticate(username=username, password=password)

    if not user:
        return Response({
            'detail': 'Неверный логин или пароль'
        }, status=status.HTTP_401_UNAUTHORIZED)

    # Check if user is staff
    if not user.is_staff:
        return Response({
            'detail': 'У вас нет доступа к панели управления'
        }, status=status.HTTP_403_FORBIDDEN)

    # Generate access token
    signer = Signer(salt='admin_access_token')
    access_payload = {'user_id': user.id, 'username': user.username, 'is_staff': True}
    access_token = signer.sign_object(access_payload)

    return Response({
        'access_token': access_token,
        'user': {
            'id': user.id,
            'username': user.username,
            'name': user.get_full_name() or user.username,
            'status': 'staff',
        }
    }, status=status.HTTP_200_OK)
