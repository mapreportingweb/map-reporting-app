import { distanceMeters } from './transitExplorer.js'

// Only merge similarly named stops in the same area. Never merge by distance
// alone: nearby stations are not necessarily accessible interchanges.
export function buildMetroNetwork(lines) {
 const stations=[], byMember=new Map()
 for(const line of lines) line.stations.forEach((s,index)=>{
  const name=s.name.replace(/\s*\((?:Red|Blue|Green) Line\)\s*$/i,'').trim()
  let item=stations.find(x=>x.name.toLowerCase()===name.toLowerCase()&&distanceMeters(x,s)<=250)
  if(!item){item={id:`metro-${stations.length}`,name,lat:s.lat,lng:s.lng,lines:[],members:[]};stations.push(item)}
  if(!item.lines.includes(line.name))item.lines.push(line.name)
  item.members.push({...s,line:line.name,index})
  byMember.set(`${line.name}:${index}`,item)
 })
 return {stations,lines:lines.map(line=>({name:line.name,stations:line.stations.map((_,i)=>byMember.get(`${line.name}:${i}`))}))}
}
export function nearbyStations(origin,stops,radius=500,limit=6){
 return stops.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lng))
  .map(s=>({...s,distance:distanceMeters(origin,s)})).filter(s=>s.distance<=radius)
  .sort((a,b)=>a.distance-b.distance).slice(0,limit)
}
// Published route_id groups, not a live list or a promise of service today.
export function busRouteGroups(patterns, stopId) {
 return [...new Set(patterns.filter(p=>Array.isArray(p[2])&&p[2].includes(stopId)).map(p=>p[0]))]
  .sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))
}
