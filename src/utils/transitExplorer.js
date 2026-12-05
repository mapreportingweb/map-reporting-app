// Schedule-free connectivity: stop order only. These results are possibilities,
// not evidence that a service is running today or that a transfer is feasible.
export function distanceMeters(a, b) {
  const toRad = d => d * Math.PI / 180
  const dlat = toRad(b.lat - a.lat), dlng = toRad(b.lng - a.lng)
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dlng / 2) ** 2
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function makeTransitNetwork(busStops, rows, metroLines) {
  const stops = new Map()
  for (const s of busStops) if (s.id !== 'jGGoLu7U' && Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
    stops.set(`bus:${s.id}`, {...s, id:`bus:${s.id}`, mode:'Bus'})
  }
  const patterns = rows.map(([route, head, ids]) => ({mode:'Bus', route, head, stops:ids.map(id=>`bus:${id}`)}))
    .filter(p=>p.stops.length>=2 && p.stops.every(id=>stops.has(id)))
  for (const line of metroLines) {
    const ids = line.stations.map((s,i)=>{
      const id=`metro:${line.name}:${i}`
      stops.set(id,{...s,id,mode:'Metro',line:line.name})
      return id
    })
    for (const sequence of [ids, [...ids].reverse()]) {
      patterns.push({mode:'Metro', route:line.name, head:`${stops.get(sequence[0]).name} → ${stops.get(sequence.at(-1)).name}`, stops:sequence})
    }
  }
  const byStop = new Map()
  patterns.forEach((pattern, p)=>pattern.stops.forEach((id,i)=>{
    if (!byStop.has(id)) byStop.set(id, [])
    byStop.get(id).push({p,i})
  }))
  return {stops, patterns, byStop}
}

export function findConnections(network, from, to, limit = 10, transferRadius = 300) {
  if (!network.stops.has(from) || !network.stops.has(to) || from===to) return []
  const {stops,patterns,byStop}=network
  const starts=byStop.get(from)||[], ends=byStop.get(to)||[]
  const results=[], seen=new Set()
  const add=(legs,walk=0)=>{
    const key=legs.map(l=>`${l.pattern.mode}|${l.pattern.route}|${l.pattern.head}|${l.ids.join(',')}`).join(';')
    if(seen.has(key))return
    seen.add(key)
    results.push({legs,walk,stopCount:legs.reduce((n,l)=>n+l.ids.length-1,0)})
  }
  for (const a of starts) for (const b of ends) if(a.p===b.p && a.i<b.i) {
    const pattern=patterns[a.p]
    add([{pattern,ids:pattern.stops.slice(a.i,b.i+1)}])
  }
  // Index stops that can reach the selected destination in the right direction.
  const onward=new Map()
  for (const end of ends) {
    const p=patterns[end.p]
    for(let i=0;i<end.i;i++){
      const id=p.stops[i]
      if(!onward.has(id))onward.set(id,[])
      onward.get(id).push({p:end.p,i,end:end.i})
    }
  }
  // Approximate grid lookup, followed by exact straight-line distance. A transfer
  // is only a possibility; no pedestrian routing or timetable validation.
  const cell=0.005, grid=new Map()
  const cellKey=(lat,lng)=>`${lat},${lng}`
  for(const id of onward.keys()){
    const s=stops.get(id), lat=Math.floor(s.lat/cell), lng=Math.floor(s.lng/cell), k=cellKey(lat,lng)
    if(!grid.has(k))grid.set(k,[])
    grid.get(k).push(id)
  }
  for(const start of starts){
    const p=patterns[start.p]
    for(let i=start.i+1;i<p.stops.length;i++){
      const id=p.stops[i],s=stops.get(id), lat=Math.floor(s.lat/cell),lng=Math.floor(s.lng/cell)
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const nextId of grid.get(cellKey(lat+dx,lng+dy))||[]){
        const walk=distanceMeters(s,stops.get(nextId));if(walk>transferRadius)continue
        for(const next of onward.get(nextId)){
          if(next.p===start.p)continue
          const second=patterns[next.p]
          // Results that loop back to the initial stop or terminate at a previous
          // stop have little value and are especially misleading without times.
          if(nextId===from || id===to)continue
          add([{pattern:p,ids:p.stops.slice(start.i,i+1)},{pattern:second,ids:second.stops.slice(next.i,next.end+1)}],walk)
        }
      }
    }
  }
  results.sort((a,b)=>a.legs.length-b.legs.length || a.stopCount-b.stopCount || a.walk-b.walk)
  return results.slice(0,limit)
}
