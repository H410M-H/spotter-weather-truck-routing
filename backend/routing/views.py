"""API views.

Endpoints (all accept ?hour=0..48, the forecast offset the UI slider drives):
  GET  /api/health/
  GET  /api/routes/                     3 lanes + risk summary at that hour
  GET  /api/routes/<slug>/              one lane + every checkpoint scored
  GET  /api/heatmap/                    [lat, lng, intensity] for all lanes
  POST /api/compare/                    rank lanes vs a risk tolerance
  GET  /api/routes/<slug>/best-window/  safest departure hour in next 48h
"""

from dataclasses import asdict

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Route
from .serializers import CheckpointSerializer, RouteSerializer
from .services.risk import score_weather, summarise_route
from .services.weather import forecast_time, get_provider

MAX_HOUR = 48


def _parse_hour(request) -> int | None:
    raw = request.query_params.get("hour", request.data.get("hour", 0) if hasattr(request, "data") else 0)
    try:
        hour = int(raw)
    except (TypeError, ValueError):
        return None
    return hour if 0 <= hour <= MAX_HOUR else None


def _bad_hour() -> Response:
    return Response(
        {"detail": f"hour must be an integer between 0 and {MAX_HOUR}."},
        status=status.HTTP_400_BAD_REQUEST,
    )


def _scored_checkpoints(route: Route, hour: int, provider) -> list[dict]:
    scored = []
    for checkpoint in route.checkpoints.all():
        weather = provider.forecast(checkpoint, hour)
        risk = score_weather(weather)
        scored.append(
            {
                **CheckpointSerializer(checkpoint).data,
                "weather": asdict(weather),
                "risk": risk,
            }
        )
    return scored


def _route_payload(route: Route, hour: int, provider, *, with_checkpoints: bool) -> dict:
    checkpoints = _scored_checkpoints(route, hour, provider)
    summary = summarise_route(
        [c["risk"]["score"] for c in checkpoints], route.base_duration_hours
    )
    worst = max(checkpoints, key=lambda c: c["risk"]["score"])
    payload = {
        **RouteSerializer(route).data,
        "summary": summary,
        "worst_checkpoint": {
            "name": worst["name"],
            "state": worst["state"],
            "score": worst["risk"]["score"],
            "level": worst["risk"]["level"],
            "condition": worst["weather"]["condition"],
        },
    }
    if with_checkpoints:
        payload["checkpoints"] = checkpoints
    return payload


@api_view(["GET"])
def health(request):
    return Response(
        {"status": "ok", "routes": Route.objects.count(), "provider": get_provider().source}
    )


@api_view(["GET"])
def route_list(request):
    hour = _parse_hour(request)
    if hour is None:
        return _bad_hour()
    provider = get_provider()
    routes = Route.objects.prefetch_related("checkpoints")
    return Response(
        {
            "hour_offset": hour,
            "forecast_time": forecast_time(hour),
            "weather_source": provider.source,
            "routes": [_route_payload(r, hour, provider, with_checkpoints=False) for r in routes],
        }
    )


@api_view(["GET"])
def route_detail(request, slug: str):
    hour = _parse_hour(request)
    if hour is None:
        return _bad_hour()
    route = get_object_or_404(Route.objects.prefetch_related("checkpoints"), slug=slug)
    provider = get_provider()
    return Response(
        {
            "hour_offset": hour,
            "forecast_time": forecast_time(hour),
            "weather_source": provider.source,
            "route": _route_payload(route, hour, provider, with_checkpoints=True),
        }
    )


@api_view(["GET"])
def heatmap(request):
    """Intensity points for the map heat layer, across every lane."""
    hour = _parse_hour(request)
    if hour is None:
        return _bad_hour()
    provider = get_provider()
    points = []
    for route in Route.objects.prefetch_related("checkpoints"):
        for checkpoint in route.checkpoints.all():
            risk = score_weather(provider.forecast(checkpoint, hour))
            points.append(
                {
                    "latitude": checkpoint.latitude,
                    "longitude": checkpoint.longitude,
                    # Heat layers want 0..1; keep the raw score too for labels.
                    "intensity": round(risk["score"] / 100, 3),
                    "score": risk["score"],
                    "level": risk["level"],
                    "route_slug": route.slug,
                    "checkpoint": f"{checkpoint.name}, {checkpoint.state}",
                }
            )
    return Response(
        {"hour_offset": hour, "forecast_time": forecast_time(hour), "points": points}
    )


@api_view(["POST"])
def compare(request):
    """Rank lanes at an hour; flag which fit the dispatcher's risk tolerance."""
    hour = _parse_hour(request)
    if hour is None:
        return _bad_hour()
    try:
        tolerance = float(request.data.get("risk_tolerance", 60))
    except (TypeError, ValueError):
        return Response(
            {"detail": "risk_tolerance must be a number between 0 and 100."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not 0 <= tolerance <= 100:
        return Response(
            {"detail": "risk_tolerance must be a number between 0 and 100."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    provider = get_provider()
    ranked = [
        _route_payload(r, hour, provider, with_checkpoints=False)
        for r in Route.objects.prefetch_related("checkpoints")
    ]
    for entry in ranked:
        entry["within_tolerance"] = entry["summary"]["risk_score"] <= tolerance
    ranked.sort(key=lambda e: e["summary"]["risk_score"])

    return Response(
        {
            "hour_offset": hour,
            "risk_tolerance": tolerance,
            "recommended_slug": ranked[0]["slug"] if ranked else None,
            "routes": ranked,
        }
    )


@api_view(["GET"])
def best_window(request, slug: str):
    """Scan the next 48h in 2h steps for the safest departure window.

    This is the 'AI systems' touch: instead of only reporting risk now, the
    API tells dispatch *when* to leave.
    """
    route = get_object_or_404(Route.objects.prefetch_related("checkpoints"), slug=slug)
    provider = get_provider()
    checkpoints = list(route.checkpoints.all())

    windows = []
    for hour in range(0, MAX_HOUR + 1, 2):
        scores = [score_weather(provider.forecast(cp, hour))["score"] for cp in checkpoints]
        summary = summarise_route(scores, route.base_duration_hours)
        windows.append(
            {
                "hour_offset": hour,
                "forecast_time": forecast_time(hour),
                "risk_score": summary["risk_score"],
                "level": summary["level"],
                "estimated_delay_hours": summary["estimated_delay_hours"],
            }
        )
    best = min(windows, key=lambda w: w["risk_score"])
    return Response({"route_slug": slug, "best": best, "windows": windows})
