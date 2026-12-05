import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import metroLines from '../data/transit/metro-lines.json'
import moosapetPhoto from '../assets/transit/moosapet.jpg'
import hitecPhoto from '../assets/transit/hitec.jpg'
import paradePhoto from '../assets/transit/parade.jpg'
import trainNetwork from '../data/transit/train-network.json'
import busStopsUrl from '../data/transit/bus-stops.json?url'
import busPatternsUrl from '../data/transit/bus-patterns.json?url'
import { filterBusStops } from '../utils/transitData.js'
import { buildMetroNetwork, nearbyStations, busRouteGroups } from '../utils/metroNetwork.js'
import { googleMapsTransitUrl } from '../utils/googleMapsTransit.js'

const stationPhotos={Moosapet:{src:moosapetPhoto,author:'Batthini Vinay Kumar Goud',url:'https://commons.wikimedia.org/wiki/File:Moosapaet_Metro.jpg'},'HITEC City':{src:hitecPhoto,author:'Rajanarmadesn',url:'https://commons.wikimedia.org/wiki/File:Hiteccitymetro.jpg'},'Parade Grounds':{src:paradePhoto,author:'Rajanarmadesn',url:'https://commons.wikimedia.org/wiki/File:Parade_ground_metro.png'}}
const COLORS={Red:'#b72e30',Blue:'#176497',Green:'#237348'}
const network=buildMetroNetwork(metroLines)
// Lines connect mapped station locations directly. Their exact track shapes are not known.
function positionLabels(points){
 const labels=new Map(), used=[]
 const sorted=[...points].sort((a,b)=>b.lines.length-a.lines.length)
 for(const s of sorted){
  const width=Math.max(30,s.name.length*6.8),height=18
  const candidates=[[10,-20],[10,10],[-10-width,-20],[-10-width,10],[10,-40],[-10-width,-40],[10,30],[-10-width,30],[10,-60],[-10-width,-60],[10,50],[-10-width,50],[10,-80],[-10-width,-80],[10,70],[-10-width,70]]
  let best=null
  for(const [dx,dy] of candidates){
   const x=s.x+dx,y=s.y+dy,r={x,y,w:width,h:height}
   const overlap=used.reduce((sum,b)=>sum+(x<b.x+b.w+3&&x+width+3>b.x&&y<b.y+b.h+3&&y+height+3>b.y?1:0),0)
   const pointOverlap=points.reduce((sum,p)=>sum+(p.id!==s.id&&p.x>=x-6&&p.x<=x+width+6&&p.y>=y-6&&p.y<=y+height+6?1:0),0)
   const score=overlap*20+pointOverlap*10+(Math.abs(dx)+Math.abs(dy))/80
   if(!best||score<best.score)best={...r,score}
  }
  labels.set(s.id,best);used.push(best)
 }
 return labels
}
const lineText = s => s.lines.map(l=>`${l} line`).join(' · ')
const icon = (kind) => <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{kind==='search'?<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></>:kind==='back'?<><path d="M19 12H5M11 18l-6-6 6-6"/></>:<><path d="M4 12h16M14 6l6 6-6 6"/></>}</svg>

