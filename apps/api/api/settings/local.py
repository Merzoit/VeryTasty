"""
Local development settings.
"""

import os

from .base import *  # noqa: F401,F403

DEBUG = True

# Isolated local data; production continues to use regcloud_database.
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}
STATICFILES_DIRS = []
# По умолчанию демо-код 000000; на проде с SMSC выставить SMS_OTP_DEMO=false в env/PM2
SMS_OTP_DEMO = os.environ.get('SMS_OTP_DEMO', 'true').lower() in ('1', 'true', 'yes')

ALLOWED_HOSTS = ['*']

LANGUAGE_CODE = 'ru-ru'
TIME_ZONE = 'Europe/Moscow'

# Celery - use in-memory broker if Redis is not available
CELERY_TASK_ALWAYS_EAGER = True
CELERY_BROKER_URL = 'memory://'
CELERY_RESULT_BACKEND = 'cache+memory://'

# Email backend for local development (console)
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

# CORS - allow Next.js dev server
CORS_ALLOWED_ORIGINS = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3002',
    'http://127.0.0.1:3002',
]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_METHODS = [
    'GET',
    'POST',
    'PATCH',
    'OPTIONS',
    'DELETE',
]
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
    'x-admin-token',
]
