import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import data from '../data/transit/train-routes.json'
import metroLines from '../data/transit/metro-lines.json'
import busStopsUrl from '../data/transit/bus-stops.json?url'
import busPatternsUrl from '../data/transit/bus-patterns.json?url'
import secunderabadPhoto from '../assets/transit/secunderabad.jpg'
import { buildMetroNetwork, nearbyStations, busRouteGroups } from '../utils/metroNetwork.js'
import { filterBusStops } from '../utils/transitData.js'
import { googleMapsTransitUrl } from '../utils/googleMapsTransit.js'

const metro=buildMetroNetwork(metroLines)
const stationById=new Map(data.stations.map(s=>[s.id,s]))
const stationRoutes=s=>data.routes.filter(r=>r.stops.includes(s.id))
const searchIcon=<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg>
const backIcon=<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>

// Place labels away from nearby markers and previously placed labels. This is
// visual layout only: routes use mapped OSM railway geometry, not these labels.
function placeLabels(points,selectedId){
 const labels=new Map(),used=[]
 for(const p of [...points].sort((a,b)=>(b.id===selectedId)-(a.id===selectedId)||stationRoutes(b).length-stationRoutes(a).length)){
  const w=Math.max(30,p.name.length*6.8),h=18
  const candidates=[[10,-20],[10,10],[-10-w,-20],[-10-w,10],[10,-40],[-10-w,-40],[10,30],[-10-w,30],[10,-60],[-10-w,-60],[10,50],[-10-w,50],[10,-80],[-10-w,-80],[10,70],[-10-w,70]]
  let best
  for(const [dx,dy] of candidates){const x=p.x+dx,y=p.y+dy;let overlaps=used.reduce((n,b)=>n+(x<b.x+b.w+3&&x+w+3>b.x&&y<b.y+b.h+3&&y+h+3>b.y?1:0),0)
   overlaps+=points.reduce((n,q)=>n+(q.id!==p.id&&q.x>=x-6&&q.x<=x+w+6&&q.y>=y-6&&q.y<=y+h+6?1:0),0)
   const score=overlaps*20+(Math.abs(dx)+Math.abs(dy))/80;if(!best||score<best.score)best={x,y,w,h,score}
  }labels.set(p.id,best);used.push(best)
 }
 return labels
}

