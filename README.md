# Spotter — Weather-Aware Truck Routing
React + Django assessment app: 3 route options (OSRM), weather sampled every 10/25/50 miles at truck ETA (Open-Meteo), brief-exact wind/rain/snow risk thresholds + load rules, recommendation (fewest Severe/No-Travel miles → fewest High → lowest avg risk → shortest time), Leaflet map with checkpoints and 0–48h weather heatmap slider. Origin/destination can be typed or marked by clicking the map (📍 Pick buttons, reverse-geocoded via Nominatim, exact pin coordinates sent to the API); ↺ Reset restores all defaults and clears routes, pins and results.
## Run locally
Backend: `python -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python manage.py runserver`
Frontend: `cd frontend && npm install && npm run dev` (proxies /backend to Django :8000)
Tests: `.venv/bin/python manage.py test`
## Deploy (Syncbay)
Dockerfile (multi-stage React build + Django/gunicorn) + `syncbay.json` (port 8000, health `/backend/health` (slashless: Syncbay edge strips trailing slashes)). Create project from this private repo in Syncbay dashboard, production branch `main`.
## Deploy (Vercel, fallback)
Django runs as a serverless function (`api/index.py`), React builds to `frontend/dist`; see `vercel.json`. No API keys required (OSRM/Nominatim/Open-Meteo).
## API
`POST /backend/routes` {origin, destination, departure, load_weight_lb, checkpoint_spacing_miles} · `GET /backend/health`
