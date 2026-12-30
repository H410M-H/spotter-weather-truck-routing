import os
SECRET_KEY=os.environ.get("DJANGO_SECRET_KEY","dev-only-change-me")
DEBUG=os.environ.get("DJANGO_DEBUG","0")=="1"
ALLOWED_HOSTS=["*"]
INSTALLED_APPS=["django.contrib.contenttypes","django.contrib.auth","routing_api"]
MIDDLEWARE=["django.middleware.common.CommonMiddleware"]
ROOT_URLCONF="config.urls"
DATABASES={}
USE_TZ=True
DEFAULT_AUTO_FIELD="django.db.models.BigAutoField"
