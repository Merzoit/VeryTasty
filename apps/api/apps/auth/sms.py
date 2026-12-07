import json
import logging
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings

logger = logging.getLogger(__name__)

SMS_RU_SEND_URL = 'https://sms.ru/sms/send'
SMSC_SEND_URL = 'https://smsc.ru/sys/send.php'


class SmsError(Exception):
    """Raised when the SMS provider cannot deliver a message."""


def _digits(phone: str) -> str:
    return ''.join(ch for ch in phone if ch.isdigit())


def _post_form(url: str, payload: dict) -> dict:
    data = urllib.parse.urlencode(payload).encode('utf-8')
    request = urllib.request.Request(
        url,
        data=data,
        method='POST',
        headers={'Content-Type': 'application/x-www-form-urlencoded'},
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as exc:
        logger.error('SMS HTTP error (%s): %s', url, exc)
        raise SmsError('Не удалось отправить SMS') from exc
    except urllib.error.URLError as exc:
        logger.error('SMS network error (%s): %s', url, exc)
        raise SmsError('Не удалось отправить SMS') from exc
    except (ValueError, json.JSONDecodeError) as exc:
        logger.error('SMS invalid response (%s): %s', url, exc)
        raise SmsError('Не удалось отправить SMS') from exc


def _send_sms_ru(phone: str, message: str) -> None:
    api_key = (getattr(settings, 'SMS_RU_API_KEY', None) or '').strip()
    if not api_key:
        raise SmsError('SMS.ru не настроен (нет SMS_RU_API_KEY)')

    to = _digits(phone)
    payload = {
        'api_id': api_key,
        'to': to,
        'msg': message,
        'json': '1',
    }
    sender = (getattr(settings, 'SMS_RU_FROM', None) or '').strip()
    if sender:
        payload['from'] = sender

    body = _post_form(SMS_RU_SEND_URL, payload)

    if body.get('status') != 'OK' or body.get('status_code') != 100:
        logger.error('SMS.ru rejected send: %s', body)
        raise SmsError(body.get('status_text') or 'Не удалось отправить SMS')

    sms_info = (body.get('sms') or {}).get(to) or {}
    if sms_info and sms_info.get('status') not in (None, 'OK'):
        logger.error('SMS.ru number error for %s: %s', to, sms_info)
        raise SmsError(sms_info.get('status_text') or 'Не удалось отправить SMS')

    logger.info('SMS.ru sent to %s', phone)


def _send_smsc(phone: str, message: str) -> None:
    login = (getattr(settings, 'SMSC_LOGIN', None) or '').strip()
    password = (getattr(settings, 'SMSC_PASSWORD', None) or '').strip()
    api_key = (getattr(settings, 'SMSC_API_KEY', None) or '').strip()

    if not api_key and (not login or not password):
        raise SmsError('SMSC.ru не настроен (нужны SMSC_LOGIN+SMSC_PASSWORD или SMSC_API_KEY)')

    to = _digits(phone)
    payload = {
        'phones': to,
        'mes': message,
        'charset': 'utf-8',
        'fmt': '3',
    }
    if api_key:
        payload['apikey'] = api_key
    else:
        payload['login'] = login
        payload['psw'] = password

    sender = (getattr(settings, 'SMSC_SENDER', None) or '').strip()
    if sender:
        payload['sender'] = sender

    body = _post_form(SMSC_SEND_URL, payload)

    if body.get('error') or body.get('error_code'):
        logger.error('SMSC.ru rejected send: %s', body)
        raise SmsError(body.get('error') or 'Не удалось отправить SMS')

    logger.info('SMSC.ru sent to %s id=%s', phone, body.get('id'))


def send_sms(phone: str, message: str) -> None:
    """Send an SMS via the configured provider. Raises SmsError on failure."""
    to = _digits(phone)
    if not to:
        raise SmsError('Некорректный номер телефона')

    provider = (getattr(settings, 'SMS_PROVIDER', 'smsc') or 'smsc').strip().lower()
    if provider in ('smsc', 'smsc_ru', 'smsc.ru'):
        _send_smsc(phone, message)
    elif provider in ('sms_ru', 'smsru', 'sms.ru'):
        _send_sms_ru(phone, message)
    else:
        raise SmsError(f'Неизвестный SMS-провайдер: {provider}')


def send_otp_sms(phone: str, otp_code: str) -> None:
    # Latin avoids template/sender rejects until a branded sender is approved in SMSC.
    send_sms(phone, f'Osobo Vkysno: kod {otp_code}')
