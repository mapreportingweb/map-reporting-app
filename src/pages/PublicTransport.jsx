import { lazy, Suspense, useState } from 'react'
import Loader from '../components/Loader.jsx'

const TransitMap = lazy(() => import('../components/TransitMap.jsx'))
const MetroNetwork = lazy(() => import('../components/MetroNetwork.jsx'))
const TrainNetwork = lazy(() => import('../components/TrainNetwork.jsx'))
const TransitExplorer = lazy(() => import('../components/transit/TransitExplorer.jsx'))

const MODES = {
  bus: {
    name: 'City buses', short: 'Bus', caption: 'Bus stops & routes', color: '#e9b83c', tint: '#fbf2ce',
    intro: 'Find your way across the city by bus.', linkLabel: 'Open TGSRTC Gamyam',
    link: 'https://play.google.com/store/apps/details?id=com.tsrtc',
    linkNote: 'The official app offers tracking for supported TGSRTC services.',
    available: 'A static bus stop dataset is connected. Bus route shapes are not connected.',
    missing: 'Live buses and arrival times are not connected.'
  },
  metro: {
    name: 'Hyderabad Metro', short: 'Metro', caption: 'Stations & lines', color: '#7c83cc', tint: '#efedff',
    intro: 'Explore the city’s Metro network.', linkLabel: 'Open Hyderabad Metro',
    link: 'https://hmrl.co.in/',
    linkNote: 'Visit Hyderabad Metro Rail for official service information.',
    available: 'Mapped Metro stations and lines are connected, but timetables are not.',
    missing: 'Live arrivals and platform details are not connected.'
  },
  train: {
    name: 'Local & railway trains', short: 'Train', caption: 'Stations & services', color: '#58a68b', tint: '#e5f4ec',
    intro: 'Check rail services across Hyderabad.', linkLabel: 'Open Indian Railways NTES',
    link: 'https://enquiry.indianrail.gov.in/ntes/',
    linkNote: 'Use the official National Train Enquiry System for train enquiries.',
    available: 'Some mapped local train stations and rail corridors are connected, but timetables are not.',
    missing: 'Live train arrivals and platform details are not connected.'
  },
}

function ModeIcon({ mode }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {mode==='bus' ? <><rect x="4.5" y="3" width="15" height="16.5" rx="3"/><path d="M4.5 12h15M8 19.5v1.5M16 19.5v1.5M8 16h.01M16 16h.01"/></> : <><path d="M7 18h10l2-3.5V6a3 3 0 0 0-3-3H8a3 3 0 0 0-3 3v8.5L7 18Z"/><path d="M5 11h14M8 18l-2 3M16 18l2 3M8 14.5h.01M16 14.5h.01"/>{mode==='train'&&<path d="M9 6h6"/>}</>}
  </svg>
}

