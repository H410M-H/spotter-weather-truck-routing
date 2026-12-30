"""Idempotent seed: `python manage.py seed_routes` (safe to re-run)."""

from django.core.management.base import BaseCommand
from django.db import transaction

from routing.models import Checkpoint, Route
from routing.seed_data import ROUTES


class Command(BaseCommand):
    help = "Seed the three demo freight lanes and their weather checkpoints."

    @transaction.atomic
    def handle(self, *args, **options):
        for raw in ROUTES:
            spec = dict(raw)  # don't mutate the module-level seed data
            checkpoints = spec.pop("checkpoints")
            route, _ = Route.objects.update_or_create(slug=spec["slug"], defaults=spec)
            for index, (name, state, lat, lng, mile, elevation) in enumerate(checkpoints):
                Checkpoint.objects.update_or_create(
                    route=route,
                    sequence=index,
                    defaults={
                        "name": name,
                        "state": state,
                        "latitude": lat,
                        "longitude": lng,
                        "mile_marker": mile,
                        "elevation_ft": elevation,
                    },
                )
            if options["verbosity"]:
                self.stdout.write(
                    self.style.SUCCESS(f"{route.name}: {len(checkpoints)} checkpoints")
                )
