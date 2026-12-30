LEVELS=["Low","Moderate","High","Severe","No Travel"]
def _level(v, cuts):
    for i,c in enumerate(cuts):
        if v<c: return i
    return 4
def assess(wind_mph, rain_in_hr, snow_in_hr, load_lb):
    """Spotter brief thresholds + load rules. Returns (level_index, reasons)."""
    w=_level(wind_mph,[25,35,45,55]); r=_level(rain_in_hr,[0.10,0.25,0.50,1.000001]); s=_level(snow_in_hr,[0.5,1.0,2.0,3.000001])
    idx=max(w,r,s); reasons=[]
    if w==idx and w>0: reasons.append(f"wind {wind_mph:.0f} mph")
    if r==idx and r>0: reasons.append(f"rain {rain_in_hr:.2f} in/hr")
    if s==idx and s>0: reasons.append(f"snow {snow_in_hr:.2f} in/hr")
    if wind_mph>=55:
        idx=4; reasons.append(">=55 mph: no travel any load")
    elif wind_mph>=45 and load_lb>30000:
        idx=4; reasons.append("45-54 mph + >30,000 lb: no travel")
    elif wind_mph>=35 and load_lb>40000:
        idx=max(idx,3); reasons.append("35-44 mph + >40,000 lb: severe")
    return idx, reasons
def recommend(routes):
    """Fewest Severe+ miles, fewest High miles, lowest avg risk, shortest time."""
    def key(r):
        s=r["summary"]
        return (s["severe_miles"]+s["no_travel_miles"], s["high_miles"], s["avg_risk"], s["duration_hours"])
    return min(range(len(routes)), key=lambda i:key(routes[i])) if routes else None