export default function TrainNetwork({onBack,onDirections,initialStation=null}){
 const [selected,setSelected]=useState(()=>initialStation?data.stations.find(s=>s.id===initialStation.id)||null:null)
 const [route,setRoute]=useState('All'),[query,setQuery]=useState(''),[tick,setTick]=useState(0),[mapError,setMapError]=useState(false)
 const [busStops,setBusStops]=useState([]),[busState,setBusState]=useState('idle'),[busRetry,setBusRetry]=useState(0)
 const [expandedBus,setExpandedBus]=useState(null),[patterns,setPatterns]=useState([]),[patternState,setPatternState]=useState('idle'),[patternRetry,setPatternRetry]=useState(0),[showAllRoutes,setShowAllRoutes]=useState(false)
 const pane=useRef(null),mapRef=useRef(null),backButton=useRef(null)
 useEffect(()=>{const old=document.body.style.overflow,root=document.getElementById('root'),wasInert=root?.inert,previous=document.activeElement;document.body.style.overflow='hidden';if(root)root.inert=true;backButton.current?.focus();return()=>{document.body.style.overflow=old;if(root)root.inert=wasInert;if(previous?.isConnected)previous.focus()}},[])
 useEffect(()=>{
  let map
  try {map=new maplibregl.Map({container:pane.current,style:'https://tiles.openfreemap.org/styles/liberty',center:[78.46,17.43],zoom:10,attributionControl:false,pitchWithRotate:false,dragRotate:false,touchPitch:false})}
  catch {
   mapRef.current={project:([lng,lat])=>({x:20+(lng-78.27)/.37*Math.max(100,pane.current.clientWidth-40),y:175+(17.66-lat)/.42*Math.max(100,pane.current.clientHeight-250)}),easeTo:()=>{},zoomIn:()=>{},zoomOut:()=>{}}
   setMapError(true);setTick(n=>n+1);const resize=()=>setTick(n=>n+1);window.addEventListener('resize',resize);return()=>{window.removeEventListener('resize',resize);mapRef.current=null}
  }
  mapRef.current=map
  const padding=window.innerWidth>700?{left:260,right:340,top:90,bottom:65}:{left:30,right:30,top:175,bottom:75}
  const lat=data.stations.map(s=>s.lat),lng=data.stations.map(s=>s.lng)
  map.fitBounds([[Math.min(...lng)-.01,Math.min(...lat)-.01],[Math.max(...lng)+.01,Math.max(...lat)+.01]],{padding,duration:0})
  if(window.innerWidth<=700){map.setZoom(map.getZoom()+1.2);map.setCenter([78.46,17.43])}
  let frame=0;const update=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;setTick(n=>n+1)})}
  map.on('move',update);map.on('resize',update);map.on('load',()=>{for(const l of map.getStyle().layers||[])if(l.type==='symbol')map.setLayoutProperty(l.id,'visibility','none');update()})
  map.on('error',()=>setMapError(true));update()
  return()=>{cancelAnimationFrame(frame);map.remove();mapRef.current=null}
 },[])
 useEffect(()=>{const key=e=>{if(e.key==='Escape'&&selected){setSelected(null);setExpandedBus(null)}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[selected])
 useEffect(()=>{if(!selected||busState==='ready')return;let active=true;const c=new AbortController();setBusState('loading');fetch(busStopsUrl,{signal:c.signal}).then(r=>{if(!r.ok)throw Error('unavailable');return r.json()}).then(d=>{if(active){setBusStops(filterBusStops(d));setBusState('ready')}}).catch(()=>{if(active)setBusState('error')});return()=>{active=false;c.abort()}},[!!selected,busRetry])
 useEffect(()=>{if(!expandedBus||patternState==='ready')return;let active=true;const c=new AbortController();setPatternState('loading');fetch(busPatternsUrl,{signal:c.signal}).then(r=>{if(!r.ok)throw Error('unavailable');return r.json()}).then(d=>{if(!Array.isArray(d))throw Error('invalid');if(active){setPatterns(d);setPatternState('ready')}}).catch(()=>{if(active)setPatternState('error')});return()=>{active=false;c.abort()}},[!!expandedBus,patternRetry])
 const map=mapRef.current
 const points=useMemo(()=>map?data.stations.map(s=>({...s,...map.project([s.lng,s.lat])})):[],[map,tick])
 const labels=useMemo(()=>placeLabels(points,selected?.id),[points,selected?.id])
 const paths=useMemo(()=>map?data.routes.map(r=>({id:r.id,path:r.segments.map(seg=>seg.points.map((p,i)=>{const q=map.project(p);return `${i?'L':'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`}).join(' ')).join(' ')})):[],[map,tick])
 const pathById=useMemo(()=>new Map(paths.map(r=>[r.id,r.path])),[paths])
 const filtered=useMemo(()=>data.stations.filter(s=>s.name.toLowerCase().includes(query.trim().toLowerCase())),[query])
 const nearbyBus=useMemo(()=>selected&&busState==='ready'?nearbyStations(selected,busStops):[],[selected,busStops,busState])
 const nearbyMetro=useMemo(()=>selected?nearbyStations(selected,metro.stations):[],[selected])
 const stopRoutes=useMemo(()=>!expandedBus||patternState!=='ready'?[]:busRouteGroups(patterns,expandedBus),[expandedBus,patternState,patterns])
 const select=(s,fromMap=false)=>{setSelected(s);setQuery('');setExpandedBus(null);setShowAllRoutes(false);if(!fromMap&&mapRef.current)mapRef.current.easeTo({center:[s.lng,s.lat],offset:window.innerWidth<=700?[0,-100]:[-130,0],duration:400})}
 const activeRoute=data.routes.find(r=>r.id===route),drawRoutes=activeRoute?[...data.routes.filter(r=>r.id!==route),activeRoute]:data.routes
 return createPortal(<section className="metro-explore metro-fullscreen train-fullscreen" role="dialog" aria-modal="true" aria-labelledby="train-map-title">
  <div className="metro-basemap" ref={pane} role="region" aria-label="Train network map; drag or use zoom controls to explore"/>
  <svg className="metro-map-overlay" aria-label="Mapped Hyderabad train network" xmlns="http://www.w3.org/2000/svg"><defs><filter id="train-line-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>
   {drawRoutes.map(r=><g key={r.id} className="train-network-route" data-route-id={r.id} opacity={route==='All'||route===r.id?1:.18}>{route===r.id&&<path d={pathById.get(r.id)||''} fill="none" stroke={r.color} strokeWidth="21" opacity=".7" filter="url(#train-line-glow)" strokeLinecap="round" strokeLinejoin="round"/>}<path d={pathById.get(r.id)||''} fill="none" stroke="#fffefa" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/><path d={pathById.get(r.id)||''} fill="none" stroke={r.color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></g>)}
   {points.map(s=>{const p=labels.get(s.id),routes=stationRoutes(s),dim=route!=='All'&&!routes.some(r=>r.id===route),color=routes.find(r=>r.id===route)?.color||routes[0]?.color||'#344b42';return <g key={s.id} opacity={dim?.25:1} role="button" tabIndex="0" className="metro-svg-station" aria-label={`${s.name}, train station`} aria-pressed={selected?.id===s.id} onClick={()=>select(s,true)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(s,true)}}}><title>{s.name} · mapped train station</title>{Math.hypot(Math.max(p.x-s.x,0,s.x-(p.x+p.w)),Math.max(p.y-s.y,0,s.y-(p.y+p.h)))>15&&<line x1={s.x} y1={s.y} x2={Math.max(p.x,Math.min(s.x,p.x+p.w))} y2={Math.max(p.y,Math.min(s.y,p.y+p.h))} stroke="#8e998c" strokeWidth="1"/>}<circle cx={s.x} cy={s.y} r={routes.length>1?7:5} fill="#fffefa" stroke={selected?.id===s.id?'#1e281e':color} strokeWidth={selected?.id===s.id?3:2.5}/>{routes.length>1&&<circle cx={s.x} cy={s.y} r="2.5" fill="#202a20"/>}<circle cx={s.x} cy={s.y} r="13" fill="transparent"/><rect x={p.x-2} y={p.y-1} width={p.w+4} height={p.h} rx="3" fill="#fffdf4" fillOpacity=".88"/><text x={p.x} y={p.y+13} fill="#20271f" fontSize="12" fontWeight={routes.length>1?'700':'600'}>{s.name}</text></g>})}
  </svg>
  <div className="metro-floating-head"><button type="button" ref={backButton} className="metro-back" onClick={onBack}>{backIcon}<span>Transport</span></button><h1 id="train-map-title">Hyderabad trains <span>· Network map</span></h1></div>
  <div className="metro-search-wrap"><label className="metro-search"><span className="sr-only">Search train stations</span>{searchIcon}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search a station"/>{query&&<button type="button" onClick={()=>setQuery('')} aria-label="Clear station search">×</button>}</label>{query.trim()&&<div className="metro-search-results"><div className="metro-list-head"><strong>Stations</strong><span>{filtered.length} shown</span></div><div className="metro-station-list" aria-label="Train stations">{filtered.length?filtered.map(s=><button type="button" key={s.id} onClick={()=>select(s)}><span className="metro-list-marker"><i style={{background:stationRoutes(s)[0]?.color}}/></span><span><strong>{s.name}</strong><small>Mapped train station · {stationRoutes(s).length} routes</small></span><b aria-hidden="true">↗</b></button>):<p>No stations match this search.</p>}</div></div>}</div>
  <aside className="metro-line-panel train-route-panel" aria-label="Train route selector"><div className="train-route-desktop"><strong>MMTS ROUTES</strong><p>Pick a direction to highlight · colours are visual aids</p><div className="metro-line-filters"><button type="button" onClick={()=>setRoute('All')} aria-pressed={route==='All'}>All routes</button>{data.routes.map(r=><button key={r.id} type="button" style={{'--line-color':r.color}} aria-pressed={route===r.id} onClick={()=>setRoute(r.id)}><i style={{background:r.color}}/>{r.name}</button>)}</div></div><label className="train-route-mobile">Highlight route<select value={route} onChange={e=>setRoute(e.target.value)}><option value="All">All routes</option>{data.routes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label></aside>
  {selected&&<section className="metro-station-card" aria-labelledby="selected-train-station"><div className="metro-station-overline"><span>STATION DETAILS</span><button type="button" onClick={()=>{setExpandedBus(null);setSelected(null)}}>Close <span aria-hidden="true">×</span></button></div><h2 id="selected-train-station">{selected.name}</h2>{selected.name==='Secunderabad Junction'?<figure className="metro-station-photo"><img src={secunderabadPhoto} alt="Secunderabad Junction railway station"/><figcaption>Photo: <a href="https://commons.wikimedia.org/wiki/File:Secunderabad_Railway_Station_during_night_time.jpg" target="_blank" rel="noopener noreferrer">Ravi Cool guy</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a> · resized/cropped</figcaption></figure>:<div className="metro-photo-placeholder">Station photo not available yet</div>}<p>Railway station · static mapped network</p>
   <div className="train-station-route-list"><strong>Mapped route records including this station</strong><p className="metro-small">Records may omit stops or services.</p>{stationRoutes(selected).map(r=><button key={r.id} type="button" onClick={()=>setRoute(r.id)}><i style={{background:r.color}}/>{r.name}</button>)}</div>
   <details className="metro-line-stops"><summary>Stops on mapped routes</summary>{stationRoutes(selected).map(r=><details key={r.id}><summary style={{color:r.color}}>{r.name} · {r.stops.length} mapped stops</summary><ol>{r.stops.map((id,i)=>{const s=stationById.get(id);return <li key={`${id}-${i}`}><button type="button" onClick={()=>select(s)} aria-current={s.id===selected.id?'location':undefined}>{s.name}</button></li>})}</ol></details>)}<p className="metro-small">Mapped stop lists may omit stops; they are not a timetable or a guarantee of service. Check the operator.</p></details>
   <div className="metro-connection-head"><strong>Nearby Metro stations</strong><small>Nearest 6 · within 500 m</small></div>{nearbyMetro.length?<ul className="metro-nearby">{nearbyMetro.map(s=><li key={s.id}><span>{s.name} · {s.lines.join(' / ')}</span><small>~{Math.round(s.distance)} m</small></li>)}</ul>:<p className="metro-small">No Metro stations found within 500 m in this dataset.</p>}
   <div className="metro-connection-head"><strong>Nearby bus stops</strong><small>Nearest 6 · within 500 m</small></div>{busState==='loading'&&<p role="status" className="metro-small">Loading nearby bus stops…</p>}{busState==='error'&&<p role="alert" className="metro-small">Bus stops unavailable. <button className="metro-text-btn" type="button" onClick={()=>setBusRetry(n=>n+1)}>Try again</button></p>}{busState==='ready'&&(nearbyBus.length?<ul className="metro-nearby metro-bus-nearby">{nearbyBus.map(s=><li key={s.id}><div className="metro-bus-row"><span>{s.name}</span><small>~{Math.round(s.distance)} m</small></div><button className="metro-text-btn" type="button" aria-expanded={expandedBus===s.id} onClick={()=>{setExpandedBus(expandedBus===s.id?null:s.id);setShowAllRoutes(false)}}>{expandedBus===s.id?'Hide route groups':'Show route groups'}</button>{expandedBus===s.id&&<div className="metro-route-groups">{patternState==='loading'&&<p role="status">Loading route groups…</p>}{patternState==='error'&&<p role="alert">Route groups unavailable. <button className="metro-text-btn" type="button" onClick={()=>setPatternRetry(n=>n+1)}>Try again</button></p>}{patternState==='ready'&&(stopRoutes.length?<><p>Published route groups (not live):</p><div>{(showAllRoutes?stopRoutes:stopRoutes.slice(0,20)).map(r=><span key={r}>{r}</span>)}</div>{stopRoutes.length>20&&<button type="button" className="metro-text-btn" onClick={()=>setShowAllRoutes(!showAllRoutes)}>{showAllRoutes?'Show fewer':`Show all ${stopRoutes.length} route groups`}</button>}</>:<p>No route groups found in this dataset.</p>)}</div>}</li>)}</ul>:<p className="metro-small">No bus stops found within 500 m in this dataset.</p>)}
   <p className="metro-caution">Nearby does not mean a direct or accessible transfer. Distances are straight-line; verify the walking route, station and service.</p><button type="button" className="metro-direction" onClick={()=>onDirections(selected)}>Road directions to station ↗</button><a className="metro-google" href={googleMapsTransitUrl(`${selected.lat},${selected.lng}`)} target="_blank" rel="noopener noreferrer">Transit directions in Google Maps ↗</a><p className="metro-small">Opens Google Maps and sends station coordinates. Service and live details depend on Google.</p>
  </section>}
  <div className="metro-zoom" aria-label="Diagram zoom"><button type="button" onClick={()=>mapRef.current?.zoomIn()} aria-label="Zoom in">+</button><button type="button" onClick={()=>mapRef.current?.zoomOut()} aria-label="Zoom out">−</button></div>
  <div className="metro-osm-credit"><a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></div>
  {mapError&&<p className="metro-map-error" role="status">Map background could not load; station diagram remains available.</p>}<details className="metro-info"><summary>ⓘ Mapped routes · not live</summary><div><strong>Static MMTS network · not live</strong><p>Routes, track geometry and stops are from OpenStreetMap, simplified for display, and may be incomplete, disconnected or outdated. Colours distinguish routes in this app; they are not official line colours. Some routes share tracks. Station lists can omit stops; always verify services with Indian Railways.</p><p>OpenStreetMap data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL). Contains data provided by TGSRTC; <a href="https://tgsrtc.telangana.gov.in/open-data" target="_blank" rel="noreferrer">data terms</a>. The map provider receives your IP address.</p></div></details>
 </section>,document.body)
}
