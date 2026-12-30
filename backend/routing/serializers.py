from rest_framework import serializers

from .models import Checkpoint, Route


class CheckpointSerializer(serializers.ModelSerializer):
    class Meta:
        model = Checkpoint
        fields = [
            "id", "sequence", "name", "state", "latitude", "longitude",
            "mile_marker", "elevation_ft",
        ]


class RouteSerializer(serializers.ModelSerializer):
    checkpoint_count = serializers.IntegerField(source="checkpoints.count", read_only=True)

    class Meta:
        model = Route
        fields = [
            "id", "slug", "name", "origin", "destination", "highway",
            "distance_miles", "base_duration_hours", "cargo_note",
            "checkpoint_count",
        ]
