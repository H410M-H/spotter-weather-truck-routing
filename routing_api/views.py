import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .risk import LEVELS, assess, recommend
from . import services
def health(request): return JsonResponse({"ok":True,"service":"spotter-django-api"})
@csrf_exempt
def routes(request):
    if request.method!="POST": return JsonResponse({"error":"POST only"},status=405)
    try:
        body=json.loads(request.body or "{}")
        origin=services.geocode(str(body["origin"])); dest=services.geocode(str(body["destination"]))
        load=float(body.get("load_weight_lb",20000)); spacing=float(body.get("checkpoint_spacing_miles",25))
        if spacing not in (10,25,50): spacing=25
        dep_raw=body.get("departure") or datetime.now(timezone.utc).isoformat()
        departure=datetime.fromisoformat(str(dep_raw).replace("Z","+00:00"))
        if departure.tzinfo is None: departure=departure.replace(tzinfo=timezone.utc)
        raw=services.get_routes(origin,dest); out=[]; heatmap=[]
        # Prefetch checkpoint weather concurrently (unique rounded coords)
        _pts={}
        for r in raw:
            for cp in services.sample_checkpoints(r["geometry"]["coordinates"],r["distance"]/1609.344,spacing):
                _pts[(round(cp["lat"],3),round(cp["lng"],3))]=cp
        def _fetch(cp):
            try: return (round(cp["lat"],3),round(cp["lng"],3)),services.weather_hourly(cp["lat"],cp["lng"])
            except Exception: return (round(cp["lat"],3),round(cp["lng"],3)),[]
        with ThreadPoolExecutor(max_workers=12) as ex:
            _weather=dict(ex.map(_fetch,_pts.values()))
        for ri,r in enumerate(raw):
            coords=r["geometry"]["coordinates"]; miles=r["distance"]/1609.344; hours=r["duration"]/3600
            cps=services.sample_checkpoints(coords,miles,spacing)
            # cap weather calls: checkpoints can be many on long routes; spacing choices keep this sane for demo routes
            enriched=[]; buckets=[0.0]*5; risk_sum=0.0
            for ci,cp in enumerate(cps):
                eta=departure+timedelta(hours=hours*(cp["mile"]/miles if miles else 0))
                hourly=_weather.get((round(cp["lat"],3),round(cp["lng"],3)),[])
                if hourly: w=services.weather_at(hourly,eta); src="open-meteo"
                else: w={"wind_mph":12,"rain_in_hr":0,"snow_in_hr":0}; src="fallback"
                idx,reasons=assess(w["wind_mph"],w["rain_in_hr"],w["snow_in_hr"],load)
                seg=(cps[ci+1]["mile"]-cp["mile"]) if ci<len(cps)-1 else 0
                buckets[idx]+=seg; risk_sum+=idx
                enriched.append({**cp,"eta":eta.isoformat(),"weather":w,"risk":LEVELS[idx],"risk_index":idx,"reasons":reasons,"weather_source":src})
                if ri==0 or ci%2==0:
                    hourly_risk=[]
                    for h in range(49):
                        ww=services.weather_at(hourly,departure+timedelta(hours=h)) if hourly else w
                        hourly_risk.append(assess(ww["wind_mph"],ww["rain_in_hr"],ww["snow_in_hr"],load)[0])
                    heatmap.append({"lat":cp["lat"],"lng":cp["lng"],"hourly_risk":hourly_risk})
            out.append({"id":ri,"geometry":[[c[1],c[0]] for c in coords],"checkpoints":enriched,
                "summary":{"distance_miles":round(miles,1),"duration_hours":round(hours,2),
                "low_miles":round(buckets[0],1),"moderate_miles":round(buckets[1],1),"high_miles":round(buckets[2],1),
                "severe_miles":round(buckets[3],1),"no_travel_miles":round(buckets[4],1),
                "avg_risk":round(risk_sum/max(1,len(enriched)),2),
                "max_risk":LEVELS[max((c["risk_index"] for c in enriched),default=0)]}})
        rec=recommend(out)
        # cargo_type is context/advisory only; brief risk scoring is unchanged.
        return JsonResponse({"origin":origin,"destination":dest,"departure":departure.isoformat(),
            "load_weight_lb":load,"checkpoint_spacing_miles":spacing,
            "cargo_type":str(body.get("cargo_type") or "general"),"routes":out,
            "recommended_route_id":rec,"heatmap":heatmap,
            "recommendation_reason":"Fewest Severe/No-Travel miles, then fewest High miles, lowest average risk, shortest travel time."})
    except Exception as e:
        return JsonResponse({"error":str(e)},status=400)
