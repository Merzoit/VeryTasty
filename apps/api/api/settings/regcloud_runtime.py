from .base import *

DEBUG = False
ALLOWED_HOSTS = ["osobovkysno.ru", "www.osobovkysno.ru", "127.0.0.1"]
CSRF_TRUSTED_ORIGINS = ["https://osobovkysno.ru", "https://www.osobovkysno.ru"]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = True
SMS_OTP_DEMO = os.environ.get('SMS_OTP_DEMO') == 'true'
SMS_OTP_DEMO_PHONE = os.environ.get('SMS_OTP_DEMO_PHONE', '')
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": "/var/lib/verytasty/db.sqlite3"}}
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_ROOT = "/var/lib/verytasty/media"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
AWS_ACCESS_KEY_ID = AWS_SECRET_ACCESS_KEY = ""
AWS_S3_ACCESS_KEY_ID = AWS_S3_SECRET_ACCESS_KEY = ""
for handler in LOGGING["handlers"].values():
    if "filename" in handler:
        handler["filename"] = "/var/lib/verytasty/django.log"

SMS_OTP_BROWSER_DEMO = os.environ.get("SMS_OTP_BROWSER_DEMO") == "true"
