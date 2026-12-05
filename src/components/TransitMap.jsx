import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import busStopsUrl from '../data/transit/bus-stops.json?url'
import metroLines from '../data/transit/metro-lines.json'
import trainNetwork from '../data/transit/train-network.json'
import { getRoute, formatDuration, formatKm } from '../services/routeService.js'
import { searchPlaces } from '../services/placeSearch.js'
import { filterBusStops } from '../utils/transitData.js'
import { googleMapsTransitUrl } from '../utils/googleMapsTransit.js'
import moosapet from '../assets/transit/moosapet.jpg'
import hitec from '../assets/transit/hitec.jpg'
import parade from '../assets/transit/parade.jpg'
import mgbs from '../assets/transit/mgbs.jpg'
import secunderabad from '../assets/transit/secunderabad.jpg'

const COLORS={Red:'#eb6863',Blue:'#62a8df',Green:'#a9ca67'}
const photos={
  'metro:Moosapet':{src:moosapet,author:'Batthini Vinay Kumar Goud',url:'https://commons.wikimedia.org/wiki/File:Moosapaet_Metro.jpg',license:'4.0'},
  'metro:HITEC City':{src:hitec,author:'Rajanarmadesn',url:'https://commons.wikimedia.org/wiki/File:Hiteccitymetro.jpg',license:'4.0'},
  'metro:Parade Grounds (Blue Line)':{src:parade,author:'Rajanarmadesn',url:'https://commons.wikimedia.org/wiki/File:Parade_ground_metro.png',license:'4.0'},
  'metro:Parade Grounds (Green Line)':{src:parade,author:'Rajanarmadesn',url:'https://commons.wikimedia.org/wiki/File:Parade_ground_metro.png',license:'4.0'},
  'bus:hQYYZWl5':{src:mgbs,author:'Cephas 405',url:'https://commons.wikimedia.org/wiki/File:Mgbs_hyderabad.jpg',license:'3.0'},
  'train:Secunderabad Junction':{src:secunderabad,author:'Ravi Cool guy',url:'https://commons.wikimedia.org/wiki/File:Secunderabad_Railway_Station_during_night_time.jpg',license:'4.0'},
}
const photoFor=(mode,s)=>s && photos[`${mode}:${mode==='bus'?s.id:s.name}`]
const icon=(color)=>L.divIcon({className:'transit-station-pin',html:`<span style="--station-color:${color}"></span>`,iconSize:[20,20],iconAnchor:[10,10]})
const busIcon=L.divIcon({className:'transit-bus-pin',html:'<span aria-hidden="true">▣</span>',iconSize:[22,22],iconAnchor:[11,11]})
const userIcon=L.divIcon({className:'transit-user-pin',html:'<span></span>',iconSize:[22,22],iconAnchor:[11,11]})
const safeTooltip=name=>{const el=document.createElement('span');el.textContent=name;return el}
const titleFor={bus:'Bus stops',metro:'Metro network',train:'Local trains'}
const kindFor={bus:'Bus stop',metro:'Metro station',train:'Railway station'}

