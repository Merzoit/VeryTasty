import os
from .regcloud_runtime import *

options = {"sslmode": os.environ.get("DB_SSLMODE", "require"), "connect_timeout": 8}
if os.environ.get("DB_SSLROOTCERT"):
    options["sslrootcert"] = os.environ["DB_SSLROOTCERT"]
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql",
    "NAME": os.environ["DB_NAME"],
    "USER": os.environ["DB_USER"],
    "PASSWORD": os.environ["DB_PASSWORD"],
    "HOST": os.environ["DB_HOST"],
    "PORT": os.environ["DB_PORT"],
    "OPTIONS": options,
}}
if os.environ.get("SQLITE_MIGRATION_SOURCE"):
    DATABASES["sqlite_source"] = {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": os.environ["SQLITE_MIGRATION_SOURCE"],
    }
