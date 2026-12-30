# Loom walkthrough script (5–10 minutes)
Setup: open hosted URL, origin Chicago IL, destination St. Louis MO, load 35,000 lb, checkpoints 25 mi.
[0:00-0:45] Intro: React + Django weather-aware truck routing; problem: safest lane by weather, load, time. Point at 3-step strip + How it works dialog.
[0:45-2:15] Inputs made easy: type a city and show autocomplete, tap a popular/recent lane chip, ⇅ swap, 📍 pick origin/destination on the map, departure quick chips, goods/cargo type (try reefer then hazmat — load preset + advisory, scoring unchanged), checkpoint spacing 10/25/50, ↺ Reset, Ctrl+Enter to search. Toasts confirm each action.
[2:15-3:45] Results: 3 route cards with risk-mix bars, ★ recommendation, worst-checkpoint alert, comparison table; click cards/table rows to switch. Copy/share/print trip summary.
[3:45-5:00] Map: routes, checkpoint markers coloured by risk; click checkpoint: ETA, wind/rain/snow at ETA (Open-Meteo), risk + reasons.
[5:00-6:30] Risk model: open Risk guide dialog — brief thresholds wind/rain/snow; load rules >=55 no travel, 45-54+>30k no travel, 35-44+>40k severe. Recommendation order. Cargo guide dialog: advisories only, never change score.
[6:30-7:45] Heatmap slider 0-48h: drag + quick chips, corridor risk evolves.
[7:45-8:45] Architecture: Django API /backend/routes, geocode Nominatim, routing OSRM + via-point alternatives, weather Open-Meteo concurrent fetch, pure risk module unit-tested; React+Leaflet frontend.
[8:45-9:30] Testing + limits/next: Django tests, live API smoke; next: NWS alerts, hours-of-service, truck restrictions, caching.
Close: repo + hosted links in submission.
