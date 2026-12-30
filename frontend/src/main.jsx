import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import L from 'leaflet'; import 'leaflet/dist/leaflet.css'; import './style.css';

const COLORS=['#22c55e','#eab308','#f97316','#ef4444','#7f1d1d'];
const ROUTE_COLORS=['#38bdf8','#a78bfa','#f472b6'];
const RISK_LABELS=['Low','Moderate','High','Severe','No Travel'];
const DEFAULT_VIEW=[[39.5,-98.35],4];
const localInput=(d=new Date())=>{const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,16)};
const defaults=()=>({origin:'Chicago, IL',destination:'St. Louis, MO',departure:localInput(),load_weight_lb:35000,checkpoint_spacing_miles:25,cargo:'general'});
const LANES=[
 {name:'Chicago → St. Louis',origin:'Chicago, IL',destination:'St. Louis, MO'},
 {name:'Dallas → Houston',origin:'Dallas, TX',destination:'Houston, TX'},
 {name:'Atlanta → Charlotte',origin:'Atlanta, GA',destination:'Charlotte, NC'},
 {name:'Denver → Kansas City',origin:'Denver, CO',destination:'Kansas City, MO'},
 {name:'Seattle → Portland',origin:'Seattle, WA',destination:'Portland, OR'},
];
const CARGO={
 general:{icon:'📦',label:'General freight',preset:35000,tip:'Standard dry-van planning. Secure load, check trailer seals and weather at each stop.'},
 fragile:{icon:'🍷',label:'Fragile / electronics',preset:20000,tip:'Advisory: prefer smoother, shorter exposure; avoid severe wind and sudden stops. Brief risk score is unchanged.'},
 perishable:{icon:'🧊',label:'Perishable / reefer',preset:40000,tip:'Advisory: protect the cold chain — minimise delay, confirm reefer fuel/setpoint, plan a backup stop. Brief risk score is unchanged.'},
 hazmat:{icon:'☣️',label:'Hazmat',preset:38000,tip:'Advisory: verify placards, endorsement, tunnel/bridge and designated-route restrictions before departure. This app does not certify hazmat legality. Brief risk score is unchanged.'},
 oversized:{icon:'🏗️',label:'Oversized / heavy haul',preset:45000,tip:'Advisory: verify permits, escort rules, bridge height/weight limits and curfews. Wind exposure matters more with a large profile. Brief risk score is unchanged.'},
 livestock:{icon:'🐄',label:'Livestock',preset:42000,tip:'Advisory: plan ventilation, water/rest stops and avoid long stationary heat or cold exposure. Brief risk score is unchanged.'},
 tanker:{icon:'🛢️',label:'Tanker / liquid bulk',preset:44000,tip:'Advisory: surge and high centre of gravity — extra caution in crosswinds and on ramps. Verify compartment/compatibility rules. Brief risk score is unchanged.'},
 vehicles:{icon:'🚗',label:'Vehicles / auto hauler',preset:36000,tip:'Advisory: check height, tie-downs and clearance; high profile increases crosswind sensitivity. Brief risk score is unchanged.'},
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtH=h=>{const H=Math.floor(h),M=Math.round((h-H)*60);return `${H}h ${String(M).padStart(2,'0')}m`};

function PlaceField({id,label,value,pin,pick,onPick,onChange,onSelect,placeholder}){
 const [sug,setSug]=useState([]); const [open,setOpen]=useState(false); const [active,setActive]=useState(-1);
 const timer=useRef(null), abort=useRef(null);
 useEffect(()=>()=>{clearTimeout(timer.current);abort.current?.abort()},[]);
 function type(v){ onChange(v); setActive(-1);
   clearTimeout(timer.current); abort.current?.abort();
   if(v.trim().length<3||/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(v.trim())){setSug([]);setOpen(false);return}
   timer.current=setTimeout(async()=>{ const c=new AbortController(); abort.current=c;
     try{ const r=await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=us,ca,mx&q=${encodeURIComponent(v)}`,{signal:c.signal});
       const j=await r.json(); setSug(Array.isArray(j)?j:[]); setOpen(true);
     }catch(_){ if(!c.signal.aborted){setSug([]);setOpen(false)} }
   },350);
 }
 function choose(s){ setOpen(false); setSug([]); onSelect({lat:+s.lat,lng:+s.lon,label:s.display_name}); }
 function keys(e){ if(!open||!sug.length)return;
   if(e.key==='ArrowDown'){e.preventDefault();setActive(a=>Math.min(sug.length-1,a+1))}
   else if(e.key==='ArrowUp'){e.preventDefault();setActive(a=>Math.max(0,a-1))}
   else if(e.key==='Enter'&&active>=0){e.preventDefault();choose(sug[active])}
   else if(e.key==='Escape')setOpen(false);
 }
 return <div className="field place">
  <label htmlFor={id}>{label}{pin&&<span className="pinok"> 📍 pinned</span>}</label>
  <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={active>=0?`${id}-${active}`:undefined}
    autoComplete="off" placeholder={placeholder} value={value} required
    onChange={e=>type(e.target.value)} onKeyDown={keys} onFocus={()=>sug.length&&setOpen(true)} onBlur={()=>setTimeout(()=>setOpen(false),150)}/>
  {open&&sug.length>0&&<ul className="suggest" id={`${id}-list`} role="listbox">{sug.map((s,i)=>
    <li key={s.place_id} id={`${id}-${i}`} role="option" aria-selected={i===active} className={i===active?'active':''}
      onMouseDown={e=>{e.preventDefault();choose(s)}}>{s.display_name}</li>)}</ul>}
  <button type="button" className={pick?'pick active':'pick'} aria-pressed={pick} onClick={onPick}>
    {pick?`Click map to set ${label.toLowerCase()}…`:`📍 Pick ${label.toLowerCase()} on map`}</button>
 </div>;
}

function Dialog({open,title,onClose,children}){
 const ref=useRef(null);
 useEffect(()=>{ const d=ref.current; if(!d)return;
   if(open&&!d.open)d.showModal(); if(!open&&d.open)d.close();
 },[open]);
 return <dialog ref={ref} className="dialog" aria-label={title} onClose={onClose} onClick={e=>{if(e.target===ref.current)onClose()}}>
  <div className="dialog-head"><h2>{title}</h2><button type="button" className="ghost" aria-label="Close dialog" onClick={onClose}>✕</button></div>
  {children}</dialog>;
}

function App(){
 const [form,setForm]=useState(defaults);
 const [data,setData]=useState(null); const [sel,setSel]=useState(0); const [hour,setHour]=useState(0); const [playing,setPlaying]=useState(false);
 const [loading,setLoading]=useState(false); const [err,setErr]=useState('');
 const [pick,setPick]=useState(null); const [pins,setPins]=useState({origin:null,destination:null});
 const [dialog,setDialog]=useState(null); const [toasts,setToasts]=useState([]);
 const [recent,setRecent]=useState(()=>{try{return JSON.parse(localStorage.getItem('spotter-recent')||'[]')}catch(_){return[]}});
 const mapRef=useRef(null), layerRef=useRef(null), pinRef=useRef(null), pickRef=useRef(null), resultsRef=useRef(null);
 pickRef.current=pick;
 const cargo=CARGO[form.cargo]||CARGO.general;
 function toast(msg,kind='ok'){ const id=Date.now()+Math.random(); setToasts(t=>[...t.slice(-3),{id,msg,kind}]);
   setTimeout(()=>setToasts(t=>t.filter(x=>x.id!==id)),4500); }

 useEffect(()=>{ if(!mapRef.current){ mapRef.current=L.map('map').setView(...DEFAULT_VIEW);
   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(mapRef.current);
   mapRef.current.on('click',e=>{ const mode=pickRef.current; if(mode) choose(mode,e.latlng); }); } },[]);
 useEffect(()=>{ const onKey=e=>{ if(e.key==='Escape'){setPick(null);setDialog(null)}
   if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();document.getElementById('route-form')?.requestSubmit()}
   if(e.altKey&&e.key.toLowerCase()==='r'){e.preventDefault();reset()} };
   window.addEventListener('keydown',onKey); return ()=>window.removeEventListener('keydown',onKey); });
 async function choose(mode,{lat,lng}){
   const coords=`${lat.toFixed(5)}, ${lng.toFixed(5)}`;
   setPins(p=>({...p,[mode]:{lat,lng,label:coords}})); setForm(f=>({...f,[mode]:coords})); setPick(null);
   toast(`${mode==='origin'?'Origin':'Destination'} pinned on map`);
   try{ const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
     const j=await r.json(); const label=j.display_name;
     if(label){ setPins(p=>p[mode]&&Math.abs(p[mode].lat-lat)<1e-9?{...p,[mode]:{lat,lng,label}}:p);
       setForm(f=>f[mode]===coords?{...f,[mode]:label}:f); }
   }catch(_){/* keep coordinates */}
 }
 useEffect(()=>{ if(!mapRef.current)return;
   if(pinRef.current)pinRef.current.remove();
   const g=L.layerGroup().addTo(mapRef.current); pinRef.current=g;
   [['origin','🟢 Origin','#22c55e'],['destination','🔴 Destination','#ef4444']].forEach(([k,title,color])=>{
     const p=pins[k]; if(!p)return;
     L.circleMarker([p.lat,p.lng],{radius:10,color:'#fff',weight:3,fillColor:color,fillOpacity:1}).addTo(g)
       .bindPopup(`<b>${title}</b><br/>${esc(p.label)}<br/>${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`);
   });
 },[pins]);
 useEffect(()=>{ if(!data||!mapRef.current)return;
   if(layerRef.current)layerRef.current.remove();
   const g=L.layerGroup().addTo(mapRef.current); layerRef.current=g;
   data.heatmap.forEach(p=>{const c=COLORS[p.hourly_risk[hour]];L.circle([p.lat,p.lng],{radius:25000,color:c,fillColor:c,fillOpacity:.28,weight:0}).addTo(g)});
   data.routes.forEach((r,i)=>{L.polyline(r.geometry,{color:ROUTE_COLORS[i],weight:i===sel?6:3,opacity:i===sel?1:.55}).addTo(g)
     .bindTooltip(`Route ${i+1}${i===data.recommended_route_id?' ★ recommended':''}`)});
   const r=data.routes[sel];
   r.checkpoints.forEach(c=>{L.circleMarker([c.lat,c.lng],{radius:6,color:'#fff',weight:2,fillColor:COLORS[c.risk_index],fillOpacity:1}).addTo(g)
     .bindPopup(`<b>Mile ${c.mile} — ${esc(c.risk)}</b><br/>ETA ${new Date(c.eta).toLocaleString()}<br/>Wind ${c.weather.wind_mph.toFixed(0)} mph · Rain ${c.weather.rain_in_hr.toFixed(2)} in/hr · Snow ${c.weather.snow_in_hr.toFixed(2)} in/hr<br/>${esc(c.reasons.join('; '))}`)});
   mapRef.current.fitBounds(L.latLngBounds(r.geometry),{padding:[30,30]});
 },[data,sel,hour]);
 useEffect(()=>{ if(!playing||!data)return;
   const t=setInterval(()=>setHour(h=>h>=48?0:h+1),700);
   return ()=>clearInterval(t); },[playing,data]);
 function setHourManual(h){ setPlaying(false); setHour(h); }

 const set=(k,v)=>{setForm(f=>({...f,[k]:v}));
   if(k==='origin'||k==='destination')setPins(p=>({...p,[k]:null}))};
 const selectPlace=(k,p)=>{setPins(x=>({...x,[k]:p}));setForm(f=>({...f,[k]:p.label}));toast(`${k==='origin'?'Origin':'Destination'} set: ${p.label.split(',')[0]}`)};
 function swap(){ setForm(f=>({...f,origin:f.destination,destination:f.origin}));
   setPins(p=>({origin:p.destination,destination:p.origin})); toast('Origin and destination swapped'); }
 function lane(l){ setForm(f=>({...f,origin:l.origin,destination:l.destination}));
   setPins({origin:null,destination:null}); toast(`Lane loaded: ${l.name}`); }
 function setCargo(k){ const c=CARGO[k]; setForm(f=>({...f,cargo:k,load_weight_lb:c.preset}));
   toast(`${c.icon} ${c.label} — load preset ${c.preset.toLocaleString()} lb (editable)`); }
 function departIn(hours){ setForm(f=>({...f,departure:localInput(new Date(Date.now()+hours*3600000))})); }
 async function submit(e){ e.preventDefault(); setLoading(true); setErr('');
   const place=k=>pins[k]?`${pins[k].lat},${pins[k].lng}`:form[k];
   try{ const res=await fetch('/backend/routes',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({origin:place('origin'),destination:place('destination'),departure:new Date(form.departure).toISOString(),
       load_weight_lb:+form.load_weight_lb,checkpoint_spacing_miles:+form.checkpoint_spacing_miles,cargo_type:form.cargo})});
     const j=await res.json(); if(!res.ok)throw new Error(j.error||`Request failed (${res.status})`);
     setData(j); setSel(j.recommended_route_id??0); setHour(0); setPlaying(false);
     const rec={origin:form.origin,destination:form.destination,at:Date.now()};
     setRecent(prev=>{const next=[rec,...prev.filter(x=>x.origin!==rec.origin||x.destination!==rec.destination)].slice(0,5);
       try{localStorage.setItem('spotter-recent',JSON.stringify(next))}catch(_){} return next});
     toast(`3 routes ready — Route ${(j.recommended_route_id??0)+1} recommended`);
     setTimeout(()=>resultsRef.current?.scrollIntoView({behavior:'smooth',block:'start'}),80);
   }catch(x){ setErr(String(x.message||x)); toast('Routing failed — check places and retry','bad'); }
   setLoading(false); }
 function reset(){ setForm(defaults()); setData(null); setSel(0); setHour(0); setPlaying(false); setErr(''); setLoading(false);
   setPick(null); setPins({origin:null,destination:null});
   if(layerRef.current){layerRef.current.remove();layerRef.current=null}
   if(mapRef.current)mapRef.current.setView(...DEFAULT_VIEW); toast('Reset to Chicago → St. Louis defaults'); }
 const summary=useMemo(()=>{ if(!data)return '';
   const r=data.routes[data.recommended_route_id];
   return `Spotter: ${form.origin} → ${form.destination} | ${cargo.label}, ${(+form.load_weight_lb).toLocaleString()} lb | Recommended Route ${data.recommended_route_id+1}: ${r.summary.distance_miles} mi, ${fmtH(r.summary.duration_hours)}, max risk ${r.summary.max_risk}, High ${r.summary.high_miles} mi, Severe ${r.summary.severe_miles} mi, No Travel ${r.summary.no_travel_miles} mi. ${data.recommendation_reason}`;
 },[data,form,cargo]);
 async function copySummary(){ try{await navigator.clipboard.writeText(summary);toast('Trip summary copied')}catch(_){toast('Copy blocked by browser','bad')} }
 async function shareSummary(){ if(navigator.share){try{await navigator.share({title:'Spotter trip plan',text:summary,url:location.href})}catch(_){}}
   else copySummary(); }
 const worst=data?data.routes[sel].checkpoints.reduce((a,c)=>c.risk_index>(a?.risk_index??-1)?c:a,null):null;

 return <div className="wrap">
  <a className="skip" href="#route-form">Skip to route planner</a>
  <header className="hero"><div><h1>🚛 Spotter</h1>
   <p>Weather-Aware Truck Routing — safest route by weather risk, load &amp; travel time</p>
   <p className="steps" aria-label="How it works"><span>1 · Enter lane</span><span>2 · Compare 3 routes</span><span>3 · Check checkpoints + 48h heatmap</span></p></div>
   <nav className="headbtns" aria-label="Help">
    <button type="button" className="ghost" onClick={()=>setDialog('how')}>❓ How it works</button>
    <button type="button" className="ghost" onClick={()=>setDialog('risk')}>⚠️ Risk guide</button>
    <button type="button" className="ghost" onClick={()=>setDialog('cargo')}>📦 Cargo guide</button>
   </nav></header>

  <section className="panel lanes" aria-label="Popular lanes"><strong>Popular lanes</strong>
   {LANES.map(l=><button key={l.name} type="button" className="chip" onClick={()=>lane(l)}>{l.name}</button>)}
   {recent.length>0&&<><strong>Recent</strong>{recent.map((r,i)=><button key={i} type="button" className="chip recent"
     onClick={()=>lane({name:`${r.origin} → ${r.destination}`,origin:r.origin,destination:r.destination})}>{r.origin.split(',')[0]} → {r.destination.split(',')[0]}</button>)}</>}
  </section>

  <form id="route-form" onSubmit={submit} className="panel planner" aria-label="Route planner">
   <PlaceField id="origin" label="Origin" placeholder="City, address or ZIP — start typing" value={form.origin} pin={pins.origin}
     pick={pick==='origin'} onPick={()=>setPick(pick==='origin'?null:'origin')}
     onChange={v=>set('origin',v)} onSelect={p=>selectPlace('origin',p)}/>
   <button type="button" className="swap" aria-label="Swap origin and destination" title="Swap origin and destination" onClick={swap}>⇅</button>
   <PlaceField id="destination" label="Destination" placeholder="City, address or ZIP — start typing" value={form.destination} pin={pins.destination}
     pick={pick==='destination'} onPick={()=>setPick(pick==='destination'?null:'destination')}
     onChange={v=>set('destination',v)} onSelect={p=>selectPlace('destination',p)}/>
   <div className="field"><label htmlFor="departure">Departure</label>
    <input id="departure" type="datetime-local" value={form.departure} onChange={e=>set('departure',e.target.value)} required/>
    <div className="minirow">{[[0,'Now'],[3,'+3h'],[12,'+12h'],[24,'Tomorrow']].map(([h,l])=>
      <button key={l} type="button" className="mini" onClick={()=>departIn(h)}>{l}</button>)}</div></div>
   <div className="field"><label htmlFor="cargo">Goods / cargo type</label>
    <select id="cargo" value={form.cargo} onChange={e=>setCargo(e.target.value)}>
     {Object.entries(CARGO).map(([k,c])=><option key={k} value={k}>{c.icon} {c.label}</option>)}</select>
    <small className="advisory">{cargo.tip}</small></div>
   <div className="field"><label htmlFor="load">Load weight (lb)</label>
    <input id="load" type="number" min="0" max="120000" step="500" value={form.load_weight_lb}
      onChange={e=>set('load_weight_lb',e.target.value)} required/>
    <div className="minirow">{[10000,30000,40000,45000].map(w=><button key={w} type="button" className="mini"
      onClick={()=>set('load_weight_lb',w)}>{w/1000}k</button>)}</div></div>
   <div className="field"><label htmlFor="spacing">Weather checkpoints every</label>
    <select id="spacing" value={form.checkpoint_spacing_miles} onChange={e=>set('checkpoint_spacing_miles',e.target.value)}>
     <option value="10">10 miles — detailed</option><option value="25">25 miles — balanced</option><option value="50">50 miles — fast</option></select></div>
   <div className="actions">
    <button className="primary" disabled={loading} aria-busy={loading}>{loading?'Routing + weather…':'Find safest route'}</button>
    <button type="button" className="reset" onClick={reset}>↺ Reset</button>
    <small>Ctrl/⌘+Enter to search · Alt+R reset · Esc cancel</small></div>
   {pick&&<p className="hint" role="status">Click anywhere on the map to mark the {pick}. Press Esc or the button again to cancel.</p>}
   {err&&<p className="err" role="alert">⚠️ {err} — try a nearby city name, a map pin, or Reset.</p>}
   {loading&&<div className="loading" role="status" aria-live="polite"><span className="spinner" aria-hidden="true"></span>
     Geocoding lane → building 3 routes → sampling weather at every checkpoint ETA…</div>}
  </form>

  <section className="panel slider" aria-label="Forecast heatmap controls">
   <div className="heat-head">
    <button type="button" className={playing?'playbtn playing':'playbtn'} disabled={!data}
      aria-pressed={playing} aria-controls="hour"
      aria-label={playing?'Pause heatmap animation':'Play heatmap animation, 0 to 48 hours'}
      title={data?(playing?'Pause heatmap animation':'Play heatmap animation'):'Run a route first to play the heatmap'}
      onClick={()=>setPlaying(p=>!p)}>
      <span aria-hidden="true">{playing?'⏸':'▶'}</span> {playing?'Pause heatmap':'Play heatmap'}</button>
    <span className="heat-status" role="status" aria-live="polite">
      {data?(playing?`Playing · +${hour}h of 48h`:`Paused · +${hour}h of 48h`):'Run a route, then press Play'}</span>
   </div>
   <label htmlFor="hour">Weather heatmap forecast: <b>+{hour}h</b> (0–48h)
    <input id="hour" type="range" min="0" max="48" value={hour} onChange={e=>setHourManual(+e.target.value)}
      aria-valuetext={`${hour} hours from departure`}/></label>
   <div className="minirow">{[0,6,12,24,48].map(h=><button key={h} type="button" className="mini" onClick={()=>setHourManual(h)}>+{h}h</button>)}</div>
   <div className="legend">{RISK_LABELS.map((l,i)=><span key={l}><i style={{background:COLORS[i]}}></i>{l}</span>)}</div>
   {!data&&<p className="muted">Run a route to light up the corridor heatmap, then press Play or drag the slider to see risk evolve.</p>}
  </section>
  <div id="map" className={pick?'picking':''} role="application" aria-label="Route map. Use Pick origin or Pick destination, then click the map to place a pin."></div>

  {data&&<section ref={resultsRef} aria-live="polite">
   <p className="rec">★ Recommended: <b>Route {data.recommended_route_id+1}</b> — {data.recommendation_reason}</p>
   <p className="muted">{cargo.icon} {cargo.label} advisory: {cargo.tip}</p>
   {worst&&worst.risk_index>=2&&<p className="alert" role="alert">⚠️ Worst checkpoint on Route {sel+1}: mile {worst.mile}, {worst.risk} at {new Date(worst.eta).toLocaleString()} — {worst.reasons.join('; ')||'see table below'}.</p>}
   <div className="actions share">
    <button type="button" onClick={copySummary}>📋 Copy trip summary</button>
    <button type="button" onClick={shareSummary}>↗ Share</button>
    <button type="button" onClick={()=>window.print()}>🖨 Print / PDF</button></div>
   <div className="cards" role="tablist" aria-label="Route options">{data.routes.map((r,i)=>
    <article key={i} role="tab" tabIndex={0} aria-selected={i===sel} className={i===sel?'card sel':'card'}
      onClick={()=>setSel(i)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSel(i)}}}>
     <h3 style={{color:ROUTE_COLORS[i]}}>Route {i+1}{i===data.recommended_route_id?' ★ recommended':''}</h3>
     <p className="big">{r.summary.distance_miles} mi · {fmtH(r.summary.duration_hours)}</p>
     <p>Max risk <span className="badge" style={{background:COLORS[RISK_LABELS.indexOf(r.summary.max_risk)]}}>{r.summary.max_risk}</span>
        {' '}· avg risk {r.summary.avg_risk}</p>
     <div className="riskbar" aria-hidden="true">{[['low_miles',0],['moderate_miles',1],['high_miles',2],['severe_miles',3],['no_travel_miles',4]]
       .map(([k,idx])=>r.summary[k]>0&&<span key={k} style={{background:COLORS[idx],flexGrow:r.summary[k]}} title={`${RISK_LABELS[idx]} ${r.summary[k]} mi`}></span>)}</div>
     <p>High {r.summary.high_miles} mi · Severe {r.summary.severe_miles} mi · No Travel {r.summary.no_travel_miles} mi</p>
     <p>{r.checkpoints.length} checkpoints @ {data.checkpoint_spacing_miles} mi</p></article>)}</div>
   <h2>Compare routes</h2>
   <div className="table"><table><thead><tr><th>Route</th><th>Distance</th><th>Drive time</th><th>Max risk</th><th>High mi</th><th>Severe mi</th><th>No-Travel mi</th><th>Avg risk</th></tr></thead>
    <tbody>{data.routes.map((r,i)=><tr key={i} className={i===sel?'selrow':''} onClick={()=>setSel(i)}>
     <td><b style={{color:ROUTE_COLORS[i]}}>Route {i+1}{i===data.recommended_route_id?' ★':''}</b></td>
     <td>{r.summary.distance_miles} mi</td><td>{fmtH(r.summary.duration_hours)}</td><td>{r.summary.max_risk}</td>
     <td>{r.summary.high_miles}</td><td>{r.summary.severe_miles}</td><td>{r.summary.no_travel_miles}</td><td>{r.summary.avg_risk}</td></tr>)}</tbody></table></div>
   <h2>Checkpoints — Route {sel+1}</h2>
   <div className="table"><table><thead><tr><th>Mile</th><th>ETA</th><th>Wind</th><th>Rain</th><th>Snow</th><th>Risk</th><th>Why</th></tr></thead>
    <tbody>{data.routes[sel].checkpoints.map((c,i)=><tr key={i}><td>{c.mile}</td><td>{new Date(c.eta).toLocaleString()}</td>
     <td>{c.weather.wind_mph.toFixed(0)} mph</td><td>{c.weather.rain_in_hr.toFixed(2)} in/hr</td><td>{c.weather.snow_in_hr.toFixed(2)} in/hr</td>
     <td><span className="badge" style={{background:COLORS[c.risk_index]}}>{c.risk}</span></td><td>{c.reasons.join('; ')||'—'}</td></tr>)}</tbody></table></div>
  </section>}
  {!data&&!loading&&<section className="panel empty"><h2>New here?</h2>
   <p>Pick a popular lane above, or type two places (autocomplete helps), choose your goods type, then <b>Find safest route</b>.
   You get 3 routes ranked safety-first, weather at every checkpoint ETA, and a 0–48h corridor heatmap.</p>
   <button type="button" onClick={()=>setDialog('how')}>See how Spotter works</button></section>}

  <footer><div className="credit">Built by Hassaan Azam · Spotter Full Stack Developer assessment — Weather-Aware Truck Routing (React + Django)</div>
   Routing: OSRM · Geocoding: Nominatim · Weather: Open-Meteo · Frontend: React + Leaflet.
   Cargo notes are planning advisories only — brief wind/rain/snow + load scoring is unchanged.</footer>

  <div className="toasts" aria-live="polite">{toasts.map(t=><div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}</div>
  <Dialog open={dialog==='how'} title="How Spotter works" onClose={()=>setDialog(null)}>
   <ol><li><b>Enter your lane</b> — type with autocomplete, tap a popular/recent lane, swap with ⇅, or 📍 pin exact points on the map.</li>
   <li><b>Set departure, goods type and load.</b> Cargo presets fill a sensible load (editable) and show planning advisories.</li>
   <li><b>Compare 3 routes.</b> Weather is sampled every 10/25/50 miles at the truck's ETA for each checkpoint.</li>
   <li><b>Recommendation is safety-first:</b> fewest Severe/No-Travel miles, then fewest High miles, lowest average risk, shortest time.</li>
   <li><b>Press ▶ Play heatmap</b> (or drag the 0–48h slider) to see corridor risk evolve; click any checkpoint for wind/rain/snow and reasons.</li></ol>
   <p>Keyboard: Ctrl/⌘+Enter search · Alt+R reset · Esc cancel/close · ↑↓ + Enter in place suggestions.</p></Dialog>
  <Dialog open={dialog==='risk'} title="Risk guide (brief-exact)" onClose={()=>setDialog(null)}>
   <div className="table"><table><thead><tr><th>Risk</th><th>Wind</th><th>Rain</th><th>Snow</th></tr></thead><tbody>
    <tr><td>Low</td><td>&lt;25 mph</td><td>&lt;0.10 in/hr</td><td>&lt;0.5 in/hr</td></tr>
    <tr><td>Moderate</td><td>25–34</td><td>0.10–0.25</td><td>0.5–1.0</td></tr>
    <tr><td>High</td><td>35–44</td><td>0.25–0.50</td><td>1.0–2.0</td></tr>
    <tr><td>Severe</td><td>45–54</td><td>0.50–1.00</td><td>2.0–3.0</td></tr>
    <tr><td>No Travel</td><td>≥55</td><td>&gt;1.00</td><td>&gt;3.0</td></tr></tbody></table></div>
   <p><b>Load rules:</b> ≥55 mph = No Travel at any load · 45–54 mph + over 30,000 lb = No Travel · 35–44 mph + over 40,000 lb = Severe.</p></Dialog>
  <Dialog open={dialog==='cargo'} title="Cargo / goods guide" onClose={()=>setDialog(null)}>
   <ul className="cargolist">{Object.values(CARGO).map(c=><li key={c.label}><b>{c.icon} {c.label}</b> — preset {c.preset.toLocaleString()} lb. {c.tip}</li>)}</ul>
   <p>Cargo advisories never change the brief risk score or recommendation order; they flag permits, cold-chain, securement and restriction checks a dispatcher still owns.</p></Dialog>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
