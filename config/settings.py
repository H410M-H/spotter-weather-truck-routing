import os
SECRET_KEY=os.environ.get("DJANGO_SECRET_KEY","dev-only-change-me")
DEBUG=os.environ.get("DJANGO_DEBUG","0")=="1"
ALLOWED_HOSTS=["*"]
INSTALLED_APPS=["django.contrib.contenttypes","django.contrib.auth","routing_api"]
MIDDLEWARE=["django.middleware.common.CommonMiddleware","whitenoise.middleware.WhiteNoiseMiddleware"]
ROOT_URLCONF="config.urls"
DATABASES={}
USE_TZ=True
APPEND_SLASH=False  # edge strips trailing slashes; never redirect API calls
DEFAULT_AUTO_FIELD="django.db.models.BigAutoField"

import pathlib
BASE_DIR=pathlib.Path(__file__).resolve().parent.parent
STATIC_URL="/assets/"
STATIC_ROOT=BASE_DIR/"staticfiles"
WHITENOISE_ROOT=BASE_DIR/"frontend"/"dist"
