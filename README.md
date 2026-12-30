# Spotter — Weather-Aware Truck Routing

[![Production: Live](https://img.shields.io/badge/production-live-brightgreen)](https://spotter-weather-truck-routing-production.syncbay.app/)
[![Hosted on Syncbay](https://img.shields.io/badge/hosted%20on-Syncbay-blue)](https://spotter-weather-truck-routing-production.syncbay.app/)
[![Health](https://img.shields.io/badge/health-ok-brightgreen)](https://spotter-weather-truck-routing-production.syncbay.app/backend/health)

**🚀 Live in production:** https://spotter-weather-truck-routing-production.syncbay.app/

**✅ Production verified:** health endpoint `GET /backend/health` → `{"ok": true, "service": "spotter-django-api"}` · Chicago, IL → St. Louis, MO (35,000 lb, 25-mile checkpoints) returns **3 routes** — Route 1 recommended, 295.9 mi / 5.58 h, max risk Low, 0 High/Severe/No-Travel miles (Route 2: 309.5 mi, Route 3: 338.4 mi).

## Live screenshots

![Spotter live production screenshot](https://image.thum.io/get/width/1440/crop/1100/noanimate/https://spotter-weather-truck-routing-production.syncbay.app/)

*Live capture of the production app above — route planner, cargo types, Play/Pause 0–48h heatmap and map.*

React + Django assessment app: 3 route options (OSRM), weather sampled every 10/25/50 miles at truck ETA (Open-Meteo), brief-exact wind/rain/snow risk thresholds + load rules, recommendation (fewest Severe/No-Travel miles → fewest High → lowest avg risk → shortest time), Leaflet map with checkpoints and 0–48h weather heatmap slider.

## UX / interactivity
- **Search easier:** Nominatim autocomplete (debounced, ↑↓/Enter/Esc, exact pin coordinates sent), popular-lane and recent-lane chips (localStorage), ⇅ swap, 📍 pick origin/destination on the map with reverse-geocoded labels, departure quick chips (Now/+3h/+12h/Tomorrow), load quick chips, ↺ Reset, keyboard shortcuts (Ctrl/⌘+Enter search, Alt+R reset, Esc cancel).
- **Goods / cargo types:** general, fragile/electronics, perishable/reefer, hazmat, oversized/heavy haul, livestock, tanker/liquid bulk, vehicles/auto hauler. Each sets an editable load preset and shows a clearly-labelled planning advisory (permits, placards/restrictions, cold chain, securement, rest stops). Advisories never alter the brief risk score or recommendation order.
- **Know the platform:** 3-step onboarding strip + empty state, popup dialogs (How it works / brief-exact Risk guide / Cargo guide), toast notifications, loading and error states with recovery hints, worst-checkpoint alert banner.
- **Compare & share:** route cards with risk-mix bars, side-by-side comparison table, checkpoint table, copy trip summary, Web Share, print/PDF stylesheet. Accessible labels, focus rings, skip link, aria-live results/toasts.
## Run locally
Backend: `python -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python manage.py runserver`
Frontend: `cd frontend && npm install && npm run dev` (proxies /backend to Django :8000)
Tests: `.venv/bin/python manage.py test`
## Deploy (Syncbay)
Dockerfile (multi-stage React build + Django/gunicorn) + `syncbay.json` (port 8000, health `/backend/health` (slashless: Syncbay edge strips trailing slashes)). Deployed solely on Syncbay from this repository, production branch `main`: https://spotter-weather-truck-routing-production.syncbay.app/
No API keys required (OSRM/Nominatim/Open-Meteo).
## API
`POST /backend/routes` {origin, destination, departure, load_weight_lb, checkpoint_spacing_miles, cargo_type?} · `GET /backend/health`
Cargo type is accepted for context; scoring remains brief-exact wind/rain/snow + load only.