export default function PublicTransport() {
  const [active, setActive] = useState('bus')
  const [mapMode, setMapMode] = useState(null)
  const [metroInitialStop, setMetroInitialStop] = useState(null)
  const [trainInitialStop, setTrainInitialStop] = useState(null)
  const [tripOrigin, setTripOrigin] = useState('')
  const [tripDestination, setTripDestination] = useState('')
  const selected = MODES[active]
  if (mapMode === 'train') return <Suspense fallback={<Loader text="Loading train network…" />}><TrainNetwork initialStation={trainInitialStop} onBack={()=>{setTrainInitialStop(null);setMapMode(null)}} onDirections={station=>{setTrainInitialStop(station);setMapMode('train-directions')}} /></Suspense>
  if (mapMode === 'metro') return <Suspense fallback={<Loader text="Loading Metro network…" />}><MetroNetwork initialStation={metroInitialStop} onBack={()=>{setMetroInitialStop(null);setMapMode(null)}} onDirections={station=>{setMetroInitialStop(station);setMapMode('metro-directions')}} /></Suspense>
  if (mapMode) return <Suspense fallback={<Loader text="Loading transport map…" />}><TransitMap mode={mapMode==='metro-directions'?'metro':mapMode==='train-directions'?'train':mapMode} initialStation={mapMode==='metro-directions'?metroInitialStop:mapMode==='train-directions'?trainInitialStop:null} onBack={() => setMapMode(mapMode==='metro-directions'?'metro':mapMode==='train-directions'?'train':null)} /></Suspense>
  return <section className="transport-page container" aria-labelledby="transport-title">
    <header className="transport-hero transport-hero--editorial"><div><p className="transport-eyebrow">HYDERABAD · PUBLIC TRANSPORT</p><h1 id="transport-title">The city is yours<br/><em>to explore.</em></h1><p>All your ways to get around, in one place. Choose a mode to find the right information for your journey.</p></div></header>
    <div id="on-site-transit"><Suspense fallback={<div className="transport-explorer-skeleton" role="status">Loading transit planner…</div>}><TransitExplorer /></Suspense></div>
    <section className="transport-planner" aria-labelledby="transport-planner-title">
      <div><p className="transport-eyebrow">PLAN YOUR JOURNEY</p><h2 id="transport-planner-title">Go by public transport</h2><p>Open transit directions in Google Maps. Bus, Metro and train options and arrival information depend on Google’s coverage.</p></div>
      <form onSubmit={event => { if (!tripDestination.trim()) { event.preventDefault(); event.currentTarget.elements.destination.focus() } }} action="https://www.google.com/maps/dir/" method="get" target="_blank" rel="noopener noreferrer">
        <input type="hidden" name="api" value="1"/><input type="hidden" name="travelmode" value="transit"/>
        <label>Starting point <span>(optional)</span><input name={tripOrigin.trim()?'origin':undefined} value={tripOrigin} onChange={e=>setTripOrigin(e.target.value)} placeholder="e.g. Secunderabad" maxLength={200}/></label>
        <label>Destination<input name="destination" value={tripDestination} onChange={e=>setTripDestination(e.target.value)} placeholder="e.g. HITEC City" maxLength={200} required/></label>
        <button type="submit">Plan in Google Maps ↗</button>
      </form>
      <p className="transport-planner__note">Opens Google Maps in a new tab and sends the places entered to Google. If you leave the starting point blank, Google may use your location or ask you for one. Arrival details may be scheduled or live; verify with the operator.</p>
    </section>
    <div className="transport-title"><div><p className="transport-eyebrow">CHOOSE YOUR RIDE</p><h2>How are you travelling?</h2></div><span>Explore by type</span></div>
    <div className="transport-modes" aria-label="Choose a transport type">
      {Object.entries(MODES).map(([key,item]) => <button type="button" key={key} onClick={()=>{setActive(key); setMapMode(key)}} className={`transport-mode ${active===key ? 'is-selected' : ''}`} style={{'--transport-tint':item.tint}}><span className="transport-mode__visual"><ModeIcon mode={key}/></span><span className="transport-mode__copy"><strong>{item.short}</strong><small>{item.caption}</small></span><span className="transport-mode__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16"><path d="M7 17 17 7M7 7h10v10"/></svg></span></button>)}
    </div>
    <section className="transport-detail" aria-label={`${selected.name} information`}>
      <div className="transport-detail__main"><p className="transport-eyebrow">YOUR {selected.short.toUpperCase()} GUIDE</p><h2>{selected.name}</h2><p>{selected.intro}</p><div className="transport-notice"><span aria-hidden="true">ⓘ</span><div><strong>Static preview · not live</strong><p>{selected.available} {selected.missing}</p></div></div><a className="transport-official" href={selected.link} target="_blank" rel="noopener noreferrer">{selected.linkLabel} <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a><small className="transport-link-note">{selected.linkNote} Opens in a new tab.</small></div>
      <aside className="transport-detail__aside"><div className="transport-aside__visual" style={{background:selected.tint}}><ModeIcon mode={active}/></div><span className="transport-status">INFORMATION STATUS</span><div className="transport-status-row"><span>Stops & stations</span><strong>Static map</strong></div><div className="transport-status-row"><span>Arrival times</span><strong>Not connected</strong></div><div className="transport-status-row"><span>Platforms / stops</span><strong>Not connected</strong></div></aside>
    </section>
    <p className="transport-disclaimer">This is a preview, not an official transit service. Always confirm journeys, arrival times and platforms with the transport operator.</p>
  </section>
}
