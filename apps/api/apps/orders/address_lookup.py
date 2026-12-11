"""Server-side address suggestions and signed, confirmed DaData addresses."""
import hashlib
import json
import os
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.conf import settings
from django.core import signing
from django.core.cache import cache
from rest_framework.exceptions import APIException, ValidationError

SUGGESTION_SALT = 'delivery-address-suggestion-v1'
ADDRESS_SALT = 'delivery-confirmed-address-v1'
ADDRESS_MAX_AGE = 30 * 60


class AddressLookupUnavailable(APIException):
    status_code = 503
    default_detail = 'Сервис проверки адреса временно недоступен. Повторите попытку.'


def _api_key():
    key = os.environ.get('DADATA_API_KEY', '').strip()
    if not key and settings.DEBUG:
        path = Path(settings.BASE_DIR) / '.dadata_key'
        if path.is_file():
            key = path.read_text(encoding='utf-8').strip()
    if not key:
        raise AddressLookupUnavailable()
    return key


def _suggest(query, count):
    key = _api_key()
    cache_key = 'delivery-dadata:' + hashlib.sha256(f'{count}:{query}'.encode()).hexdigest()
    cached = cache.get(cache_key)
    if cached is not None:
        return cached
    request = Request(
        'https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address',
        data=json.dumps({'query': query, 'count': count, 'division': 'administrative',
                         'locations_boost': [{'kladr_id': '7700000000000'}, {'kladr_id': '5000000000000'}]}).encode(),
        headers={'Authorization': f'Token {key}', 'Content-Type': 'application/json', 'Accept': 'application/json'},
    )
    try:
        with urlopen(request, timeout=6) as response:
            result = json.load(response)
        suggestions = result['suggestions']
        if not isinstance(suggestions, list) or not all(
            isinstance(item, dict) and isinstance(item.get('value'), str)
            and isinstance(item.get('data'), dict) for item in suggestions
        ):
            raise ValueError('Invalid suggestions')
    except (HTTPError, URLError, TimeoutError, ValueError, KeyError, OSError):
        # Do not log addresses, credentials or provider response bodies.
        raise AddressLookupUnavailable() from None
    cache.set(cache_key, suggestions, 300 if count == 1 else 60)
    return suggestions


def suggest_addresses(query):
    results = []
    for item in _suggest(query, 5):
        query = item.get('unrestricted_value') or item.get('value')
        if not isinstance(query, str) or len(query) > 300:
            continue
        results.append({'value': item['value'], 'suggestion_token': signing.dumps(query, salt=SUGGESTION_SALT)})
    return results


def confirm_address(token):
    try:
        query = signing.loads(token, salt=SUGGESTION_SALT, max_age=600)
    except signing.BadSignature:
        raise ValidationError({'address': 'Выберите адрес из подсказок ещё раз.'}) from None
    results = _suggest(query, 1)
    if len(results) != 1:
        raise ValidationError({'address': 'Не удалось уточнить адрес. Выберите другой вариант.'})
    result = results[0]
    data = result.get('data') or {}
    if (result.get('unrestricted_value') or result.get('value')) != query:
        raise ValidationError({'address': 'Адрес изменился при уточнении. Выберите его из подсказок ещё раз.'})
    if not data.get('house'):
        raise ValidationError({'address': 'Укажите улицу и номер дома, затем выберите полный адрес.'})
    district = data.get('city_district')
    if not district:
        district = (((data.get('divisions') or {}).get('administrative') or {}).get('city_district') or {}).get('name')
    address = {
        'address': result['value'], 'region': (data.get('region_kladr_id') or '')[:2],
        'city': data.get('city') or '', 'settlement': data.get('settlement') or '',
        'district': district or '',
    }
    address['address_token'] = signing.dumps(address, salt=ADDRESS_SALT, compress=True)
    return address


def read_confirmed_address(token):
    if not isinstance(token, str) or not token or len(token) > 4000:
        raise ValidationError({'address': 'Выберите адрес из подсказок.'})
    try:
        return signing.loads(token, salt=ADDRESS_SALT, max_age=ADDRESS_MAX_AGE)
    except signing.BadSignature:
        raise ValidationError({'address': 'Проверка адреса истекла. Выберите адрес из подсказок ещё раз.'}) from None
