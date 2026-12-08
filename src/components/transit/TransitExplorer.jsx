import { Component, lazy, Suspense, useEffect, useMemo, useState } from 'react'
import busStopsUrl from '../../data/transit/bus-stops.json?url'
import patternsUrl from '../../data/transit/bus-patterns.json?url'
import metroLines from '../../data/transit/metro-lines.json'
import { makeTransitNetwork, findConnections } from '../../utils/transitExplorer.js'

const ApproximateMap = lazy(() => import('./TransitExplorerMap.jsx'))
class MapBoundary extends Component {
  constructor(props){super(props);this.state={failed:false}}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<div className="tx-map-loading" role="status">The map could not load. Connections and stop lists still work; reload the page to try again.</div>:this.props.children}
}
const Icon = ({type}) => <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{type==='search'?<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></>:type==='bus'?<><rect x="5" y="3" width="14" height="16" rx="3"/><path d="M5 12h14M8 19v2M16 19v2M8 16h.01M16 16h.01"/></>:<><path d="M4 12h16M14 6l6 6-6 6"/></>}</svg>

function StopInput({ label, value, onChange, allStops, onFocus, state }) {
  const [text, setText] = useState(value?.name || '')
  const matches = useMemo(() => {
    const q=text.trim().toLowerCase()
    if (value || q.length<2) return []
    const rank=s=>s.name.toLowerCase()===q?0:s.name.toLowerCase().startsWith(q)?1:2
    return allStops.filter(s=>s.name.toLowerCase().includes(q)).sort((a,b)=>rank(a)-rank(b) || (a.mode==='Metro'?-1:0)-(b.mode==='Metro'?-1:0) || a.name.localeCompare(b.name)).slice(0,15)
  }, [text,value,allStops])
  return <div className="tx-stop-input">
    <label>{label}<span className="tx-input-wrap"><Icon type="search"/><input value={text} placeholder="Search a stop or station" autoComplete="off" onFocus={onFocus} onChange={e=>{setText(e.target.value);onChange(null)}} /></span></label>
    {value && <small>Selected: {value.name} · {value.mode}{value.line?` · ${value.line} line`:''} ({value.lat.toFixed(4)}, {value.lng.toFixed(4)})</small>}
    {!value && text.trim().length>=2 && state==='ready' && <div className="tx-suggestions" aria-label={`${label} search results`}>
      {matches.length?matches.map(s=><button key={s.id} type="button" onClick={()=>{onChange(s);setText(s.name)}}><strong>{s.name}</strong><small>{s.mode}{s.line?` · ${s.line} line`:''} · {s.lat.toFixed(4)}, {s.lng.toFixed(4)}</small></button>):<p>No matching stops in this dataset.</p>}
    </div>}
  </div>
}
const displayPattern = p => p.mode==='Bus' ? `Bus route group ${p.route}` : `${p.route} Metro line`

