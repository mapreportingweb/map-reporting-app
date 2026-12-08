import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet'
import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'

const CREDIT='<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
export default function ApproximateMap({legs,stops}){
 const element=useRef(null),mapRef=useRef(null),layerRef=useRef(null)
 const [error,setError]=useState(false)
 useEffect(()=>{
  let map, vector, timer
  try {
   if(!document.createElement('canvas').getContext('webgl2')) {setError(true);return}
   map=L.map(element.current,{scrollWheelZoom:false,zoomControl:true,zoomAnimation:false}).setView([17.420,78.450],11)
   const gl=maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty',attribution:CREDIT,interactive:false}).addTo(map)
   vector=gl.getMaplibreMap()
   timer=setTimeout(()=>{if(!vector.isStyleLoaded())setError(true)},10000)
   vector.once('load',()=>{clearTimeout(timer);setError(false)})
   mapRef.current=map
  } catch(e) {setError(true)}
  return()=>{clearTimeout(timer);if(map){try{map.remove()}catch{/* A partially initialized vector layer may not be removable. */}}mapRef.current=null;layerRef.current=null}
 },[])
 useEffect(()=>{
  const map=mapRef.current;if(!map)return
  if(layerRef.current)layerRef.current.remove()
  if(!legs||!stops){map.setView([17.420,78.450],11,{animate:false});return}
  const layer=L.layerGroup().addTo(map);layerRef.current=layer
  const bounds=[]
  legs.forEach((leg,i)=>{
   const coords=leg.ids.map(id=>{const s=stops.get(id);return [s.lat,s.lng]});bounds.push(...coords)
   const color = i ? '#a44517' : '#2447a8'
   L.polyline(coords,{color,weight:5,opacity:0.95,dashArray:i ? '3 7' : '9 5',interactive:false}).addTo(layer)
   coords.forEach((coord,j)=>{const label=document.createElement('span');label.textContent=stops.get(leg.ids[j]).name;L.circleMarker(coord,{radius:j===0||j===coords.length-1?7:3,color:'#fff',weight:2,fillColor:color,fillOpacity:1}).bindTooltip(label, { className: 'tx-stop-tooltip' }).addTo(layer)})
  })
  if(legs.length===2){const a=stops.get(legs[0].ids.at(-1)), b=stops.get(legs[1].ids[0]);L.polyline([[a.lat,a.lng],[b.lat,b.lng]],{color:'#847457',weight:3,dashArray:'2 8',interactive:false}).addTo(layer)}
  if(bounds.length)map.fitBounds(bounds,{padding:[35,35],maxZoom:15,animate:false})
 },[legs,stops])
 return <><div className="tx-map" ref={element} role="region" aria-label="Approximate stop diagram map. Stop order is listed alongside."/>
 {legs?.length > 0 && (
   <ul className="tx-map-legend" aria-label="Connection diagram legend">
     <li><span aria-hidden="true" />{legs.length === 1 ? "Selected route" : "First ride"}</li>
     {legs.length > 1 && <>
       <li><span aria-hidden="true" />Second ride</li>
       <li><span aria-hidden="true" />Approximate transfer</li>
     </>}
   </ul>
 )}{error&&<p className="tx-map-error" role="status">Map could not load. Stop lists and connections remain available; check your connection and reload.</p>}<p className="tx-map-privacy">Map tiles are requested from OpenFreeMap; the provider receives your IP address.</p></>
}
