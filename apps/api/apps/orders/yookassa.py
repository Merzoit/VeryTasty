import base64
import json
import os
import re
from datetime import timedelta
from urllib.request import Request as HTTPRequest, urlopen

from django.db import transaction
from django.utils import timezone

from .models import Request


class PaymentError(Exception):
    pass


def enabled():
    return (
        os.getenv('YOOKASSA_MODE') in ('test', 'live')
        and all(os.getenv(key) for key in ('YOOKASSA_SHOP_ID', 'YOOKASSA_SECRET_KEY', 'YOOKASSA_RETURN_URL'))
    )


def call_api(path, payload=None, key=None):
    credentials = f"{os.environ['YOOKASSA_SHOP_ID']}:{os.environ['YOOKASSA_SECRET_KEY']}"
    auth = base64.b64encode(credentials.encode()).decode()
    headers = {'Authorization': f'Basic {auth}', 'Content-Type': 'application/json'}
    if key:
        headers['Idempotence-Key'] = str(key)
    body = json.dumps(payload).encode() if payload is not None else None
    try:
        with urlopen(HTTPRequest('https://api.yookassa.ru/v3/payments' + path, data=body, headers=headers), timeout=10) as response:
            return json.load(response)
    except (OSError, ValueError) as exc:
        raise PaymentError('YooKassa API request failed') from exc


@transaction.atomic
def record_payment(order, payment):
    order = Request.objects.select_for_update().get(pk=order.pk)
    payment_id = payment.get('id')
    state = payment.get('status')
    if (
        not valid_payment_id(payment_id)
        or order.payment_method != 'online'
        or payment.get('amount') != {'value': f'{order.total_preview:.2f}', 'currency': 'RUB'}
        or payment.get('metadata', {}).get('checkout_key') != str(order.checkout_key)
        or payment.get('test') is not (os.getenv('YOOKASSA_MODE') == 'test')
        or (order.payment_id and order.payment_id != payment_id)
        or state not in ('pending', 'succeeded', 'canceled')
        or (state == 'succeeded' and payment.get('paid') is not True)
    ):
        raise PaymentError('Payment details do not match the order')
    if order.payment_status == 'pending':
        order.payment_id = payment_id
        order.payment_status = state
        order.save(update_fields=['payment_id', 'payment_status', 'updated_at'])
    return order


def valid_payment_id(value):
    return isinstance(value, str) and re.fullmatch(r'[0-9a-f-]{36}', value) is not None


def fetch_payment(payment_id):
    if not valid_payment_id(payment_id):
        raise PaymentError('Invalid payment ID')
    payment = call_api('/' + payment_id)
    if payment.get('id') != payment_id:
        raise PaymentError('Unexpected payment ID')
    return payment


def start_payment(order):
    if order.payment_id:
        payment = fetch_payment(order.payment_id)
    else:
        # YooKassa retains idempotency keys for 24 hours.
        if timezone.now() - order.created_at >= timedelta(hours=23):
            raise PaymentError('Checkout expired')
        payment = call_api('', {
            'amount': {'value': f'{order.total_preview:.2f}', 'currency': 'RUB'},
            'capture': True,
            'confirmation': {
                'type': 'redirect',
                'return_url': os.environ['YOOKASSA_RETURN_URL'].rstrip('/') + '/' + str(order.checkout_key),
            },
            'description': f'Заказ №{order.pk}',
            'metadata': {'checkout_key': str(order.checkout_key)},
        }, key=order.checkout_key)
    order = record_payment(order, payment)
    url = payment.get('confirmation', {}).get('confirmation_url') if order.payment_status == 'pending' else None
    return order, url
