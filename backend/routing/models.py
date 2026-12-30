from django.db import models


class Route(models.Model):
    """A freight lane between two hubs, e.g. Chicago -> Dallas."""

    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=120)
    origin = models.CharField(max_length=80)
    destination = models.CharField(max_length=80)
    highway = models.CharField(max_length=60, help_text="Primary corridors, e.g. I-55 / I-35")
    distance_miles = models.PositiveIntegerField()
    base_duration_hours = models.FloatField(help_text="Clear-weather drive time")
    cargo_note = models.CharField(max_length=160, blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Checkpoint(models.Model):
    """A weather observation point along a route, ordered by sequence."""

    route = models.ForeignKey(Route, related_name="checkpoints", on_delete=models.CASCADE)
    sequence = models.PositiveSmallIntegerField()
    name = models.CharField(max_length=80)
    state = models.CharField(max_length=2)
    latitude = models.FloatField()
    longitude = models.FloatField()
    mile_marker = models.PositiveIntegerField(help_text="Miles from origin")
    elevation_ft = models.IntegerField(default=0)

    class Meta:
        ordering = ["route", "sequence"]
        constraints = [
            models.UniqueConstraint(
                fields=["route", "sequence"], name="unique_checkpoint_sequence_per_route"
            )
        ]

    def __str__(self) -> str:
        return f"{self.route.slug} #{self.sequence} {self.name}, {self.state}"