export default function MetroNetwork({onBack,onDirections,initialStation=null}){
 const [selected,setSelected]=useState(()=>initialStation?network.stations.find(s=>s.members.some(m=>m.line===initialStation.line&&m.index===initialStation.index))||null:null),[line,setLine]=useState('All'),[query,setQuery]=useState(''),[mapTick,setMapTick]=useState(0),[mapError,setMapError]=useState(false)
 const [busStops,setBusStops]=useState([]),[busState,setBusState]=useState('idle'),[busRetry,setBusRetry]=useState(0)
 const [expandedBus,setExpandedBus]=useState(null),[showAllRoutes,setShowAllRoutes]=useState(false),[patterns,setPatterns]=useState([]),[patternState,setPatternState]=useState('idle'),[patternRetry,setPatternRetry]=useState(0)
 const pane=useRef(null),mapRef=useRef(null),details=useRef(null),selectedFromMap=useRef(false),backButton=useRef(null)
 useEffect(()=>{const old=document.body.style.overflow,root=document.getElementById('root'),wasInert=root?.inert,previous=document.activeElement;document.body.style.overflow='hidden';if(root)root.inert=true;backButton.current?.focus();return()=>{document.body.style.overflow=old;if(root)root.inert=wasInert;if(previous?.isConnected)previous.focus()}},[])
 useEffect(()=>{
  let map
  try {
   map=new maplibregl.Map({container:pane.current,style:'https://tiles.openfreemap.org/styles/liberty',center:[78.465,17.425],zoom:10.5,attributionControl:false,pitchWithRotate:false,dragRotate:false,touchPitch:false})
  } catch {
   // WebGL can be unavailable: retain searchable, selectable stations with a
   // basic static projection instead of leaving a blank or broken screen.
   mapRef.current={project:([lng,lat])=>({x:20+(lng-78.365)/.205*Math.max(100,pane.current.clientWidth-40),y:175+(17.505-lat)/.16*Math.max(100,pane.current.clientHeight-250)}),easeTo:()=>{},zoomIn:()=>{},zoomOut:()=>{}}
   setMapError(true);setMapTick(n=>n+1)
   const resize=()=>setMapTick(n=>n+1);window.addEventListener('resize',resize)
   return()=>{window.removeEventListener('resize',resize);mapRef.current=null}
  }
  mapRef.current=map
  const padding=window.innerWidth>700?{left:220,right:340,top:90,bottom:65}:{left:30,right:30,top:175,bottom:75}
  map.fitBounds([[78.365,17.345],[78.57,17.505]],{padding,duration:0})
  // On small screens show a readable central section; users can pan the rest.
  if(window.innerWidth<=700){map.setZoom(map.getZoom()+1.2);map.setCenter([78.465,17.425])}
  let frame=0
  const update=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;setMapTick(n=>n+1)})}
  map.on('move',update);map.on('resize',update);map.on('load',()=>{
   // The base map is only geographic context: keep its labels from competing
   // with the Metro station names and route diagram.
   for(const layer of map.getStyle().layers||[])if(layer.type==='symbol')map.setLayoutProperty(layer.id,'visibility','none')
   update()
  })
  map.on('error',()=>setMapError(true))
  update()
  return()=>{cancelAnimationFrame(frame);map.remove();mapRef.current=null}
 },[])
 useEffect(()=>{const key=e=>{if(e.key==='Escape'&&selected){setSelected(null);setExpandedBus(null)}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[selected])
 useEffect(()=>{
  if(!selected||busState==='ready')return
  const controller=new AbortController();let active=true;setBusState('loading')
  fetch(busStopsUrl,{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error('Stops unavailable');return r.json()})
   .then(data=>{const valid=filterBusStops(data);if(active){setBusStops(valid);setBusState('ready')}})
   .catch(()=>{if(active)setBusState('error')})
  return()=>{active=false;controller.abort()}
 // Keep the fetch independent of switching selected stations.
 },[!!selected,busRetry])
 useEffect(()=>{
  if(!expandedBus||patternState==='ready')return
  const controller=new AbortController();let active=true;setPatternState('loading')
  fetch(busPatternsUrl,{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error('Routes unavailable');return r.json()})
   .then(data=>{if(!Array.isArray(data))throw new Error('Invalid routes');if(active){setPatterns(data);setPatternState('ready')}})
   .catch(()=>{if(active)setPatternState('error')})
  return()=>{active=false;controller.abort()}
 },[!!expandedBus,patternRetry])
 const stopRoutes=useMemo(()=>!expandedBus||patternState!=='ready'?[]:busRouteGroups(patterns,expandedBus),[expandedBus,patternState,patterns])
 const filtered=useMemo(()=>network.stations.filter(s=>(line==='All'||s.lines.includes(line))&&s.name.toLowerCase().includes(query.trim().toLowerCase())),[line,query])
 const nearbyBus=useMemo(()=>selected&&busState==='ready'?nearbyStations(selected,busStops):[],[selected,busStops,busState])
 const nearbyRail=useMemo(()=>selected?nearbyStations(selected,trainNetwork.stations):[],[selected])
 const map=mapRef.current
 // mapTick updates these screen positions as the real basemap pans or zooms.
 const points=useMemo(()=>map?network.stations.map(s=>({...s,...map.project([s.lng,s.lat])})):[],[map,mapTick])
 const pointById=useMemo(()=>new Map(points.map(p=>[p.id,p])),[points])
 const labelPositions=useMemo(()=>positionLabels(points),[points])
 const select=(s,fromMap=false)=>{selectedFromMap.current=fromMap;setExpandedBus(null);setShowAllRoutes(false);setSelected(s);setQuery('');if(!fromMap&&mapRef.current)mapRef.current.easeTo({center:[s.lng,s.lat],offset:window.innerWidth<=700?[0,-100]:[-130,0],duration:400})}
 const zoomIn=()=>mapRef.current?.zoomIn()
 const zoomOut=()=>mapRef.current?.zoomOut()
 return createPortal(<section className="metro-explore metro-fullscreen" role="dialog" aria-modal="true" aria-labelledby="metro-title">
  <div className="metro-basemap" ref={pane} role="region" aria-label="Metro network map; drag or use zoom controls to explore"/>
  <svg className="metro-map-overlay" aria-label="Schematic Hyderabad Metro network" xmlns="http://www.w3.org/2000/svg">
   <defs><filter id="line-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>
   {network.lines.map(l=>{const route=l.stations.map(s=>pointById.get(s.id)).filter(Boolean).map(p=>`${p.x},${p.y}`).join(' ');return <g key={l.name} className={`metro-network-line metro-network-line--${l.name.toLowerCase()}`} opacity={line==='All'||line===l.name?1:.22}>{line===l.name&&<polyline points={route} fill="none" stroke={COLORS[l.name]} strokeWidth="22" opacity=".7" filter="url(#line-glow)" strokeLinejoin="round" strokeLinecap="round"/>}<polyline points={route} fill="none" stroke="#fffefa" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round"/><polyline points={route} fill="none" stroke={COLORS[l.name]} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round"/></g>})}
   {points.map(s=>{const {x,y}=s,label=labelPositions.get(s.id),dim=line!=='All'&&!s.lines.includes(line);return <g key={s.id} opacity={dim?.25:1} role="button" tabIndex="0" className="metro-svg-station" aria-label={`${s.name}, ${lineText(s)}`} aria-pressed={selected?.id===s.id} onClick={()=>select(s,true)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(s,true)}}}>
    <title>{s.name} · {lineText(s)}</title>{Math.hypot(Math.max(label.x-x,0,x-(label.x+label.w)),Math.max(label.y-y,0,y-(label.y+label.h)))>15&&<line x1={x} y1={y} x2={Math.max(label.x,Math.min(x,label.x+label.w))} y2={Math.max(label.y,Math.min(y,label.y+label.h))} stroke="#8e998c" strokeWidth="1"/>}<circle cx={x} cy={y} r={s.lines.length>1?7:5} fill="#fffefa" stroke={selected?.id===s.id?'#1e281e':COLORS[s.lines[0]]} strokeWidth={selected?.id===s.id?3:2.5}/>{s.lines.length>1&&<circle cx={x} cy={y} r="2.5" fill="#202a20"/>}
    <circle cx={x} cy={y} r="13" fill="transparent"/><rect x={label.x-2} y={label.y-1} width={label.w+4} height={label.h} rx="3" fill="#fffdf4" fillOpacity=".88"/><text x={label.x} y={label.y+13} fill="#20271f" fontSize="12" fontWeight={s.lines.length>1?'700':'600'}>{s.name}</text>
   </g>})}
  </svg>
  <div className="metro-floating-head"><button type="button" ref={backButton} className="metro-back" onClick={onBack}>{icon('back')} <span>Transport</span></button><h1 id="metro-title">Hyderabad Metro <span>· Network map</span></h1></div>
  <div className="metro-search-wrap"><label className="metro-search"><span className="sr-only">Search Metro stations</span>{icon('search')}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search a station"/>{query&&<button type="button" onClick={()=>setQuery('')} aria-label="Clear station search">×</button>}</label>
   {query.trim()&&<div className="metro-search-results"><div className="metro-list-head"><strong>Stations</strong><span>{filtered.length} shown</span></div><div className="metro-station-list" aria-label="Metro stations">{filtered.length?filtered.map(s=><button type="button" key={s.id} onClick={()=>select(s)} className={selected?.id===s.id?'is-selected':''} aria-pressed={selected?.id===s.id}><span className="metro-list-marker">{s.lines.map(l=><i key={l} style={{background:COLORS[l]}}/>)}</span><span><strong>{s.name}</strong><small>{lineText(s)}</small></span><b aria-hidden="true">↗</b></button>):<p>No stations match this search.</p>}</div></div>}
  </div>
  <aside className="metro-line-panel" aria-label="Metro line selector"><strong>LINES</strong><div className="metro-line-filters" aria-label="Highlight a line">{['All','Red','Blue','Green'].map(x=><button key={x} type="button" onClick={()=>setLine(x)} aria-pressed={line===x} style={{'--line-color':COLORS[x]||'#58624f'}}>{x!=='All'&&<i style={{background:COLORS[x]}}/>}{x==='All'?'All lines':`${x} line`}</button>)}</div><p>Select a line to highlight it</p></aside>
  {selected&& <section className="metro-station-card" ref={details} aria-labelledby="selected-station"><div className="metro-station-overline"><span>STATION DETAILS</span><button type="button" onClick={()=>{setExpandedBus(null);setSelected(null)}}>Close <span aria-hidden="true">×</span></button></div><h3 id="selected-station">{selected.name}</h3>{stationPhotos[selected.name]?<figure className="metro-station-photo"><img src={stationPhotos[selected.name].src} alt={`${selected.name} Metro station`}/><figcaption>Photo: <a href={stationPhotos[selected.name].url} target="_blank" rel="noopener noreferrer">{stationPhotos[selected.name].author}</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a> · resized/cropped</figcaption></figure>:<div className="metro-photo-placeholder">Station photo not available yet</div>}<p>Metro station · static network</p><div className="metro-badges">{selected.lines.map(l=><span key={l} style={{'--line-color':COLORS[l]}}><i/>{l} line</span>)}</div>
      {selected.lines.length>1&&<div className="metro-interchange"><strong>Metro interchange</strong><span>Mapped {selected.lines.join(' and ')} lines. Check station signs for the actual transfer.</span></div>}
      <details className="metro-line-stops"><summary>Stops on these lines</summary>{selected.lines.map(name=>{const l=network.lines.find(item=>item.name===name);return <div key={name}><strong style={{color:COLORS[name]}}>{name} line · {l.stations.length} stops</strong><ol>{l.stations.map(station=><li key={station.id}><button type="button" onClick={()=>select(station)} aria-current={station.id===selected.id?'location':undefined}>{station.name}</button></li>)}</ol></div>})}</details>
      <div className="metro-connection-head"><strong>Nearby bus stops</strong><small>Nearest 6 · within 500 m</small></div>
      {busState==='loading'&&<p role="status" className="metro-small">Loading nearby bus stops…</p>}
      {busState==='error'&&<p role="alert" className="metro-small">Bus stops unavailable. <button type="button" className="metro-text-btn" onClick={()=>setBusRetry(n=>n+1)}>Try again</button></p>}
      {busState==='ready'&&(nearbyBus.length?<ul className="metro-nearby metro-bus-nearby">{nearbyBus.map(s=><li key={s.id}><div className="metro-bus-row"><span>{s.name}</span><small>~{Math.round(s.distance)} m</small></div><button type="button" className="metro-text-btn" aria-expanded={expandedBus===s.id} onClick={()=>{setExpandedBus(expandedBus===s.id?null:s.id);setShowAllRoutes(false)}}>{expandedBus===s.id?'Hide route groups':'Show route groups'}</button>{expandedBus===s.id&&<div className="metro-route-groups">{patternState==='loading'&&<p role="status">Loading route groups…</p>}{patternState==='error'&&<p role="alert">Route groups unavailable. <button type="button" className="metro-text-btn" onClick={()=>setPatternRetry(n=>n+1)}>Try again</button></p>}{patternState==='ready'&&(stopRoutes.length?<><p>Published route groups (not live):</p><div>{(showAllRoutes?stopRoutes:stopRoutes.slice(0,20)).map(r=><span key={r}>{r}</span>)}</div>{stopRoutes.length>20&&<button type="button" className="metro-text-btn" onClick={()=>setShowAllRoutes(!showAllRoutes)}>{showAllRoutes?'Show fewer':`Show all ${stopRoutes.length} route groups`}</button>}</>:<p>No route groups found in this dataset.</p>)}</div>}</li>)}</ul>:<p className="metro-small">No bus stops found within 500 m in this dataset.</p>)}
      <div className="metro-connection-head"><strong>Nearby railway stations</strong><small>Nearest 6 · within 500 m</small></div>
      {nearbyRail.length?<ul className="metro-nearby">{nearbyRail.map((s,i)=><li key={`${s.name}-${i}`}><span>{s.name}</span><small>~{Math.round(s.distance)} m</small></li>)}</ul>:<p className="metro-small">No railway stations found nearby in this dataset.</p>}
      <p className="metro-caution">Nearby does not mean a direct or accessible transfer. Distances are straight-line; verify the stop, walking route and service.</p>
      <button type="button" className="metro-direction" onClick={()=>onDirections(selected.members[0])}>Road directions to station {icon('arrow')}</button>
      <a className="metro-google" href={googleMapsTransitUrl(`${selected.lat},${selected.lng}`)} target="_blank" rel="noopener noreferrer">Transit directions in Google Maps ↗</a><p className="metro-small">Opens Google Maps and sends station coordinates. Service and live details depend on Google.</p>
     </section>}
  <div className="metro-map-legend" aria-label="Metro line legend"><strong>LINES</strong>{network.lines.map(l=><div key={l.name}><i style={{background:COLORS[l.name]}}/><span><b>{l.name} Line</b><small>{l.stations[0].name} → {l.stations[l.stations.length-1].name}</small></span></div>)}<p><i/> Interchange <i/> Station</p></div>
  <div className="metro-zoom" aria-label="Diagram zoom"><button type="button" onClick={zoomIn} aria-label="Zoom in">+</button><button type="button" onClick={zoomOut} aria-label="Zoom out">−</button></div>
  <div className="metro-osm-credit"><a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></div>
  {mapError&&<p className="metro-map-error" role="status">Map background could not load; station diagram remains available.</p>}<details className="metro-info"><summary>ⓘ Schematic · not live</summary><div><strong>Static network · not live</strong><p>This simplified diagram joins stations directly; it isn’t an exact track map. No live arrivals, platforms or service status. Check the operator before travelling. Drag or pinch to explore; use + and − to zoom. The map provider receives your IP address.</p><p>Metro station order and nearby rail data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL), may be incomplete or outdated. Contains data provided by TGSRTC: February 2026 bus stops via <a href="https://mobilitydatabase.org/feeds/gtfs/mdb-3361" target="_blank" rel="noreferrer">Mobility Database</a>. <a href="https://tgsrtc.telangana.gov.in/open-data" target="_blank" rel="noreferrer">Data terms</a>.</p></div></details>
 </section>,document.body)
}
