# 🚛 Spotter — Weather-Aware Truck Routing

A full-stack assessment build: **React + TypeScript** frontend, **Django + Django REST Framework** backend.

Dispatchers compare three freight lanes — **Chicago → Dallas**, **Denver → Phoenix**, and
**Los Angeles → Salt Lake City** — scored checkpoint-by-checkpoint against forecast weather.
Drag the forecast-time slider (0–48h) and watch a storm cell travel each lane on the risk
heatmap while the safest route, drive-time delay, and best departure window update live.

## Features

- **3 routes × 8 weather checkpoints** (24 total), seeded into Django models
  (`Route`, `Checkpoint`) with an idempotent management command.
- **Explainable risk engine** (`backend/routing/services/risk.py`): weighted wind, gusts,
  precipitation, visibility and temperature, plus an ice interaction term
  (precipitation at/below freezing). Every score ships its factor breakdown —
  the UI answers "why this score?", not just "what number?".
- **Route aggregation that can't hide danger**: 60% mean + 40% worst checkpoint,
  with an estimated weather delay and a plain-English recommendation
  ("Depart as planned" → "Hold departure").
- **Map + heatmap**: Leaflet with route polylines, risk-coloured checkpoint markers,
  and a hand-rolled canvas heat layer (no stale `leaflet.heat` dependency).
- **Forecast slider + play button** (0–48h), **risk-tolerance slider** that flags
  lanes over tolerance, and a **best-departure-window** scan over the next 48 hours.
- **Weather provider abstraction**: deterministic simulated provider by default
  (offline, no API key, identical data for demo/tests/review), optional live
  Open-Meteo provider behind `WEATHER_PROVIDER=openmeteo` with graceful fallback.

## Quick start

Backend (terminal 1):

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_routes
python manage.py runserver          # http://127.0.0.1:8000
```

Frontend (terminal 2):

```bash
cd frontend
npm install
npm run dev                          # http://127.0.0.1:5173
```

Vite proxies `/api` to Django, so no CORS or URL configuration is needed in dev.

Or with Docker:

```bash
docker compose up --build            # frontend :5173, backend :8000
```

## Tests

```bash
cd backend && python manage.py test   # 28 tests: risk engine, weather, API
cd frontend && npm test               # 7 tests: utils, heat ramp, route card
cd frontend && npm run build          # typecheck + production build
```

## API

All endpoints accept `?hour=0..48` (forecast offset — what the slider drives).

| Endpoint | Description |
|---|---|
| `GET /api/health/` | Status, route count, active weather provider |
| `GET /api/routes/?hour=12` | All 3 lanes with risk summary + worst checkpoint |
| `GET /api/routes/<slug>/?hour=12` | One lane, every checkpoint scored with factors |
| `GET /api/heatmap/?hour=12` | `[lat, lng, intensity]` points for the heat layer |
| `POST /api/compare/` `{hour, risk_tolerance}` | Lanes ranked safest-first, tolerance flags |
| `GET /api/routes/<slug>/best-window/` | Safest departure hour in the next 48h |

Example:

```bash
curl "http://127.0.0.1:8000/api/routes/chicago-dallas/?hour=18"
curl -X POST http://127.0.0.1:8000/api/compare/ \
  -H "Content-Type: application/json" \
  -d '{"hour": 12, "risk_tolerance": 50}'
```

## How the risk score works

Each checkpoint forecast is normalised into five hazards (0–1) and blended:

| Factor | Weight | Rationale |
|---|---|---|
| Low visibility | 23% | Fog/whiteout shuts lanes down fastest |
| Sustained wind | 22% | Handling of a loaded trailer |
| Wind gusts | 20% | Rollover hazard for high-profile loads |
| Precipitation | 20% | Traction, spray, snow bands |
| Temperature | 15% | Freezing or extreme-heat stress |

Plus up to **+18 ice points** when precipitation falls at/below freezing — the
interaction a plain linear blend misses. Levels: `low <35`, `moderate <60`,
`high <80`, `severe ≥80`. Delay model: no penalty in the low band, then ~0.6% of
base duration per risk point, capped at +60%.

## Design decisions & trade-offs

- **Simulated weather by default.** An assessment demo must run identically for
  every reviewer, offline, with no API key and no "all clear today" anticlimax.
  The provider interface (`services/weather.py`) makes live data a config flip:
  `WEATHER_PROVIDER=openmeteo` uses Open-Meteo (free, keyless) and falls back to
  simulated on any network failure instead of erroring the dashboard.
- **SQLite, no external services.** Zero-setup review; models are plain Django ORM,
  so Postgres is a settings change.
- **Hand-rolled heat canvas** over `leaflet.heat`: maintained types, React-friendly,
  ~60 lines, coloured by absolute risk so green→red means the same thing everywhere.
- **Approximations are labelled.** Checkpoint coordinates are city centroids;
  distances/durations are planning values, stated in the UI footer.

## What I'd build next

- Real road geometry (OSRM/Mapbox Directions) instead of checkpoint-to-checkpoint lines.
- Live weather as default with caching + NWS severe-weather alerts per checkpoint.
- Driver hours-of-service constraints in the departure-window optimiser.
- Historical risk vs actual delay feedback loop to calibrate the weights.
- Auth + saved lanes per dispatcher; Postgres + Redis cache for provider responses.

## Project structure

```
backend/
  config/            Django settings, URLs, WSGI
  routing/
    models.py        Route, Checkpoint
    seed_data.py     The 3 lanes + 24 checkpoints (data, not code)
    services/
      risk.py        Explainable scoring, delay model, recommendations
      weather.py     Simulated + Open-Meteo providers behind one interface
    views.py         DRF API (routes, heatmap, compare, best-window)
    tests/           28 tests
frontend/
  src/
    App.tsx          Slider/play/tolerance state, data loading
    components/      MapView (Leaflet + heat canvas), RouteCard, CheckpointPanel
    lib/             Typed API client, risk utils (thresholds mirror backend)
LOOM_SCRIPT.md       3-minute walkthrough script
docker-compose.yml   One-command run
```

## A note on tooling

Built with AI assistance (not prohibited for this assessment), then verified by
running the full test suites, production build, and a live browser check of the
dashboard including slider interaction. Architecture, risk model and trade-offs
above are documented so they can be discussed in depth.
