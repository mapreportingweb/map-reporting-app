import { lazy, Suspense, useState } from 'react'
import Loader from '../components/Loader.jsx'

const TransitMap = lazy(() => import('../components/TransitMap.jsx'))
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

// Original illustrations, inspired by the side-on vehicles in the reference.
function Vehicle({ mode }) {
  const color = MODES[mode].color
  const train = mode !== 'bus'
  return <svg viewBox="0 0 280 122" role="img" aria-label={`${MODES[mode].short} illustration`}>
    <ellipse cx="140" cy="105" rx="120" ry="7" fill="#263d37" opacity=".12" />
    {train ? <><path d="M32 86h223M43 94h207" stroke="#334b43" strokeWidth="3"/><path d="M44 81h192l-11 11H54z" fill="#324943"/></> : <path d="M20 94h240" stroke="#334b43" strokeWidth="3" strokeDasharray="19 10"/>}
    <path d={train ? 'M34 76V38c0-18 14-28 31-28h136c25 0 43 14 47 34l7 32-8 8H43z' : 'M30 80V35c0-15 11-23 27-23h163c16 0 25 12 25 24l9 35-6 12H36z'} fill={color} stroke="#263c35" strokeWidth="3" strokeLinejoin="round"/>
    <path d="M43 39c0-9 7-15 17-15h149c12 0 20 6 23 16l4 14H43z" fill="#3b626a" stroke="#263c35" strokeWidth="2"/>
    <path d="M57 26v27M90 25v29M123 25v29M156 25v29M189 25v29M219 27v27" stroke="#cbe1d9" strokeWidth="3" opacity=".8" />
    <path d="M39 64h205" stroke="#fff6da" strokeWidth="4" opacity=".85" />
    {train ? <><rect x="55" y="60" width="38" height="16" rx="3" fill="#f8f8e9" opacity=".75"/><rect x="122" y="60" width="35" height="16" rx="3" fill="#f8f8e9" opacity=".75"/><rect x="188" y="60" width="31" height="16" rx="3" fill="#f8f8e9" opacity=".75"/></> : <><path d="M202 56v24M217 56v24" stroke="#263c35" strokeWidth="2"/><circle cx="72" cy="84" r="12" fill="#253a34"/><circle cx="72" cy="84" r="5" fill="#c9d6ce"/><circle cx="209" cy="84" r="12" fill="#253a34"/><circle cx="209" cy="84" r="5" fill="#c9d6ce"/></>}
    <rect x="233" y="66" width="12" height="5" rx="2" fill="#fff4c3"/>
  </svg>
}

export default function PublicTransport() {
  const [active, setActive] = useState('bus')
  const [mapMode, setMapMode] = useState(null)
  const [showExplorer, setShowExplorer] = useState(false)
  const [tripOrigin, setTripOrigin] = useState('')
  const [tripDestination, setTripDestination] = useState('')
  const selected = MODES[active]
  if (mapMode) return <Suspense fallback={<Loader text="Loading transport map…" />}><TransitMap mode={mapMode} onBack={() => setMapMode(null)} /></Suspense>
  return <section className="transport-page container" aria-labelledby="transport-title">
    <header className="transport-hero"><div><p className="transport-eyebrow">HYDERABAD · PUBLIC TRANSPORT</p><h1 id="transport-title">The city is yours<br/><em>to explore.</em></h1><p>All your ways to get around, in one place. Choose a mode to find the right information for your journey.</p></div><div className="transport-hero__art"><span className="transport-orbit transport-orbit--one"/><span className="transport-orbit transport-orbit--two"/><Vehicle mode={active}/><span className="transport-hero__tag">A little easier to get there ↗</span></div></header>
    <section className="transport-explorer-entry" aria-label="On-site bus and Metro planner"><div><p className="transport-eyebrow">PLAN WITHOUT LEAVING</p><h2>Explore bus & Metro connections</h2><p>Search stop sequences and possible transfers using static data.</p></div><button type="button" onClick={()=>setShowExplorer(!showExplorer)} aria-expanded={showExplorer} aria-controls="on-site-transit">{showExplorer?'Close planner':'Open on-site planner'}</button></section>
    <div id="on-site-transit">{showExplorer && <Suspense fallback={<Loader text="Loading transit explorer…" />}><TransitExplorer /></Suspense>}</div>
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
      {Object.entries(MODES).map(([key,item]) => <button type="button" key={key} aria-pressed={active===key} onClick={()=>{setActive(key); setMapMode(key)}} className={`transport-mode ${active===key ? 'is-selected' : ''}`} style={{'--transport-tint':item.tint}}><span className="transport-mode__visual"><Vehicle mode={key}/></span><span className="transport-mode__copy"><strong>{item.short}</strong><small>{item.caption}</small></span><span className="transport-mode__arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16"><path d="M7 17 17 7M7 7h10v10"/></svg></span></button>)}
    </div>
    <section className="transport-detail" aria-label={`${selected.name} information`}>
      <div className="transport-detail__main"><p className="transport-eyebrow">YOUR {selected.short.toUpperCase()} GUIDE</p><h2>{selected.name}</h2><p>{selected.intro}</p><div className="transport-notice"><span aria-hidden="true">ⓘ</span><div><strong>Static preview · not live</strong><p>{selected.available} {selected.missing}</p></div></div><a className="transport-official" href={selected.link} target="_blank" rel="noopener noreferrer">{selected.linkLabel} <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a><small className="transport-link-note">{selected.linkNote} Opens in a new tab.</small></div>
      <aside className="transport-detail__aside"><div className="transport-aside__visual" style={{background:selected.tint}}><Vehicle mode={active}/></div><span className="transport-status">INFORMATION STATUS</span><div className="transport-status-row"><span>Stops & stations</span><strong>Static map</strong></div><div className="transport-status-row"><span>Arrival times</span><strong>Not connected</strong></div><div className="transport-status-row"><span>Platforms / stops</span><strong>Not connected</strong></div></aside>
    </section>
    <p className="transport-disclaimer">This is a preview, not an official transit service. Always confirm journeys, arrival times and platforms with the transport operator.</p>
  </section>
}
