import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import L from 'leaflet'; import 'leaflet/dist/leaflet.css'; import './style.css';
const COLORS=['#22c55e','#eab308','#f97316','#ef4444','#7f1d1d'];
const ROUTE_COLORS=['#38bdf8','#a78bfa','#f472b6'];
function App(){
 const [form,setForm]=useState({origin:'Chicago, IL',destination:'St. Louis, MO',departure:new Date().toISOString().slice(0,16),load_weight_lb:35000,checkpoint_spacing_miles:25});
 const [data,setData]=useState(null); const [sel,setSel]=useState(0); const [hour,setHour]=useState(0);
 const [loading,setLoading]=useState(false); const [err,setErr]=useState('');
 const mapRef=useRef(null), layerRef=useRef(null);
 useEffect(()=>{ if(!mapRef.current){ mapRef.current=L.map('map').setView([39.5,-98.35],4);
   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(mapRef.current);} },[]);
 useEffect(()=>{ if(!data||!mapRef.current) return;
   if(layerRef.current) layerRef.current.remove();
   const g=L.layerGroup().addTo(mapRef.current); layerRef.current=g;
   data.heatmap.forEach(p=>{ L.circle([p.lat,p.lng],{radius:25000,color:COLORS[p.hourly_risk[hour]],fillColor:COLORS[p.hourly_risk[hour]],fillOpacity:.28,weight:0}).addTo(g); });
   data.routes.forEach((r,i)=>{ L.polyline(r.geometry,{color:ROUTE_COLORS[i],weight:i===sel?6:3,opacity:i===sel?1:.55}).addTo(g)
     .bindTooltip(`Route ${i+1}${i===data.recommended_route_id?' ★ recommended':''}`); });
   const r=data.routes[sel];
   r.checkpoints.forEach(c=>{ L.circleMarker([c.lat,c.lng],{radius:6,color:'#fff',weight:2,fillColor:COLORS[c.risk_index],fillOpacity:1}).addTo(g)
     .bindPopup(`<b>Mile ${c.mile} — ${c.risk}</b><br/>ETA ${new Date(c.eta).toLocaleString()}<br/>Wind ${c.weather.wind_mph.toFixed(0)} mph · Rain ${c.weather.rain_in_hr.toFixed(2)} in/hr · Snow ${c.weather.snow_in_hr.toFixed(2)} in/hr<br/>${c.reasons.join('; ')}`); });
   mapRef.current.fitBounds(L.latLngBounds(r.geometry),{padding:[30,30]});
 },[data,sel,hour]);
 async function submit(e){ e.preventDefault(); setLoading(true); setErr('');
   try{ const res=await fetch('/backend/routes/',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({...form,load_weight_lb:+form.load_weight_lb,checkpoint_spacing_miles:+form.checkpoint_spacing_miles,departure:new Date(form.departure).toISOString()})});
     const j=await res.json(); if(!res.ok) throw new Error(j.error||res.status);
     setData(j); setSel(j.recommended_route_id??0);
   }catch(x){ setErr(String(x.message||x)); } setLoading(false); }
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 return <div className="wrap"><header><h1>🚛 Spotter</h1><p>Weather-Aware Truck Routing — safest route by weather risk, load &amp; travel time</p></header>
 <form onSubmit={submit} className="panel">
  <label>Origin<input value={form.origin} onChange={e=>set('origin',e.target.value)} required/></label>
  <label>Destination<input value={form.destination} onChange={e=>set('destination',e.target.value)} required/></label>
  <label>Departure<input type="datetime-local" value={form.departure} onChange={e=>set('departure',e.target.value)} required/></label>
  <label>Load weight (lb)<input type="number" min="0" value={form.load_weight_lb} onChange={e=>set('load_weight_lb',e.target.value)} required/></label>
  <label>Checkpoints every<select value={form.checkpoint_spacing_miles} onChange={e=>set('checkpoint_spacing_miles',e.target.value)}>
    <option value="10">10 miles</option><option value="25">25 miles</option><option value="50">50 miles</option></select></label>
  <button disabled={loading}>{loading?'Routing + weather…':'Find safest route'}</button>
  {err&&<p className="err">{err}</p>}
 </form>
 <div className="panel slider"><label>Weather heatmap forecast: <b>+{hour}h</b> (0–48h)
  <input type="range" min="0" max="48" value={hour} onChange={e=>setHour(+e.target.value)}/></label>
  <div className="legend">{['Low','Moderate','High','Severe','No Travel'].map((l,i)=><span key={l}><i style={{background:COLORS[i]}}></i>{l}</span>)}</div></div>
 <div id="map"></div>
 {data&&<><p className="rec">★ Recommended: <b>Route {data.recommended_route_id+1}</b> — {data.recommendation_reason}</p>
 <div className="cards">{data.routes.map((r,i)=><article key={i} className={i===sel?'card sel':'card'} onClick={()=>setSel(i)}>
   <h3 style={{color:ROUTE_COLORS[i]}}>Route {i+1}{i===data.recommended_route_id?' ★':''}</h3>
   <p>{r.summary.distance_miles} mi · {r.summary.duration_hours} h · max risk <b>{r.summary.max_risk}</b></p>
   <p>High {r.summary.high_miles} mi · Severe {r.summary.severe_miles} mi · No Travel {r.summary.no_travel_miles} mi</p>
   <p>{r.checkpoints.length} checkpoints @ {data.checkpoint_spacing_miles} mi</p></article>)}</div>
 <h2>Checkpoints — Route {sel+1}</h2><div className="table"><table><thead><tr><th>Mile</th><th>ETA</th><th>Wind</th><th>Rain</th><th>Snow</th><th>Risk</th><th>Why</th></tr></thead>
 <tbody>{data.routes[sel].checkpoints.map((c,i)=><tr key={i}><td>{c.mile}</td><td>{new Date(c.eta).toLocaleString()}</td>
 <td>{c.weather.wind_mph.toFixed(0)} mph</td><td>{c.weather.rain_in_hr.toFixed(2)} in/hr</td><td>{c.weather.snow_in_hr.toFixed(2)} in/hr</td>
 <td><span className="badge" style={{background:COLORS[c.risk_index]}}>{c.risk}</span></td><td>{c.reasons.join('; ')||'—'}</td></tr>)}</tbody></table></div></>}
 <footer>Routing: OSRM · Geocoding: Nominatim · Weather: Open-Meteo · Backend: Django · Frontend: React + Leaflet</footer></div>;
}
createRoot(document.getElementById('root')).render(<App/>);
