from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Request, RequestItem
from .serializers import RequestCreateSerializer


def _apply_promotion(total, promotion):
    value = Decimal(str(promotion.discount_value or 0))
    if promotion.promotion_type in ('percent', 'code'):
        return max(Decimal('0'), (total * (Decimal('100') - value) / Decimal('100')).quantize(Decimal('0.01')))
    return max(Decimal('0'), (total - value).quantize(Decimal('0.01')))


def _parse_points(value):
    try:
        points = Decimal(str(value or 0))
    except (InvalidOperation, TypeError, ValueError):
        return Decimal('0')
    return max(Decimal('0'), points)


@transaction.atomic
def create_request(
    user,
    items_data,
    comment='',
    promotion_id=None,
    guest_name='',
    guest_phone='',
    loyalty_points=0,
    payment_method='cash',
    checkout_key=None,
):
    """
    Создаёт новую заявку от пользователя.
    """
    from apps.promotions.models import Promotion

    extra_lines = []
    if guest_name:
        extra_lines.append(f'Имя: {guest_name}')
    if guest_phone:
        extra_lines.append(f'Телефон: {guest_phone}')

    promotion = None
    if promotion_id:
        now = timezone.localtime()
        promotion = Promotion.objects.filter(id=promotion_id, status='active').first()
        if promotion and promotion.start_at <= now and timezone.localtime(promotion.end_at).date() >= now.date():
            extra_lines.append(f'Акция: {promotion.title}')
        else:
            promotion = None

    if extra_lines:
        prefix = '\n'.join(extra_lines)
        comment = f'{prefix}\n{comment}'.strip() if comment else prefix

    serializer = RequestCreateSerializer(
        data={'items': items_data, 'comment': comment},
        context={'user': user}
    )
    serializer.is_valid(raise_exception=True)
    order = serializer.save()
    order.payment_method = payment_method
    order.checkout_key = checkout_key
    if payment_method == 'online':
        order.payment_status = 'pending'

    if promotion:
        order.total_preview = _apply_promotion(order.total_preview, promotion)

    spent = Decimal('0')
    requested = _parse_points(loyalty_points)
    if user and requested > 0:
        from apps.loyalty.services import create_transaction, get_account_balance

        account = get_account_balance(user)
        available = Decimal(str(account.balance_cached or 0))
        spent = min(requested, available, order.total_preview).quantize(Decimal('0.01'))
        if spent > 0:
            create_transaction(
                user=user,
                transaction_type='spend',
                amount=-spent,
                idempotency_key=f'order-{order.id}-spend',
                reference_type='order',
                reference_id=str(order.id),
                comment=f'Списание за заявку #{order.id}',
            )
            order.total_preview = (order.total_preview - spent).quantize(Decimal('0.01'))
            bonus_line = f'Списано бонусов: {spent}'
            order.comment = f'{order.comment}\n{bonus_line}'.strip() if order.comment else bonus_line

    if payment_method == 'online' and order.total_preview <= 0:
        raise ValidationError({'detail': 'Сумма онлайн-оплаты должна быть больше нуля.'})
    order.save(update_fields=['total_preview', 'comment', 'payment_method', 'checkout_key', 'payment_status'])
    return order


def get_user_requests(user, limit=50, status=None, *, all_users=False):
    """
    Получает список заявок пользователя.
    
    Args:
        user: User instance
        limit: max number of requests
        status: optional status filter
        
    Returns:
        QuerySet of Request
    """
    queryset = Request.objects.select_related('user').prefetch_related('items')
    if not all_users:
        queryset = queryset.filter(user=user)
    
    if status:
        queryset = queryset.filter(status=status)
    
    return queryset.order_by('-created_at')[:limit]


def get_request_by_id(request_id, user=None):
    """
    Получает заявку по ID.
    
    Args:
        request_id: int
        user: optional User instance to check ownership
        
    Returns:
        Request instance or None
    """
    queryset = Request.objects.filter(
        id=request_id
    ).select_related('user').prefetch_related('items')
    
    if user:
        queryset = queryset.filter(user=user)
    
    return queryset.first()


def update_request_status(request_obj, new_status, staff_user=None):
    """
    Обновляет статус заявки.
    
    Args:
        request_obj: Request instance
        new_status: str
        staff_user: optional StaffUser
        
    Returns:
        Request instance
    """
    from apps.orders.models import Request as RequestModel
    
    if new_status not in dict(RequestModel.STATUS_CHOICES):
        raise ValueError(f'Invalid status: {new_status}')
    if (
        request_obj.payment_method == 'online'
        and request_obj.payment_status != 'succeeded'
        and new_status not in (RequestModel.STATUS_NEW, RequestModel.STATUS_CANCELLED)
    ):
        raise ValueError('Дождитесь подтверждения онлайн-оплаты.')
    
    request_obj.status = new_status
    request_obj.save(update_fields=['status', 'updated_at'])
    
    return request_obj
