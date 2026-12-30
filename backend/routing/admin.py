from django.contrib import admin

from .models import Checkpoint, Route


class CheckpointInline(admin.TabularInline):
    model = Checkpoint
    extra = 0


@admin.register(Route)
class RouteAdmin(admin.ModelAdmin):
    list_display = ["name", "highway", "distance_miles", "base_duration_hours"]
    inlines = [CheckpointInline]
