import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export default function ApproximateMap({legs,stops}){
 const element=useRef(null)
 useEffect(()=>{
  const map=L.map(element.current,{scrollWheelZoom:false})
  L.tileLayer('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',{maxZoom:19,maxNativeZoom:13,attribution:'<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (modified Copernicus Sentinel data 2016 &amp; 2017) · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'}).addTo(map)
  const bounds=[]
  legs.forEach((leg,i)=>{
   const coords=leg.ids.map(id=>{const s=stops.get(id);return [s.lat,s.lng]});bounds.push(...coords)
   L.polyline(coords,{color:i?'#edbd39':'#50d095',weight:5,opacity:0.95,dashArray:'7 7'}).addTo(map)
   coords.forEach((coord,j)=>{const label=document.createElement('span');label.textContent=stops.get(leg.ids[j]).name;L.circleMarker(coord,{radius:j===0||j===coords.length-1?6:3,color:'#fff',weight:2,fillColor:i?'#c47800':'#087a50',fillOpacity:1}).bindTooltip(label).addTo(map)})
  })
  if(legs.length===2){const a=stops.get(legs[0].ids.at(-1)), b=stops.get(legs[1].ids[0]);L.polyline([[a.lat,a.lng],[b.lat,b.lng]],{color:'#fff',weight:3,dashArray:'2 8'}).addTo(map)}
  if(bounds.length)map.fitBounds(bounds,{padding:[25,25],maxZoom:15,animate:false})
  return()=>map.remove()
 },[legs,stops])
 return <><div className="tx-map" ref={element} role="region" aria-label="Approximate straight lines connecting stops. Stop order is listed below."/><p className="tx-note">Map tiles are requested from EOX; the map provider receives your IP address. Satellite imagery is historical, not live.</p></>
}
