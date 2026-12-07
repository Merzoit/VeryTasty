import secrets
from base64 import urlsafe_b64encode

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.utils.crypto import salted_hmac

from apps.loyalty.services import get_or_create_account
from apps.users.models import User


COOKIE_NAME = 'verytasty_guest_browser'
COOKIE_SALT = 'browser-demo-login'
COOKIE_MAX_AGE = 365 * 24 * 60 * 60
IDENTITY_PREFIX = 'tmp:'


def enabled():
    return getattr(settings, 'SMS_OTP_BROWSER_DEMO', False)


def browser_key(request):
    return request.get_signed_cookie(COOKIE_NAME, default=None, salt=COOKIE_SALT, max_age=COOKIE_MAX_AGE)


def new_browser_key():
    return secrets.token_urlsafe(32)


def save_browser_key(response, key):
    response.set_signed_cookie(
        COOKIE_NAME, key, salt=COOKIE_SALT, max_age=COOKIE_MAX_AGE, path='/api/auth/',
        secure=not settings.DEBUG, httponly=True, samesite='Lax',
    )


def identity(phone, key):
    digest = salted_hmac(COOKIE_SALT, f'{key}:{phone}', algorithm='sha256').digest()
    return IDENTITY_PREFIX + urlsafe_b64encode(digest[:12]).decode()


def get_or_create_guest(identity_key, phone):
    user, created = User.objects.get_or_create(
        phone=identity_key,
        defaults={
            'unverified_phone': phone, 'status': 'unverified', 'password': make_password(None),
        },
    )
    if user.status != 'unverified' or user.contact_phone != phone or user.is_staff or not user.is_active:
        raise ValueError('Не удалось открыть профиль')
    get_or_create_account(user)
    return user, created or not user.name.strip()
