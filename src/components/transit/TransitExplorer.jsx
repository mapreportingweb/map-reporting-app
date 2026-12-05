import { useEffect, useMemo, useState } from 'react'
import busStopsUrl from '../../data/transit/bus-stops.json?url'
import patternsUrl from '../../data/transit/bus-patterns.json?url'
import metroLines from '../../data/transit/metro-lines.json'
import { makeTransitNetwork, findConnections } from '../../utils/transitExplorer.js'
import ApproximateMap from './TransitExplorerMap.jsx'

function StopInput({ label, value, onChange, allStops }) {
  const [text, setText] = useState('')
  const matches = useMemo(() => {
    const q=text.trim().toLowerCase()
    if (value || q.length<2) return []
    const rank=s=>s.name.toLowerCase()===q?0:s.name.toLowerCase().startsWith(q)?1:2
    return allStops.filter(s=>s.name.toLowerCase().includes(q)).sort((a,b)=>rank(a)-rank(b) || (a.mode==='Metro'?-1:0)-(b.mode==='Metro'?-1:0) || a.name.localeCompare(b.name)).slice(0,15)
  }, [text,value,allStops])
  return <div className="tx-stop-input">
    <label>{label}<input value={text} placeholder="Search a stop or station" autoComplete="off" onChange={e=>{setText(e.target.value);onChange(null)}} /></label>
    {value && <small>Selected: {value.name} · {value.mode}{value.line?` · ${value.line} line`:''} ({value.lat.toFixed(4)}, {value.lng.toFixed(4)})</small>}
    {!value && text.trim().length>=2 && <div className="tx-suggestions" aria-label={`${label} search results`}>
      {matches.length?matches.map(s=><button key={s.id} type="button" onClick={()=>{onChange(s);setText(s.name)}}><strong>{s.name}</strong><small>{s.mode}{s.line?` · ${s.line} line`:''} · {s.lat.toFixed(4)}, {s.lng.toFixed(4)}</small></button>):<p>No matching stops in this dataset.</p>}
    </div>}
  </div>
}
const displayPattern = p => p.mode==='Bus' ? `Bus route group ${p.route}` : `${p.route} Metro line`

