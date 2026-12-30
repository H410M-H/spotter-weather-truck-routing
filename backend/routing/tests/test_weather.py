from django.core.management import call_command
from django.test import TestCase

from routing.models import Checkpoint, Route
from routing.services.weather import SimulatedWeatherProvider, parse_openmeteo


class SimulatedProviderTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_routes", verbosity=0)
        cls.provider = SimulatedWeatherProvider()

    def test_forecast_is_deterministic(self):
        checkpoint = Checkpoint.objects.first()
        self.assertEqual(
            self.provider.forecast(checkpoint, 12),
            self.provider.forecast(checkpoint, 12),
        )

    def test_weather_changes_over_time(self):
        checkpoint = Checkpoint.objects.get(route__slug="chicago-dallas", sequence=4)
        snapshots = {self.provider.forecast(checkpoint, h) for h in range(0, 49, 6)}
        self.assertGreater(len(snapshots), 3)

    def test_values_are_physically_plausible(self):
        for checkpoint in Checkpoint.objects.select_related("route"):
            for hour in (0, 12, 24, 48):
                w = self.provider.forecast(checkpoint, hour)
                self.assertGreaterEqual(w.gust_mph, w.wind_mph)
                self.assertGreaterEqual(w.precipitation_mm_h, 0)
                self.assertGreater(w.visibility_miles, 0)
                self.assertTrue(-20 < w.temperature_f < 125)


class OpenMeteoParserTests(TestCase):
    PAYLOAD = {
        "hourly": {
            "time": ["2026-12-30T00:00", "2026-12-30T01:00"],
            "temperature_2m": [0.0, 10.0],
            "precipitation": [2.0, 0.0],
            "weather_code": [71, 0],
            "wind_speed_10m": [16.0934, 8.0],  # km/h -> ~10 mph
            "wind_gusts_10m": [32.1868, 12.0],
            "visibility": [1609.34, 16000],
        }
    }

    def test_units_are_converted(self):
        w = parse_openmeteo(self.PAYLOAD, 0)
        self.assertEqual(w.temperature_f, 32.0)
        self.assertAlmostEqual(w.wind_mph, 10.0, places=1)
        self.assertAlmostEqual(w.visibility_miles, 1.0, places=1)
        self.assertEqual(w.condition, "Snow")

    def test_hour_beyond_payload_clamps_to_last(self):
        w = parse_openmeteo(self.PAYLOAD, 48)
        self.assertEqual(w.condition, "Clear")


class SeedTests(TestCase):
    def test_seed_creates_three_routes_eight_checkpoints_each_and_is_idempotent(self):
        call_command("seed_routes", verbosity=0)
        call_command("seed_routes", verbosity=0)
        self.assertEqual(Route.objects.count(), 3)
        self.assertEqual(Checkpoint.objects.count(), 24)
        for route in Route.objects.all():
            sequences = list(route.checkpoints.values_list("sequence", flat=True))
            self.assertEqual(sequences, list(range(8)))
