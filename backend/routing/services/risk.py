"""Explainable weather-risk scoring for a single checkpoint.

The score is a weighted blend of five normalised hazards, each 0..1, scaled
to 0..100. Weights reflect what actually stops or slows a loaded tractor-
trailer: crosswind/gusts and visibility dominate, precipitation matters most
when it can freeze. Every score ships with its factor breakdown so a
dispatcher (and a reviewer) can see *why*, not just a number.
"""

from __future__ import annotations

from dataclasses import dataclass

# Weights sum to 1.0. Gusts get their own share because a 45 mph gust is a
# rollover hazard for a high-profile trailer even when sustained wind is fine.
WEIGHTS = {
    "wind": 0.22,
    "gust": 0.20,
    "precipitation": 0.20,
    "visibility": 0.23,
    "temperature": 0.15,
}

FACTOR_LABELS = {
    "wind": "Sustained wind",
    "gust": "Wind gusts",
    "precipitation": "Precipitation",
    "visibility": "Low visibility",
    "temperature": "Freezing / extreme temperature",
    "ice": "Ice interaction (precip at/below freezing)",
}


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def _ramp(value: float, start: float, end: float) -> float:
    """0 at/below `start`, 1 at/above `end`, linear between."""
    if end == start:
        return 1.0 if value >= end else 0.0
    return _clamp((value - start) / (end - start))


@dataclass(frozen=True)
class Weather:
    condition: str
    temperature_f: float
    wind_mph: float
    gust_mph: float
    precipitation_mm_h: float
    visibility_miles: float


def score_weather(weather: Weather) -> dict:
    """Return {score, level, factors[]} for one checkpoint forecast."""
    hazards = {
        # 15 mph is routine; 40+ mph sustained is a genuine handling problem.
        "wind": _ramp(weather.wind_mph, 8, 40),
        # Gusts: concern starts ~25 mph, severe at 55 mph.
        "gust": _ramp(weather.gust_mph, 15, 55),
        # 2 mm/h is steady rain; 10+ mm/h is heavy / snow-band territory.
        "precipitation": _ramp(weather.precipitation_mm_h, 0, 10),
        # Inverse: 5 mi is fine, under 0.5 mi is near whiteout/fog shutdown.
        "visibility": _clamp((10.0 - weather.visibility_miles) / 9.5),
        # Cold hazard below freezing, plus extreme heat stress above 105F.
        "temperature": max(
            _ramp(32 - weather.temperature_f, 0, 25),
            _ramp(weather.temperature_f, 100, 115),
        ),
    }

    score = sum(WEIGHTS[k] * v for k, v in hazards.items()) * 100

    # Interaction term the linear blend misses: any precipitation at or below
    # freezing can ice bridges and shaded grades. Up to +18 points.
    ice = 0.0
    if weather.temperature_f <= 32 and weather.precipitation_mm_h > 0:
        ice = 18 * _ramp(weather.precipitation_mm_h, 0, 4) * _ramp(
            34 - weather.temperature_f, 0, 10
        )
        score += ice

    score = round(min(score, 100.0), 1)

    contributions = {k: round(WEIGHTS[k] * v * 100, 1) for k, v in hazards.items()}
    if ice:
        contributions["ice"] = round(ice, 1)
    factors = [
        {"key": k, "label": FACTOR_LABELS[k], "points": pts}
        for k, pts in sorted(contributions.items(), key=lambda kv: -kv[1])
        if pts >= 1.0
    ]

    return {"score": score, "level": level_for(score), "factors": factors}


def level_for(score: float) -> str:
    if score < 35:
        return "low"
    if score < 60:
        return "moderate"
    if score < 80:
        return "high"
    return "severe"


def summarise_route(checkpoint_scores: list[float], base_duration_hours: float) -> dict:
    """Aggregate checkpoint scores into a route verdict.

    A route is only as safe as its worst stretch, so the aggregate blends the
    mean with the peak (60/40) instead of letting seven calm checkpoints hide
    one dangerous pass.
    """
    if not checkpoint_scores:
        raise ValueError("checkpoint_scores must not be empty")
    mean = sum(checkpoint_scores) / len(checkpoint_scores)
    peak = max(checkpoint_scores)
    aggregate = round(0.6 * mean + 0.4 * peak, 1)

    # Delay model: no penalty in the low band, then roughly +0.6% of base
    # duration per risk point above 35, capped at +60%.
    delay_pct = min(max(aggregate - 35, 0) * 0.6, 60)
    delay_hours = round(base_duration_hours * delay_pct / 100, 2)

    if aggregate < 35:
        recommendation = "Depart as planned"
    elif aggregate < 60:
        recommendation = "Depart with caution — brief driver on flagged checkpoints"
    elif aggregate < 80:
        recommendation = "Consider delaying departure or rerouting"
    else:
        recommendation = "Hold departure until conditions improve"

    return {
        "risk_score": aggregate,
        "mean_score": round(mean, 1),
        "peak_score": round(peak, 1),
        "level": level_for(aggregate),
        "estimated_delay_hours": delay_hours,
        "estimated_duration_hours": round(base_duration_hours + delay_hours, 2),
        "recommendation": recommendation,
    }
