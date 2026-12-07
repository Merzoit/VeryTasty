import logging

from .sms import send_otp_sms as send_otp_sms_now

logger = logging.getLogger(__name__)

try:
    from celery import shared_task
except ImportError:  # Celery is optional in this project
    def shared_task(*args, **kwargs):
        def decorator(func):
            func.delay = func
            func.apply_async = lambda *a, **k: func(*a[1:], **k) if a else func(**k)
            return func
        if len(args) == 1 and callable(args[0]) and not kwargs:
            return decorator(args[0])
        return decorator


@shared_task(
    name='auth.send_otp_sms',
    bind=True,
    max_retries=3,
    default_retry_delay=60,
)
def send_otp_sms(self, phone: str, otp_code: str) -> bool:
    """Celery wrapper around the synchronous SMS sender."""
    try:
        send_otp_sms_now(phone, otp_code)
        return True
    except Exception as exc:
        logger.error('Failed to send OTP SMS to %s: %s', phone, exc)
        if getattr(self, 'retry', None):
            raise self.retry(exc=exc)
        raise
