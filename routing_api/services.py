import json, math, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
UA={"User-Agent":"spotter-weather-truck-routing/1.0 (assessment)"}
def _get(url):
    req=urllib.request.Request(url,headers=UA)
    with urllib.request.urlopen(req,timeout=12) as r: return json.load(r)
def geocode(q):
    # Accept "lat,lng" directly too
    try:
        a,b=[float(x) for x in q.split(",")]; return {"label":q,"lat":a,"lng":b}
    except Exception: pass
    d=_get("https://nominatim.openstreetmap.org/search?format=json&limit=1&q="+urllib.parse.quote(q))
    if not d: raise ValueError(f"Could not geocode: {q}")
    return {"label":d[0]["display_name"],"lat":float(d[0]["lat"]),"lng":float(d[0]["lon"])}
def _osrm(points):
    coords=";".join(f"{p['lng']},{p['lat']}" for p in points)
    d=_get(f"https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson&alternatives=3")
    if d.get("code")!="Ok" or not d.get("routes"): raise ValueError("Routing failed")
    return d["routes"]
def get_routes(origin,dest):
    routes=_osrm([origin,dest])
    # OSRM often returns <3 alternatives: add via-point variants offset from midpoint
    tries=0
    while len(routes)<3 and tries<4:
        tries+=1
        frac=[0.5,0.35,0.65,0.5][tries-1]; off=[0.6,-0.6,0.9,-0.9][tries-1]
        mlat=origin["lat"]+(dest["lat"]-origin["lat"])*frac
        mlng=origin["lng"]+(dest["lng"]-origin["lng"])*frac
        # perpendicular offset (degrees, scaled)
        dlat=dest["lat"]-origin["lat"]; dlng=dest["lng"]-origin["lng"]; n=math.hypot(dlat,dlng) or 1
        via={"lat":mlat+(-dlng/n)*off,"lng":mlng+(dlat/n)*off}
        try:
            alt=_osrm([origin,via,dest])[0]
            if all(abs(alt["distance"]-r["distance"])>1000 for r in routes): routes.append(alt)
        except Exception: pass
    return routes[:3]
def haversine_mi(a,b):
    R=3958.8; p1,p2=math.radians(a[0]),math.radians(b[0])
    dp=math.radians(b[0]-a[0]); dl=math.radians(b[1]-a[1])
    h=math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2*R*math.asin(math.sqrt(h))
def sample_checkpoints(coords,total_mi,spacing_mi):
    """coords: [[lng,lat],...] -> checkpoints at spacing along route."""
    pts=[]; acc=0.0; next_at=0.0
    for i in range(1,len(coords)):
        a=(coords[i-1][1],coords[i-1][0]); b=(coords[i][1],coords[i][0]); seg=haversine_mi(a,b)
        while next_at<=acc+seg and next_at<=total_mi:
            f=0 if seg==0 else (next_at-acc)/seg
            pts.append({"lat":a[0]+(b[0]-a[0])*f,"lng":a[1]+(b[1]-a[1])*f,"mile":round(next_at,1)})
            next_at+=spacing_mi
        acc+=seg
    end={"lat":coords[-1][1],"lng":coords[-1][0],"mile":round(total_mi,1)}
    if not pts or pts[-1]["mile"]<total_mi-1: pts.append(end)
    return pts
def weather_hourly(lat,lng):
    """Open-Meteo hourly: wind mph, rain in/hr, snow in/hr. Returns list of dicts + start time (UTC)."""
    q=urllib.parse.urlencode({"latitude":lat,"longitude":lng,"hourly":"wind_speed_10m,rain,snowfall","wind_speed_unit":"mph","precipitation_unit":"inch","forecast_days":7,"timezone":"UTC"})
    d=_get("https://api.open-meteo.com/v1/forecast?"+q)
    h=d["hourly"]; out=[]
    for i,t in enumerate(h["time"]):
        out.append({"time":t,"wind_mph":h["wind_speed_10m"][i] or 0,"rain_in_hr":h["rain"][i] or 0,
                    "snow_in_hr":(h["snowfall"][i] or 0)/2.54})  # snowfall cm -> in
    return out
def weather_at(hourly,when):
    if not hourly: return {"wind_mph":0,"rain_in_hr":0,"snow_in_hr":0}
    start=datetime.fromisoformat(hourly[0]["time"]).replace(tzinfo=timezone.utc)
    idx=int((when-start).total_seconds()//3600)
    return hourly[max(0,min(idx,len(hourly)-1))]