export default function TransitExplorer() {
  const [state,setState]=useState('loading'), [network,setNetwork]=useState(null), [retry,setRetry]=useState(0)
  const [tab,setTab]=useState('journey'),[origin,setOrigin]=useState(null),[destination,setDestination]=useState(null),[results,setResults]=useState(null),[chosen,setChosen]=useState(null),[routeQuery,setRouteQuery]=useState('')
  useEffect(()=>{
    const controller=new AbortController();let active=true;setState('loading')
    Promise.all([busStopsUrl,patternsUrl].map(url=>fetch(url,{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error('Transit data unavailable');return r.json()})))
      .then(([stops,patterns])=>{if(active){setNetwork(makeTransitNetwork(stops,patterns,metroLines));setState('ready')}})
      .catch(()=>{if(active)setState('error')})
    return ()=>{active=false;controller.abort()}
  },[retry])
  const allStops=useMemo(()=>network?[...network.stops.values()].filter(s=>network.byStop.has(s.id)):[],[network])
  const routeMatches=useMemo(()=>{
    const q=routeQuery.trim().toLowerCase()
    return !network||q.length<2?[]:network.patterns.filter(p=>p.mode==='Bus' && (p.route.toLowerCase().includes(q)||p.head.toLowerCase().includes(q))).sort((a,b)=>(a.route.toLowerCase()===q?0:a.route.toLowerCase().startsWith(q)?1:2)-(b.route.toLowerCase()===q?0:b.route.toLowerCase().startsWith(q)?1:2)).slice(0,25)
  },[network,routeQuery])
  function changeTab(next){setTab(next);setChosen(null);setResults(null)}
  function searchJourneys(e){
    e.preventDefault();setChosen(null)
    if(!origin || !destination){setResults('select');return}
    if(origin.id===destination.id){setResults('same');return}
    const found=findConnections(network,origin.id,destination.id)
    setResults(found);if(found.length)setChosen(found[0])
  }
  function selectRoute(p){setChosen({legs:[{pattern:p,ids:p.stops}],walk:0});}
  return <section className="transit-explorer" aria-labelledby="tx-title">
    <div className="tx-heading"><div><p className="transport-eyebrow">EXPLORE IN THIS WEBSITE</p><h2 id="tx-title">Bus & Metro connections</h2></div><span>Static data · not live</span></div>
    <p>Find possible stop-to-stop connections or explore published bus stop sequences. No schedules, live arrivals, fares or MMTS journeys are available here. Confirm service and stops before travelling.</p>
    {state==='loading' && <p role="status">Loading transit data…</p>}
    {state==='error' && <p role="alert">Transit data could not be loaded. <button type="button" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
    {state==='ready' && <>
      <div className="tx-tabs" aria-label="Transit tools"><button type="button" aria-pressed={tab==='journey'} onClick={()=>changeTab('journey')}>Find a connection</button><button type="button" aria-pressed={tab==='routes'} onClick={()=>changeTab('routes')}>Browse bus routes</button></div>
      {tab==='journey' ? <>
        <form className="tx-form" onSubmit={searchJourneys}>
          <StopInput label="Starting stop or station" value={origin} allStops={allStops} onChange={s=>{setOrigin(s);setResults(null);setChosen(null)}}/>
          <StopInput label="Destination stop or station" value={destination} allStops={allStops} onChange={s=>{setDestination(s);setResults(null);setChosen(null)}}/>
          <button className="tx-primary" type="submit">Find connections</button>
        </form>
        <p className="tx-note">Choose a listed stop for each end. Results use stop order only, with at most one transfer within 300 m straight-line distance; they do not consider service days, waiting, walking routes or accessibility.</p>
        {results==='select' && <p role="alert">Select both stops from the search results.</p>}
        {results==='same' && <p role="alert">Choose two different stops.</p>}
        {Array.isArray(results) && <div className="tx-results" aria-live="polite"><h3>Possible connections</h3>{!results.length?<p>No connection found in the available data. Try other stops; this does not mean no service exists.</p>:<><p>Up to 10 examples, ordered by number of rides then stops—not by travel time.</p>{results.map((result,i)=><button type="button" className="tx-result" key={i} aria-pressed={chosen===result} onClick={()=>setChosen(result)}><strong>{result.legs.map(l=>displayPattern(l.pattern)).join(' → ')}</strong><span>{result.legs.length===1?'Direct ride':'1 possible transfer'} · {result.stopCount} stop segments{result.legs.length>1?` · ~${Math.round(result.walk)} m straight-line transfer`:''}</span></button>)}</>}</div>}
      </> : <>
        <label className="tx-route-search">Search bus route group or trip variant<input value={routeQuery} onChange={e=>{setRouteQuery(e.target.value);setChosen(null)}} placeholder="e.g. 219" /></label>
        <p className="tx-note">Route groups may contain several differently named service variants. Results show at most 25 matching published stop sequences; search by variant name to narrow them.</p>
        {routeQuery.trim().length>=2 && <div className="tx-results" aria-label="Matching bus route patterns">{routeMatches.length?routeMatches.map((p,i)=><button type="button" className="tx-result" key={i} onClick={()=>selectRoute(p)}><strong>{displayPattern(p)}</strong><span>{p.head||'Unnamed trip variant'} · {p.stops.length} stops</span></button>):<p>No matching route patterns in this dataset.</p>}</div>}
      </>}
      {chosen && <section className="tx-detail" aria-label="Selected connection details">
        <h3>Selected {tab==='routes'?'bus stop sequence':'connection'}</h3>
        <p className="tx-note"><strong>Diagram only:</strong> Lines join stops directly; they are not verified road or rail paths. Stop locations and transfers may be inaccurate.</p>
        <ApproximateMap legs={chosen.legs} stops={network.stops}/>
        {chosen.legs.map((leg,i)=><div className="tx-leg" key={i}><h4>{i+1}. {displayPattern(leg.pattern)}</h4>{leg.pattern.mode==='Bus'&&<p>Published trip variant: {leg.pattern.head||'not named'}</p>}<p>Board: <strong>{network.stops.get(leg.ids[0]).name}</strong> → Alight: <strong>{network.stops.get(leg.ids.at(-1)).name}</strong></p>{i>0&&<p>Possible transfer: ~{Math.round(chosen.walk)} m straight-line between stops; verify a safe walking route.</p>}<details><summary>Show {leg.ids.length} stops in order</summary><ol>{leg.ids.map((id,j)=><li key={`${id}-${j}`}>{network.stops.get(id).name}</li>)}</ol></details></div>)}
      </section>}
    </>}
    <p className="tx-source">Contains data provided by TGSRTC: February 2026 GTFS via <a href="https://mobilitydatabase.org/feeds/gtfs/mdb-3361" target="_blank" rel="noreferrer">Mobility Database</a>; bus times deliberately omitted due to data-quality concerns. Metro station sequence derived from the site’s OpenStreetMap-based network © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL). Data may be incomplete or outdated. <a href="https://tgsrtc.telangana.gov.in/open-data" target="_blank" rel="noreferrer">TGSRTC terms</a>.</p>
  </section>
}
