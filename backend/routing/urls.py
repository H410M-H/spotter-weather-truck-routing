from django.urls import path

from . import views

urlpatterns = [
    path("health/", views.health, name="health"),
    path("routes/", views.route_list, name="route-list"),
    path("routes/<slug:slug>/", views.route_detail, name="route-detail"),
    path("routes/<slug:slug>/best-window/", views.best_window, name="best-window"),
    path("heatmap/", views.heatmap, name="heatmap"),
    path("compare/", views.compare, name="compare"),
]
