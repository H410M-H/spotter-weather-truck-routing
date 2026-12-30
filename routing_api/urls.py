from django.urls import path, re_path
from .views import health, routes
# Slashless canonical: Syncbay edge 308-strips trailing slashes, so
# /backend/health/ arrives as /backend/health and must match Django,
# not fall through to the SPA catch-all. Accept both forms.
urlpatterns=[re_path(r"^health/?$",health),re_path(r"^routes/?$",routes)]
