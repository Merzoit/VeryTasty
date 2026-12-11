import json
import os
import ssl
from datetime import timedelta
from decimal import Decimal
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from .models import OutboxEvent


EVENT_TYPE = 'max.order.created'
PAYMENT_LABELS = {'cash': 'Наличные', 'card': 'Картой при получении', 'online': 'Онлайн (проверьте статус оплаты в заказе)'}


def build_order_message(order, *, name, phone, persons, payment_method, comment):
    url = f"https://osobovkysno.ru/admin-panel/orders?order={order.pk}"
    lines = [
        f'ЗАКАЗ № {order.pk} — {url}',
        '',
        f"Дата: {timezone.localtime(order.created_at).strftime('%d-%m-%Y %H:%M')}",
        f'Сумма: {order.total_preview:.2f} р.',
        f"Тип: {'ДОСТАВКА' if order.fulfillment == 'delivery' else 'САМОВЫВОЗ'}",
    ]
    if order.fulfillment == 'delivery':
        lines += [f'Адрес: {order.delivery_address}', f'Зона: {order.delivery_zone_name}', f'Доставка: {order.delivery_fee:.2f} р.']
    lines += ['', 'Детали заказа']
    subtotal = Decimal('0')
    for item in order.items.select_related('menu_item'):
        portion = ''
        if item.menu_item:
            quantity = format(item.menu_item.quantity.normalize(), 'f')
            portion = f' ({quantity} {item.menu_item.unit})'
        total = item.price_snapshot * item.qty
        subtotal += total
        lines.append(f'{item.name_snapshot}{portion} | {item.price_snapshot:.2f} x {item.qty} = {total:.2f} р.')
    discount = subtotal + order.delivery_fee - order.total_preview
    if discount > 0:
        lines.append(f'Скидки и бонусы: {discount:.2f} р.')
    lines += [
        '', 'Контактные данные', f'Имя: {name or "—"}', f'Телефон: {phone or "—"}',
        '', 'Дополнительная информация', f'Кол-во персон: {persons}',
        '', 'Оплата', f'Тип оплаты: {PAYMENT_LABELS[payment_method]}',
    ]
    if comment:
        lines += ['', 'Комментарий к заказу', comment]
    return '\n'.join(lines)


def enqueue_order(order, *, name='', phone='', persons=1, payment_method='cash', comment=''):
    recipient = os.getenv('MAX_ORDER_RECIPIENT_ID')
    if not recipient or not os.getenv('MAX_BOT_TOKEN'):
        return
    text = build_order_message(order, name=name, phone=phone, persons=persons, payment_method=payment_method, comment=comment)
    parts = [text[i:i + 3500] for i in range(0, len(text), 3500)]
    OutboxEvent.objects.create(
        type=EVENT_TYPE, aggregate_id=str(order.pk),
        payload_json={'user_id': int(recipient), 'parts': parts, 'sent_parts': 0},
    )


def send_message(user_id, text):
    context = ssl.create_default_context()
    ca_file = os.getenv('MAX_CA_FILE')
    if ca_file:
        context.load_verify_locations(cafile=ca_file)
    request = Request(
        'https://platform-api2.max.ru/messages?' + urlencode({'user_id': user_id}),
        data=json.dumps({'text': text, 'notify': True}).encode(),
        headers={'Authorization': os.environ['MAX_BOT_TOKEN'], 'Content-Type': 'application/json'},
    )
    with urlopen(request, timeout=12, context=context) as response:
        result = json.load(response)
    if not result.get('message', {}).get('body', {}).get('mid'):
        raise ValueError('MAX did not confirm delivery')


def process_pending(limit=20):
    processed = 0
    for _ in range(limit):
        with transaction.atomic():
            event = (
                OutboxEvent.objects.select_for_update(skip_locked=True)
                .filter(type=EVENT_TYPE, status='pending')
                .filter(Q(next_attempt_at__isnull=True) | Q(next_attempt_at__lte=timezone.now()))
                .order_by('pk').first()
            )
            if event is None:
                break
            data = event.payload_json
            event.attempts += 1
            try:
                index = data['sent_parts']
                text = data['parts'][index]
                if index:
                    text = f'ЗАКАЗ № {event.aggregate_id} (продолжение)\n\n' + text
                send_message(data['user_id'], text)
                data['sent_parts'] += 1
                data.pop('last_error', None)
                event.status = 'sent' if data['sent_parts'] == len(data['parts']) else 'pending'
                event.next_attempt_at = None
            except Exception as exc:
                # Keep credentials, response bodies and customer data out of logs.
                data['last_error'] = type(exc).__name__
                event.next_attempt_at = timezone.now() + timedelta(seconds=min(3600, 15 * 2 ** min(event.attempts, 8)))
            event.save(update_fields=['payload_json', 'status', 'attempts', 'next_attempt_at', 'updated_at'])
            processed += 1
    return processed
