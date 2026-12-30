# Loom walkthrough script (5–10 minutes)
Setup: open hosted URL, origin Chicago IL, destination St. Louis MO, load 35,000 lb, checkpoints 25 mi.
[0:00-0:45] Intro: React + Django weather-aware truck routing; problem: safest lane by weather, load, time.
[0:45-2:00] Inputs: origin/destination typed or marked on the map with the 📍 Pick buttons, departure, load weight, checkpoint spacing 10/25/50 mi; ↺ Reset restores defaults. Submit; 3 route options from OSRM.
[2:00-3:30] Map: routes, checkpoint markers coloured by risk; click checkpoint: ETA, wind/rain/snow at ETA (Open-Meteo), risk + reasons.
[3:30-5:00] Risk model: brief thresholds wind/rain/snow; load rules >=55 no travel, 45-54+>30k no travel, 35-44+>40k severe. Recommendation order.
[5:00-6:30] Heatmap slider 0-48h: drag, corridor risk evolves; route cards distance/time/High/Severe/No-Travel miles.
[6:30-8:00] Architecture: Django API /backend/routes, geocode Nominatim, routing OSRM + via-point alternatives, weather Open-Meteo concurrent fetch, pure risk module unit-tested; React+Leaflet frontend; Vercel serverless Django + static React.
[8:00-9:00] Testing + limits/next: Django tests, live API smoke; next: NWS alerts, hours-of-service, caching.
Close: repo + hosted links in submission.
