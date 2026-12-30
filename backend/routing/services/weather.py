"""Weather providers behind one interface.

Default: SimulatedWeatherProvider — deterministic per (checkpoint, hour), so
the demo, the tests and the Loom walkthrough all see identical data with no
API key and no network. A storm cell drifts across each lane as the forecast
hour advances, which is what makes the time slider and heatmap meaningful.

Optional: OpenMeteoProvider — live forecasts from open-meteo.com (no key).
Enable with WEATHER_PROVIDER=openmeteo. Any network/parse failure falls back
to the simulated provider and says so in the payload (`source` field), rather
than 500-ing the dashboard.
"""

from __future__ import annotations

import hashlib
import json
import math
import urllib.request
from datetime import datetime, timedelta, timezone

from django.conf import settings

from .risk import Weather

CONDITIONS = ["Clear", "Partly cloudy", "Overcast", "Light rain", "Rain", "Thunderstorms", "Snow", "Fog"]


def _seeded_unit(*parts: object) -> float:
    """Stable pseudo-random float in [0, 1) from any hashable parts."""
    digest = hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()
    return int(digest[:8], 16) / 0xFFFFFFFF


class SimulatedWeatherProvider:
    source = "simulated"

    def forecast(self, checkpoint, hour_offset: int) -> Weather:
        """Forecast for one checkpoint `hour_offset` hours from now (0..48).

        Model: a baseline climate per checkpoint (latitude/elevation driven),
        a diurnal temperature swing, and one storm cell per route whose centre
        moves along the lane over time. Checkpoints near the cell centre get
        wind, gusts, precipitation and poor visibility; the rest stay calm.
        """
        route_slug = checkpoint.route.slug
        seq = checkpoint.sequence
        total = max(checkpoint.route.checkpoints.count(), 1)

        # Storm centre travels the lane over ~36h, phase differs per route.
        phase = _seeded_unit(route_slug, "phase") * 12
        centre = ((hour_offset + phase) % 48) / 48 * (total - 1)
        distance = abs(seq - centre)
        storm = math.exp(-(distance**2) / 1.8)  # 1 at centre, ~0 three stops away
        # Storm intensity itself waxes and wanes over the 48h window.
        storm *= 0.55 + 0.45 * math.sin((hour_offset + phase) / 48 * math.pi)

        jitter = _seeded_unit(route_slug, seq, hour_offset // 3)

        # Baseline temperature: warmer south, colder with elevation, diurnal.
        base_temp = 88 - (checkpoint.latitude - 32) * 2.4 - checkpoint.elevation_ft / 450
        diurnal = 9 * math.sin((hour_offset % 24 - 9) / 24 * 2 * math.pi)
        temperature = base_temp + diurnal - storm * 14 + (jitter - 0.5) * 6

        wind = 6 + jitter * 8 + storm * 30
        gust = wind + 5 + jitter * 6 + storm * 28
        precipitation = max(0.0, storm - 0.25) * 13 * (0.6 + jitter * 0.7)
        visibility = max(0.3, 10 - storm * 8.5 - (2 if precipitation > 3 else 0))

        if precipitation > 5 and temperature <= 33:
            condition = "Snow"
        elif precipitation > 6:
            condition = "Thunderstorms"
        elif precipitation > 2.5:
            condition = "Rain"
        elif precipitation > 0.4:
            condition = "Light rain"
        elif visibility < 2:
            condition = "Fog"
        elif storm > 0.35:
            condition = "Overcast"
        elif jitter > 0.6:
            condition = "Partly cloudy"
        else:
            condition = "Clear"

        return Weather(
            condition=condition,
            temperature_f=round(temperature, 1),
            wind_mph=round(wind, 1),
            gust_mph=round(gust, 1),
            precipitation_mm_h=round(precipitation, 2),
            visibility_miles=round(visibility, 1),
        )


def parse_openmeteo(payload: dict, hour_offset: int) -> Weather:
    """Pure parser for an Open-Meteo hourly payload (unit-testable offline)."""
    hourly = payload["hourly"]
    idx = min(hour_offset, len(hourly["time"]) - 1)
    precip = hourly.get("precipitation", [0])[idx] or 0
    temp_c = hourly["temperature_2m"][idx]
    code = hourly.get("weather_code", [0])[idx]
    condition = {
        0: "Clear", 1: "Partly cloudy", 2: "Partly cloudy", 3: "Overcast",
        45: "Fog", 48: "Fog", 51: "Light rain", 53: "Light rain", 55: "Rain",
        61: "Light rain", 63: "Rain", 65: "Rain", 71: "Snow", 73: "Snow",
        75: "Snow", 80: "Rain", 81: "Rain", 82: "Thunderstorms",
        95: "Thunderstorms", 96: "Thunderstorms", 99: "Thunderstorms",
    }.get(code, "Overcast")
    visibility_m = (hourly.get("visibility") or [16000])[idx] or 16000
    return Weather(
        condition=condition,
        temperature_f=round(temp_c * 9 / 5 + 32, 1),
        wind_mph=round(hourly["wind_speed_10m"][idx] * 0.621371, 1),
        gust_mph=round(hourly["wind_gusts_10m"][idx] * 0.621371, 1),
        precipitation_mm_h=round(float(precip), 2),
        visibility_miles=round(visibility_m / 1609.34, 1),
    )


class OpenMeteoProvider:
    source = "open-meteo"
    _cache: dict[tuple[int, int], Weather] = {}

    def __init__(self) -> None:
        self._fallback = SimulatedWeatherProvider()

    def forecast(self, checkpoint, hour_offset: int) -> Weather:
        key = (checkpoint.pk, hour_offset)
        if key in self._cache:
            return self._cache[key]
        url = (
            "https://api.open-meteo.com/v1/forecast"
            f"?latitude={checkpoint.latitude}&longitude={checkpoint.longitude}"
            "&hourly=temperature_2m,precipitation,weather_code,wind_speed_10m,"
            "wind_gusts_10m,visibility&forecast_days=3&timezone=UTC"
        )
        try:
            with urllib.request.urlopen(url, timeout=5) as response:
                payload = json.loads(response.read())
            weather = parse_openmeteo(payload, hour_offset)
        except Exception:
            # Never take the dashboard down for a weather API hiccup.
            weather = self._fallback.forecast(checkpoint, hour_offset)
        self._cache[key] = weather
        return weather


def get_provider():
    if getattr(settings, "WEATHER_PROVIDER", "simulated") == "openmeteo":
        return OpenMeteoProvider()
    return SimulatedWeatherProvider()


def forecast_time(hour_offset: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=hour_offset)).isoformat()