export default function TransitMap({mode,onBack,initialStation=null}){
 const container=useRef(null),mapRef=useRef(null),layersRef=useRef(null),journeyRef=useRef(null),generation=useRef(0),originRef=useRef(null)
 const [selected,setSelected]=useState(initialStation),[query,setQuery]=useState(''),[line,setLine]=useState('All'),[travel,setTravel]=useState('walking'),[status,setStatus]=useState(initialStation?'Choose your starting point to see directions.':''),[route,setRoute]=useState(null),[showSteps,setShowSteps]=useState(false)
 const [originLabel,setOriginLabel]=useState('Choose a starting point'),[manualOpen,setManualOpen]=useState(false),[originQuery,setOriginQuery]=useState(''),[originMatches,setOriginMatches]=useState([]),[originError,setOriginError]=useState('')
 const isBus=mode==='bus', isMetro=mode==='metro'
 const [busStops,setBusStops]=useState([]),[busLoadState,setBusLoadState]=useState('loading'),[busRetry,setBusRetry]=useState(0)
 // Load the large bus dataset only when the bus map is opened. One suspect
 // source coordinate is excluded until it can be verified with the operator.
 useEffect(()=>{
  if(!isBus)return
  let active=true;const controller=new AbortController();setBusLoadState('loading')
  fetch(busStopsUrl,{signal:controller.signal}).then(response=>{
   if(!response.ok)throw new Error('Bus stops request failed')
   return response.json()
  }).then(stops=>{
   const displayStops=filterBusStops(stops)
   if(active){setBusStops(displayStops);setBusLoadState('ready')}
  }).catch(()=>{if(active)setBusLoadState('error')})
  return()=>{active=false;controller.abort()}
 },[isBus,busRetry])
 const stations=useMemo(()=>isBus?busStops:isMetro?metroLines.filter(l=>line==='All'||l.name===line).flatMap(l=>l.stations.map(s=>({...s,kind:`${l.name} Line`}))):trainNetwork.stations,[mode,line,busStops])
 const results=useMemo(()=>query.trim().length<2?[]:stations.filter(s=>s.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0,8),[stations,query])
 useEffect(()=>{let active=true;setOriginMatches([]);setOriginError('');if(!manualOpen||originQuery.trim().length<3)return()=>{active=false};const timer=setTimeout(async()=>{try{const matches=await searchPlaces(originQuery);if(active)setOriginMatches(matches)}catch(error){if(active)setOriginError(error.message||'Search failed. Try again.')}},350);return()=>{active=false;clearTimeout(timer)}},[manualOpen,originQuery])
 const selectedRef=useRef(null); selectedRef.current=selected
 const travelRef=useRef(travel); travelRef.current=travel
 useEffect(()=>{
  const map=L.map(container.current,{zoomControl:false,maxZoom:19,zoomSnap:.25,scrollWheelZoom:true})
  let active=true
  if(mode==='metro') {
   import('@maplibre/maplibre-gl-leaflet').then(({maplibreGL})=>{
    if(active) maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty',attribution:'<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',interactive:false}).addTo(map)
   }).catch(()=>{if(active)setStatus('Map background could not be loaded. Directions may still be available.')})
  } else L.tileLayer('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',{maxZoom:19,maxNativeZoom:13,attribution:'<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017) · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'}).addTo(map)
  map.attributionControl.setPosition('bottomright');L.control.zoom({position:'bottomright'}).addTo(map)
  map.fitBounds(mode==='train'?[[17.26,78.34],[17.64,78.65]]:[[17.35,78.365],[17.50,78.57]],{padding:[12,12],animate:false})
  mapRef.current=map;const timer=setTimeout(()=>map.invalidateSize(),250)
  return()=>{active=false;generation.current++;clearTimeout(timer);map.remove();mapRef.current=null}
 },[])
 async function findRoute(stop,chosen,origin,request){
  setStatus('Finding your route…');setRoute(null);setShowSteps(false)
  if(journeyRef.current){journeyRef.current.remove();journeyRef.current=null}
  try{
   // This road-routing service receives your coordinates and the selected destination.
   const found=await getRoute({origin,destination:{lat:stop.lat,lng:stop.lng},mode:chosen})
   if(generation.current!==request||!mapRef.current)return
   setRoute(found);setStatus('')
   if(journeyRef.current)journeyRef.current.remove()
   let layer=L.layerGroup().addTo(mapRef.current);journeyRef.current=layer
   L.polyline(found.geometry,{color:'#fff',weight:11,opacity:.85,interactive:false}).addTo(layer)
   L.polyline(found.geometry,{color:'#168f65',weight:6,interactive:false}).addTo(layer)
   L.marker([origin.lat,origin.lng],{icon:userIcon,title:'Your location'}).addTo(layer)
   L.marker([stop.lat,stop.lng],{icon:icon('#168f65'),title:stop.name}).addTo(layer)
   requestAnimationFrame(()=>{if(generation.current!==request||!mapRef.current)return;const sheet=container.current.parentElement.querySelector('.directions-sheet');const mobile=window.innerWidth<=700;const rect=sheet?.getBoundingClientRect();const bottom=mobile?(rect?.height||0)+20:45;const right=mobile?25:(rect?.width||0)+45;mapRef.current.fitBounds(L.latLngBounds(found.geometry),{paddingTopLeft:[25,85],paddingBottomRight:[right,bottom],maxZoom:15,animate:false})})
  }catch(e){if(generation.current===request)setStatus(e.message||'Could not find a route. Check your connection and try again.')}
 }
 function locate(stop,chosen){
  const request=++generation.current;originRef.current=null;setRoute(null);setShowSteps(false)
  if(journeyRef.current){journeyRef.current.remove();journeyRef.current=null}
  if(!navigator.geolocation){setStatus('Location is not available in this browser.');return}
  setStatus('Allow location access to see your route. Your location and destination will be sent to the routing service.')
  navigator.geolocation.getCurrentPosition(pos=>{if(generation.current!==request)return;const origin={lat:pos.coords.latitude,lng:pos.coords.longitude};originRef.current=origin;setOriginLabel('Current location');setManualOpen(false);findRoute(stop,chosen,origin,request)},err=>{if(generation.current!==request)return;setStatus(err.code===1?'Location permission was denied. Allow location access in your browser settings, then try again.':err.code===3?'Location request timed out. Please try again.':'Your location could not be found. Please try again.')},{enableHighAccuracy:true,timeout:15000,maximumAge:30000})
 }
 function chooseStop(stop){generation.current++;originRef.current=null;setOriginLabel('Choose a starting point');setManualOpen(false);setOriginQuery('');if(journeyRef.current){journeyRef.current.remove();journeyRef.current=null}setSelected(stop);setQuery('');setTravel('walking');setRoute(null);setShowSteps(false);setOriginLabel('Choose a starting point');setManualOpen(false);setOriginQuery('');setStatus('Choose your starting point to see directions.')}
 function changeTravel(value){setTravel(value);setShowSteps(false);if(originRef.current){let request=++generation.current;findRoute(selected,value,originRef.current,request)}else setStatus('Choose your starting point to see directions.')}
 function selectOrigin(place){const origin={lat:place.lat,lng:place.lng};originRef.current=origin;setOriginLabel(place.name);setManualOpen(false);setOriginQuery('');const request=++generation.current;findRoute(selected,travel,origin,request)}
 function closeDirections(){generation.current++;setSelected(null);setRoute(null);setStatus('');setShowSteps(false);originRef.current=null;setOriginLabel('Choose a starting point');setManualOpen(false);setOriginQuery('');if(journeyRef.current){journeyRef.current.remove();journeyRef.current=null}}
 useEffect(()=>{
  const map=mapRef.current;if(!map)return
  if(layersRef.current)layersRef.current.remove()
  const layer=L.layerGroup().addTo(map);layersRef.current=layer; if(selectedRef.current) map.removeLayer(layer)
  if(isBus){
   const cluster=L.markerClusterGroup({maxClusterRadius:45,showCoverageOnHover:false,chunkedLoading:true,iconCreateFunction:c=>L.divIcon({className:'transit-cluster',html:`<span>${c.getChildCount()}</span>`,iconSize:[36,36]})})
   busStops.forEach(s=>{const marker=L.marker([s.lat,s.lng],{icon:busIcon,keyboard:true,title:s.name});marker.bindTooltip(safeTooltip(s.name));marker.on('click',()=>chooseStop(s));cluster.addLayer(marker)});layer.addLayer(cluster)
  } else if(isMetro){
   metroLines.filter(l=>line==='All'||l.name===line).forEach(l=>{l.segments.forEach(coords=>{L.polyline(coords,{color:'#f8f5dc',weight:10,opacity:.6,interactive:false}).addTo(layer);L.polyline(coords,{color:COLORS[l.name],weight:6,opacity:.98,interactive:false}).addTo(layer)});l.stations.forEach(s=>{const item={...s,kind:`${l.name} Line`};const marker=L.marker([s.lat,s.lng],{icon:icon(COLORS[l.name]),keyboard:true,title:s.name});marker.bindTooltip(safeTooltip(s.name));marker.on('click',()=>chooseStop(item));marker.addTo(layer)})})
  }else{
   trainNetwork.segments.forEach(coords=>{L.polyline(coords,{color:'#f8f5dc',weight:9,opacity:.6,interactive:false}).addTo(layer);L.polyline(coords,{color:'#a9ca67',weight:6,opacity:1,interactive:false}).addTo(layer)})
   trainNetwork.stations.forEach(s=>{const marker=L.marker([s.lat,s.lng],{icon:icon('#a9ca67'),keyboard:true,title:s.name});marker.bindTooltip(safeTooltip(s.name));marker.on('click',()=>chooseStop(s));marker.addTo(layer)})
  }
  const featured=isBus?[busStops.find(s=>s.id==='hQYYZWl5')]:isMetro?['Moosapet','HITEC City','Parade Grounds (Blue Line)'].map(n=>stations.find(s=>s.name===n)):[trainNetwork.stations.find(s=>s.name==='Secunderabad Junction')]
  featured.filter(Boolean).forEach((s,i)=>{const photo=photoFor(mode,s);if(!photo)return;const name=s.name.replace(' (Blue Line)','');const callout=L.divIcon({className:`transit-photo-pin transit-photo-pin--${i}`,html:`<span class="transit-photo-pin__card"><img src="${photo.src}" alt=""><b>${name}</b></span><span class="transit-photo-pin__stem"></span>`,iconSize:[118,74],iconAnchor:[59,74]});L.marker([s.lat,s.lng],{icon:callout,keyboard:true,title:`${name} station photo`}).on('click',()=>chooseStop(s)).addTo(layer)})
  return()=>{layer.remove();if(layersRef.current===layer)layersRef.current=null}
 },[mode,line,busStops])
 useEffect(()=>{const map=mapRef.current,layer=layersRef.current;if(!map||!layer)return;if(selected){if(map.hasLayer(layer))map.removeLayer(layer)}else if(!map.hasLayer(layer))layer.addTo(map)},[selected])
 const photo=photoFor(mode,selected)
 return <section className="transit-map-page" aria-label={`Hyderabad ${titleFor[mode]} map`}>
  <div className={`transit-map-shell ${selected?'has-directions':''}`}>
   <div className="transit-map-canvas" ref={container}/><div className="transit-map-vignette" aria-hidden="true"/>
   <div className="transit-map-top"><button type="button" onClick={onBack} className="transit-back" aria-label="Back to transport">←</button><div className="transit-map-heading"><span>EXPLORE HYDERABAD</span><strong>{titleFor[mode]}</strong></div><span className="transit-map-tag">{isMetro?'STREET MAP':'SATELLITE'}</span></div>
   {!selected && <><div className="transit-map-search"><label><span aria-hidden="true">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={`Search a ${isBus?'bus stop':'station'}`} aria-label={`Search a ${isBus?'bus stop':'station'}`}/>{query&&<button type="button" onClick={()=>setQuery('')} aria-label="Clear search">✕</button>}</label>{isBus&&busLoadState==='loading'&&<p className="transit-bus-status" role="status">Loading bus stops…</p>}{isBus&&busLoadState==='error'&&<p className="transit-bus-status" role="alert">Bus stops could not be loaded. <button type="button" onClick={()=>setBusRetry(n=>n+1)}>Try again</button></p>}{query.trim().length>=2&&(!isBus||busLoadState==='ready')&&<div className="transit-search-results">{results.length?results.map(s=><button key={`${s.id}-${s.kind||''}`} type="button" onClick={()=>chooseStop(s)}><span>{s.name}</span><small>{s.kind||kindFor[mode]}<br/>{s.lat.toFixed(4)}, {s.lng.toFixed(4)}</small></button>):<p>No matching stops found in this dataset.</p>}</div>}</div>
   {isMetro&&<div className="transit-line-filters" aria-label="Metro line filter">{['All','Red','Blue','Green'].map(x=><button key={x} type="button" onClick={()=>setLine(x)} aria-pressed={line===x} className={line===x?'is-selected':''}>{x!=='All'&&<i style={{background:COLORS[x]}}/>}{x==='All'?'All lines':`${x} line`}</button>)}</div>}
   <div className="transit-map-legend"><strong>{isBus?'Bus stops':isMetro?'Metro lines':'MMTS corridors'}</strong>{isMetro?['Red','Blue','Green'].map(x=><span key={x}><i style={{background:COLORS[x]}}/>{x}</span>):<span><i style={{background:isBus?'#cf5350':'#a9ca67'}}/>{isBus?'Bus stop':'Mapped rail'}</span>}<small>{isBus?(busLoadState==='ready'?`${busStops.length.toLocaleString()} stops in dataset · zoom to expand`:busLoadState==='error'?'Stops unavailable':'Loading stops…'):'Tap a station to see directions'}</small></div></>}
   {selected&&<section className="directions-sheet" aria-label="Directions"><div className="directions-handle"/><header><h2>Directions to station</h2><button onClick={closeDirections} aria-label="Close directions">×</button></header><div className="directions-modes" aria-label="Travel mode">{[['driving','🚗','Driving'],['walking','🚶','Walking'],['cycling','🚲','Cycling']].map(([id,emoji,label])=><button type="button" key={id} className={travel===id?'active':''} onClick={()=>changeTravel(id)} aria-label={label} aria-pressed={travel===id} title={label}>{emoji}</button>)}</div><div className="directions-points"><div><b>●</b><span>{originLabel}</span></div><div><b>◉</b><span>{selected.name.replace(' (Blue Line)','').replace(' (Green Line)','')}</span></div></div><div className="directions-transit"><a href={googleMapsTransitUrl(`${selected.lat},${selected.lng}`,originRef.current?`${originRef.current.lat},${originRef.current.lng}`:'')} target="_blank" rel="noopener noreferrer">🚆 Plan by transit in Google Maps ↗</a><p>Opens a new tab and sends this stop’s coordinates{originRef.current?' and your chosen starting point':''} to Google. {originRef.current?'':'Google may ask for a starting point or use your location. '}Routes and arrivals depend on Google’s coverage.</p></div><div className="directions-origin"><p>Starting point and station are sent to the routing service. If you search, your search text is sent to the place-search provider.</p><div><button type="button" onClick={()=>locate(selected,travel)}>Use my location</button><button type="button" onClick={()=>setManualOpen(!manualOpen)}>{manualOpen?'Close search':'Choose a starting place'}</button></div>{manualOpen && <div><label>Search starting place<input value={originQuery} onChange={e=>setOriginQuery(e.target.value)} placeholder="Type a place name" /></label>{originError && <p role="alert">{originError}</p>}{originQuery.trim().length>=3 && originMatches.map(place=><button className="origin-result" type="button" key={place.id} onClick={()=>selectOrigin(place)}>{place.name}<small>{place.address}</small></button>)}</div>}</div><div className="directions-chips"><span>Now</span><span>{travel==='walking'?'Walking':travel==='driving'?'Driving':'Cycling'}</span></div><div className="directions-result">{route?<><div><strong>{formatDuration(route.durationMin)}</strong><p>{formatKm(route.distanceKm)} · Estimated {travel} route</p><small>No live traffic, transit departures or platform data.</small></div><button onClick={()=>setShowSteps(!showSteps)}>{showSteps?'Hide':'Steps'}</button></>:<div><strong>{status.startsWith('Finding')?'Finding route':'Your route'}</strong><p role="status">{status}</p>{originRef.current && !status.startsWith('Finding') && <button className="directions-retry" onClick={()=>findRoute(selected,travel,originRef.current,++generation.current)}>Try again</button>}</div>}</div>{showSteps&&route&&<ol className="directions-steps">{route.steps.map((s,i)=><li key={i}>{s.instruction}</li>)}</ol>}<p className="directions-disclaimer">Walking, driving or cycling to the station only. Transit directions open separately in Google Maps; live arrivals are not provided by this site. Verify stop locations before travelling.</p>{photo&&<p className="directions-photo-credit">Photo: <a href={photo.url} target="_blank" rel="noreferrer">{photo.author} / Wikimedia Commons</a> · <a href={`https://creativecommons.org/licenses/by-sa/${photo.license}/`} target="_blank" rel="noreferrer">CC BY-SA {photo.license}</a> · resized/cropped</p>}</section>}
  </div>
  <p className="transit-map-source">{isBus?<>Contains data provided by TGSRTC · February 2026 dataset via <a href="https://mobilitydatabase.org/feeds/gtfs/mdb-3361">Mobility Database</a>. Bus route shapes are not connected. One stop with a suspect coordinate is temporarily omitted pending verification. <a href="https://tgsrtc.telangana.gov.in/open-data">Data terms</a>.</>:<>Mapped {isMetro?'Metro':'MMTS rail'} network © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL); coverage may be incomplete.</>} {isMetro?'Metro directions use OpenFreeMap street maps; the provider receives your IP address.':'Imagery is the 2016–17 Sentinel-2 mosaic and is low-resolution, not live.'} Stops may be missing or outdated. Verify with the operator.</p>
 </section>
}
