import hashlib
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.utils import timezone

from apps.users.models import User

from .models import OTPSession, RefreshToken
from . import browser_demo
from .phone import lookup_variants

logger = logging.getLogger(__name__)

OTP_LENGTH = 6
OTP_TTL_SECONDS = 300  # 5 minutes
OTP_RESEND_SECONDS = 60
TOKEN_TTL_DAYS = 30


def is_demo_phone(phone: str) -> bool:
    return bool(phone) and phone == getattr(settings, 'SMS_OTP_DEMO_PHONE', '')


def use_demo_otp(phone: str) -> bool:
    if phone.startswith(browser_demo.IDENTITY_PREFIX):
        return browser_demo.enabled()
    if not getattr(settings, 'SMS_OTP_DEMO', False):
        return False
    if getattr(settings, 'SMS_OTP_DEMO_PHONE', ''):
        return is_demo_phone(phone)
    return settings.DEBUG


def generate_otp() -> str:
    """Generate a numeric OTP code."""
    otp = secrets.randbelow(10 ** OTP_LENGTH - 1) + 1
    return str(otp).zfill(OTP_LENGTH)


def hash_otp(otp: str) -> str:
    """Hash OTP for secure storage."""
    return hashlib.sha256(otp.encode()).hexdigest()


def _plain_otp(phone: str) -> str:
    return '000000' if use_demo_otp(phone) else generate_otp()


def create_otp_session(phone: str) -> OTPSession:
    """Create a new OTP session with a generated code.

    Returns:
        OTPSession with the plain OTP code set as _plain_otp attribute.
    """
    otp = _plain_otp(phone)
    expires_at = timezone.now() + timedelta(seconds=OTP_TTL_SECONDS)

    session = OTPSession.objects.create(
        phone=phone,
        otp_hash=hash_otp(otp),
        expires_at=expires_at,
    )
    session._plain_otp = otp
    return session


def refresh_otp_session(session: OTPSession) -> OTPSession:
    """Regenerate OTP for an existing unverified session."""
    otp = _plain_otp(session.phone)
    session.otp_hash = hash_otp(otp)
    session.expires_at = timezone.now() + timedelta(seconds=OTP_TTL_SECONDS)
    session.created_at = timezone.now()
    session.attempts = 0
    session.save(update_fields=['otp_hash', 'expires_at', 'created_at', 'attempts'])
    session._plain_otp = otp
    return session


def seconds_until_resend(session: OTPSession | None) -> int:
    if not session:
        return 0
    elapsed = (timezone.now() - session.created_at).total_seconds()
    remaining = OTP_RESEND_SECONDS - elapsed
    return int(remaining) if remaining > 0 else 0


def verify_otp_session(phone: str, otp: str) -> OTPSession:
    """Verify an OTP code.

    Raises:
        ValueError: If OTP is invalid, expired, or max attempts reached.
    """
    session = OTPSession.objects.filter(
        phone=phone,
        is_verified=False,
    ).order_by('-created_at').first()

    if not session:
        raise ValueError('OTP-сессия не найдена')

    if session.attempts >= session.max_attempts:
        raise ValueError('Превышено максимальное количество попыток')

    if timezone.now() > session.expires_at:
        raise ValueError('OTP-код истёк')

    if (otp == '000000' and not use_demo_otp(phone)) or session.otp_hash != hash_otp(otp):
        session.attempts += 1
        session.save(update_fields=['attempts'])
        raise ValueError('Неверный OTP-код')

    if not OTPSession.objects.filter(pk=session.pk, is_verified=False).update(is_verified=True):
        raise ValueError('OTP-код уже использован')
    session.is_verified = True
    return session


def get_demo_guest(phone: str) -> User:
    user, _ = User.objects.get_or_create(
        phone=phone,
        defaults={'name': 'Тестовый гость', 'status': 'demo', 'password': make_password(None)},
    )
    if user.status != 'demo' or not user.is_active or user.is_staff:
        raise ValueError('Тестовый аккаунт недоступен')
    return user


def get_or_create_guest(phone: str) -> tuple[User, bool]:
    """Find a guest by phone variants or register a new one."""
    from apps.loyalty.services import get_or_create_account

    variants = lookup_variants(phone)
    user = User.objects.filter(phone__in=variants).order_by('id').first()
    created = False
    if user:
        if user.phone != phone and not User.objects.filter(phone=phone).exclude(pk=user.pk).exists():
            user.phone = phone
            user.save(update_fields=['phone', 'updated_at'])
    else:
        user = User.objects.create(phone=phone, name='')
        created = True

    get_or_create_account(user)
    return user, created


def create_refresh_token(user, device_info: str = '') -> tuple[RefreshToken, str]:
    """Create a new opaque refresh token.

    Returns:
        Tuple of (RefreshToken instance, plain token string).
    """
    plain_token = secrets.token_hex(32)
    token_hash = hashlib.sha256(plain_token.encode()).hexdigest()
    expires_at = timezone.now() + timedelta(days=TOKEN_TTL_DAYS)

    token = RefreshToken.objects.create(
        user=user,
        token_hash=token_hash,
        device_info=device_info,
        expires_at=expires_at,
    )
    return token, plain_token


def revoke_refresh_token(token_hash: str) -> bool:
    """Revoke a refresh token by its hash."""
    return RefreshToken.objects.filter(
        token_hash=token_hash,
        is_revoked=False,
    ).update(is_revoked=True) > 0


def rotate_refresh_token(old_token_hash: str, user, device_info: str = ''):
    """Revoke old refresh token and create a new one."""
    revoke_refresh_token(old_token_hash)
    return create_refresh_token(user, device_info)
