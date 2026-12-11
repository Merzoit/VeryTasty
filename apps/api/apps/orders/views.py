import logging

from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .serializers import RequestSerializer
from .services import create_request, get_user_requests, get_request_by_id, update_request_status
from ..auth.admin_auth import get_staff_admin
from ..auth.auth_utils import get_user_from_request
from ..auth.phone import normalize_phone


logger = logging.getLogger(__name__)


class AllowAny(permissions.AllowAny):
    """Permission class allowing all requests."""
    pass


@api_view(['POST'])
@permission_classes([AllowAny])
def create_order(request):
    """Создаёт новую заявку от пользователя."""
    user = None
    if request.headers.get('Authorization'):
        user, error = get_user_from_request(request)
        if error:
            return error
    if user and user.status == 'demo':
        return Response(
            {'detail': 'Из тестового аккаунта нельзя отправить заказ.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    guest_name = request.data.get('guest_name') or ''
    guest_phone = request.data.get('guest_phone') or ''
    if not isinstance(guest_name, str) or len(guest_name.strip()) > 200:
        raise ValidationError({'guest_name': 'Введите имя длиной до 200 символов.'})
    if not user and not guest_name.strip():
        raise ValidationError({'guest_name': 'Укажите имя для подтверждения заказа.'})
    if guest_phone or not user:
        try:
            guest_phone = normalize_phone(guest_phone)
        except (ValueError, TypeError) as exc:
            raise ValidationError({'guest_phone': 'Укажите корректный телефон для подтверждения заказа.'}) from exc

    try:
        order = create_request(
            user=user,
            items_data=request.data.get('items', []),
            comment=request.data.get('comment', ''),
            promotion_id=request.data.get('promotion_id'),
            persons=request.data.get('persons', 1),
            payment_method=request.data.get('payment_method', 'cash'),
            guest_name=guest_name.strip(),
            guest_phone=guest_phone,
            loyalty_points=request.data.get('loyalty_points') or 0,
            fulfillment=request.data.get('fulfillment', 'pickup'),
            delivery_address=request.data.get('delivery_address', ''),
            delivery_address_token=request.data.get('delivery_address_token', ''),
            expected_delivery_fee=request.data.get('expected_delivery_fee'),
        )

        serializer = RequestSerializer(order)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    except ValidationError:
        raise
    except Exception:
        logger.exception('Could not create an order')
        return Response(
            {'detail': 'Не удалось сохранить заявку. Попробуйте позже.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(['GET'])
@permission_classes([AllowAny])
def list_orders(request):
    """Получает список заявок пользователя."""
    staff = get_staff_admin(request)
    user = None
    if not staff:
        user, error = get_user_from_request(request)
        if error:
            return error

    limit = request.query_params.get('limit', 50)
    status_filter = request.query_params.get('status')

    try:
        limit = int(limit)
        if limit > 100:
            limit = 100
    except (ValueError, TypeError):
        limit = 50

    try:
        orders = get_user_requests(
            user=user,
            limit=limit,
            status=status_filter,
            all_users=bool(staff),
        )

        serializer = RequestSerializer(orders, many=True)
        return Response(serializer.data)
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([AllowAny])
def get_order(request, pk):
    """Получает детальную информацию о заявке."""
    user = None
    if not get_staff_admin(request):
        user, error = get_user_from_request(request)
        if error:
            return error

    try:
        order = get_request_by_id(pk, user=user)

        if not order:
            return Response(
                {'error': 'Заявка не найдена'},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = RequestSerializer(order)
        return Response(serializer.data)
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['PATCH'])
@permission_classes([AllowAny])
def update_order_status(request, pk):
    """
    Обновляет статус заявки.
    Только для внутреннего использования (KDS/POS).
    """
    if not get_staff_admin(request):
        return Response({'detail': 'Войдите как администратор.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        order = get_request_by_id(pk)

        if not order:
            return Response(
                {'error': 'Заявка не найдена'},
                status=status.HTTP_404_NOT_FOUND
            )

        new_status = request.data.get('status')

        if not new_status:
            return Response(
                {'error': 'Статус не указан'},
                status=status.HTTP_400_BAD_REQUEST
            )

        order = update_request_status(order, new_status)
        serializer = RequestSerializer(order)
        return Response(serializer.data)

    except ValueError as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_400_BAD_REQUEST
        )
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
