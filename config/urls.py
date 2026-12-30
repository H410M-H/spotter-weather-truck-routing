from django.urls import path, include, re_path
from django.http import FileResponse, Http404
from django.conf import settings
def spa(request):
    f=settings.BASE_DIR/"frontend"/"dist"/"index.html"
    if not f.exists(): raise Http404("frontend not built")
    return FileResponse(open(f,"rb"),content_type="text/html")
urlpatterns=[path("backend/",include("routing_api.urls")),re_path(r"^.*$",spa)]