export default function TransitExplorer() {
  const [state,setState]=useState('idle'), [network,setNetwork]=useState(null), [enabled,setEnabled]=useState(false),[retry,setRetry]=useState(0)
  const [tab,setTab]=useState('journey'),[origin,setOrigin]=useState(null),[destination,setDestination]=useState(null),[results,setResults]=useState(null),[chosen,setChosen]=useState(null),[routeQuery,setRouteQuery]=useState('')
  useEffect(()=>{
    if(!enabled)return
    const controller=new AbortController();let active=true;setState('loading')
    Promise.all([busStopsUrl,patternsUrl].map(url=>fetch(url,{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error('Transit data unavailable');return r.json()})))
      .then(([stops,patterns])=>{if(active){setNetwork(makeTransitNetwork(stops,patterns,metroLines));setState('ready')}})
      .catch(()=>{if(active)setState('error')})
    return ()=>{active=false;controller.abort()}
  },[enabled,retry])
  const allStops=useMemo(()=>network?[...network.stops.values()].filter(s=>network.byStop.has(s.id)):[],[network])
  const routeMatches=useMemo(()=>{
    const q=routeQuery.trim().toLowerCase()
    return !network||q.length<2?[]:network.patterns.filter(p=>p.mode==='Bus' && (p.route.toLowerCase().includes(q)||p.head.toLowerCase().includes(q))).sort((a,b)=>(a.route.toLowerCase()===q?0:a.route.toLowerCase().startsWith(q)?1:2)-(b.route.toLowerCase()===q?0:b.route.toLowerCase().startsWith(q)?1:2)).slice(0,25)
  },[network,routeQuery])
  function changeTab(next){setTab(next);setChosen(null);setResults(null);setEnabled(true)}
  function searchJourneys(e){
    e.preventDefault();setEnabled(true);setChosen(null)
    if(state!=='ready'){setResults('loading');return}
    if(!origin || !destination){setResults('select');return}
    if(origin.id===destination.id){setResults('same');return}
    const found=findConnections(network,origin.id,destination.id)
    setResults(found);if(found.length)setChosen(found[0])
  }
  function selectRoute(p){setChosen({legs:[{pattern:p,ids:p.stops}],walk:0})}
  return <section className="transit-explorer" aria-labelledby="tx-title">
   <div className="tx-layout">
    <div className="tx-sidebar">
     <p className="transport-eyebrow">PLAN WITHOUT LEAVING</p><h2 id="tx-title">Where are you going?</h2><p className="tx-intro">Explore possible bus and Metro connections, right here.</p>
     <div className="tx-tabs" aria-label="Transit tools"><button type="button" aria-pressed={tab==='journey'} onClick={()=>changeTab('journey')}>Connections</button><button type="button" aria-pressed={tab==='routes'} onClick={()=>changeTab('routes')}><Icon type="bus"/> Bus routes</button></div>
     {tab==='journey' ? <>
      <form className="tx-form" onSubmit={searchJourneys}>
       <StopInput label="Starting stop or station" value={origin} allStops={allStops} state={state} onFocus={()=>setEnabled(true)} onChange={s=>{setOrigin(s);setResults(null);setChosen(null)}}/>
       <StopInput label="Destination stop or station" value={destination} allStops={allStops} state={state} onFocus={()=>setEnabled(true)} onChange={s=>{setDestination(s);setResults(null);setChosen(null)}}/>
       <button className="tx-primary" type="submit">Find connections <Icon type="arrow"/></button>
      </form>
      {state==='loading' && <p className="tx-loading" role="status">Loading transit data…</p>}
      {state==='error' && <p className="tx-error" role="alert">Transit data could not be loaded. <button type="button" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
      {results==='loading' && state==='ready' && <p role="status" className="tx-feedback">Select both stops from the search results.</p>}
      {results==='select' && <p role="alert" className="tx-feedback">Select both stops from the search results.</p>}
      {results==='same' && <p role="alert" className="tx-feedback">Choose two different stops.</p>}
      {Array.isArray(results) && <div className="tx-results" aria-live="polite"><h3>Possible connections <span>{results.length}</span></h3>{!results.length?<p>No connection found in the available data. Try other stops; this does not mean no service exists.</p>:<><p>Up to 10 examples, ordered by rides then stops—not by time.</p>{results.map((result,i)=><button type="button" className="tx-result" key={i} aria-pressed={chosen===result} onClick={()=>setChosen(result)}><strong>{result.legs.map(l=>displayPattern(l.pattern)).join(' → ')}</strong><span>{result.legs.length===1?'Direct ride':'1 possible transfer'} · {result.stopCount} stop segments{result.legs.length>1?` · ~${Math.round(result.walk)} m straight-line transfer`:''}</span></button>)}</>}</div>}
     </> : <>
      <label className="tx-route-search">Search route group or trip variant<span className="tx-input-wrap"><Icon type="search"/><input value={routeQuery} onFocus={()=>setEnabled(true)} onChange={e=>{setRouteQuery(e.target.value);setChosen(null)}} placeholder="e.g. 219" /></span></label>
      {state==='loading'&&<p className="tx-loading" role="status">Loading transit data…</p>}{state==='error'&&<p className="tx-error" role="alert">Transit data could not be loaded. <button type="button" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
      <p className="tx-note">Route groups can contain differently named variants. Showing up to 25 matching sequences.</p>
      {state==='ready'&&routeQuery.trim().length>=2 && <div className="tx-results" aria-label="Matching bus route patterns">{routeMatches.length?routeMatches.map((p,i)=><button type="button" className="tx-result" key={i} onClick={()=>selectRoute(p)}><strong>{displayPattern(p)}</strong><span>{p.head||'Unnamed trip variant'} · {p.stops.length} stops</span></button>):<p>No matching route patterns in this dataset.</p>}</div>}
     </>}
     {chosen&&<section className="tx-detail" aria-label="Selected connection details"><h3>Selected {tab==='routes'?'bus stop sequence':'connection'}</h3>{chosen.legs.map((leg,i)=><div className="tx-leg" key={i}><h4>{displayPattern(leg.pattern)}</h4>{leg.pattern.mode==='Bus'&&<p>Published variant: {leg.pattern.head||'not named'}</p>}<p><strong>{network.stops.get(leg.ids[0]).name}</strong> → <strong>{network.stops.get(leg.ids.at(-1)).name}</strong></p>{i>0&&<p>Possible transfer: ~{Math.round(chosen.walk)} m straight-line; verify a safe walking route.</p>}<details><summary>Show {leg.ids.length} stops in order</summary><ol>{leg.ids.map((id,j)=><li key={`${id}-${j}`}>{network.stops.get(id).name}</li>)}</ol></details></div>)}</section>}
     <p className="tx-sidebar-note">Choose listed stops. At most one transfer within 300 m straight-line distance. No service days, walking routes or accessibility checks.</p>
    </div>
    <div className="tx-map-panel">
     <div className="tx-map-wrap"><MapBoundary><Suspense fallback={<div className="tx-map-loading" role="status">Loading map…</div>}><ApproximateMap legs={chosen?.legs || null} stops={network?.stops || null}/></Suspense></MapBoundary><span className="tx-map-tag">HYDERABAD · STOP DIAGRAM</span></div>
     <div className="tx-map-notice"><span aria-hidden="true">ⓘ</span><div><strong>Static data · no live arrivals</strong><p>Dashed lines connect stops directly, not verified road or rail routes. Transfers and locations may be inaccurate.</p></div></div>
     <div className="tx-map-footer"><div><p className="transport-eyebrow">A LITTLE EASIER TO GET THERE</p><h3>{chosen?'A closer look at your connection.':'Explore your city, stop by stop.'}</h3></div><span>{chosen?'Check stops and service before travelling':'Choose two stops to begin'} <Icon type="arrow"/></span></div>
    </div>
   </div>
   <p className="tx-source">Contains data provided by TGSRTC: February 2026 GTFS via <a href="https://mobilitydatabase.org/feeds/gtfs/mdb-3361" target="_blank" rel="noreferrer">Mobility Database</a>; bus times are omitted due to data-quality concerns. Metro station sequence is derived from the site’s OpenStreetMap-based network © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL). Data may be incomplete or outdated. <a href="https://tgsrtc.telangana.gov.in/open-data" target="_blank" rel="noreferrer">TGSRTC terms</a>. No fares, live arrivals or MMTS planning; confirm services before travelling.</p>
  </section>
}
