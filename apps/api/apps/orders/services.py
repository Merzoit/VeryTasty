from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework import serializers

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


def get_order_promotion(promotion_id):
    from apps.promotions.models import Promotion

    if not promotion_id:
        return None
    promotion_id = serializers.IntegerField(min_value=1).run_validation(promotion_id)
    now = timezone.localtime()
    promotion = Promotion.objects.filter(id=promotion_id, status='active').exclude(promotion_type='advert').first()
    if promotion and promotion.start_at and promotion.end_at and promotion.start_at <= now and timezone.localtime(promotion.end_at).date() >= now.date():
        return promotion
    return None


def preview_order_subtotal(items_data, promotion_id=None):
    serializer = RequestCreateSerializer(data={'items': items_data}, context={'user': None})
    serializer.is_valid(raise_exception=True)
    total = sum((item['menu_item'].price * item['qty'] for item in serializer.validated_data['items']), Decimal('0'))
    promotion = get_order_promotion(promotion_id)
    return _apply_promotion(total, promotion) if promotion else total


@transaction.atomic
def create_request(
    user,
    items_data,
    comment='',
    promotion_id=None,
    guest_name='',
    guest_phone='',
    loyalty_points=0,
    persons=1,
    payment_method='cash',
    fulfillment='pickup',
    delivery_address='',
    delivery_address_token='',
    expected_delivery_fee=None,
):
    """
    Создаёт новую заявку от пользователя.
    """
    if fulfillment not in ('pickup', 'delivery'):
        raise ValidationError({'fulfillment': 'Выберите доставку или самовывоз.'})
    if not isinstance(delivery_address, str) or len(delivery_address.strip()) > 500:
        raise ValidationError({'delivery_address': 'Адрес должен содержать не более 500 символов.'})
    if fulfillment == 'delivery' and not delivery_address.strip():
        raise ValidationError({'delivery_address': 'Укажите адрес доставки.'})
    from apps.notifications.max_orders import PAYMENT_LABELS

    persons = serializers.IntegerField(min_value=1, max_value=100).run_validation(persons)
    if not isinstance(payment_method, str) or payment_method not in PAYMENT_LABELS:
        raise ValidationError({'payment_method': 'Выберите способ оплаты.'})
    customer_comment = comment
    extra_lines = [f'Кол-во персон: {persons}', f'Тип оплаты: {PAYMENT_LABELS[payment_method]}']
    if guest_name:
        extra_lines.append(f'Имя: {guest_name}')
    if guest_phone:
        extra_lines.append(f'Телефон: {guest_phone}')

    promotion = get_order_promotion(promotion_id)
    if promotion:
        extra_lines.append(f'Акция: {promotion.title}')

    if extra_lines:
        prefix = '\n'.join(extra_lines)
        comment = f'{prefix}\n{comment}'.strip() if comment else prefix

    serializer = RequestCreateSerializer(
        data={'items': items_data, 'comment': comment},
        context={'user': user}
    )
    serializer.is_valid(raise_exception=True)
    order = serializer.save()

    if promotion:
        order.total_preview = _apply_promotion(order.total_preview, promotion)

    order.fulfillment = fulfillment
    order.delivery_fee = Decimal('0.00')
    if fulfillment == 'delivery':
        from .address_lookup import read_confirmed_address
        from .zones import resolve_delivery_zone

        confirmed = read_confirmed_address(delivery_address_token)
        if delivery_address.strip() != confirmed['address']:
            raise ValidationError({'delivery_address': 'Адрес изменён. Выберите его из подсказок ещё раз.'})
        zone = resolve_delivery_zone(confirmed, lock=True)
        if not zone:
            raise ValidationError({'delivery_address': 'Мы не доставляем в эту зону. Выберите самовывоз.'})
        order.delivery_address = confirmed['address']
        order.delivery_zone_name = zone.name
        from .delivery import calculate_zone_fee
        order.delivery_fee = calculate_zone_fee(zone, order.total_preview)
    if expected_delivery_fee is not None:
        try:
            quoted_fee = Decimal(str(expected_delivery_fee))
            matches = quoted_fee.is_finite() and quoted_fee == order.delivery_fee
        except (InvalidOperation, ValueError, TypeError):
            matches = False
        if not matches:
            raise ValidationError({'detail': 'Стоимость доставки изменилась. Проверьте сумму и повторите заказ.'})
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

    order.total_preview += order.delivery_fee
    order.save(update_fields=['total_preview', 'comment', 'fulfillment', 'delivery_address', 'delivery_fee', 'delivery_zone_name'])
    from apps.notifications.max_orders import enqueue_order

    enqueue_order(
        order, name=guest_name or getattr(user, 'name', ''),
        phone=guest_phone or getattr(user, 'phone', ''), persons=persons,
        payment_method=payment_method, comment=customer_comment,
    )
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
    
    request_obj.status = new_status
    request_obj.save()
    
    return request_obj
