import { useMemo, useState } from 'react'
import { EXPLORE_CATEGORIES, formatDistance } from '../services/exploreService.js'

// A map-first discover dock: categories stay visible and the results list is
// opened only when requested. Provider information is never made up.
const ICONS = { restaurants:'🍜', cafes:'☕', bakeries:'🥐', shopping:'🛍️', attractions:'🏛️', parks:'🌳', entertainment:'🎬', hospitals:'🏥', atms:'💳', fuel:'⛽' }

export default function SmartExplorePanel({ places = [], loading, progress, error, activeCategoryIds = [], onToggleCategory, radius, onRadiusChange, sort, onSortChange, selectedPlace, onSelectPlace, onAddStop, onGoHere, onClose, stops = [], onRemoveStop, query, onQueryChange, onRetry }) {
  const [showList, setShowList] = useState(false)
  const visible = useMemo(() => {
    const text = query.trim().toLowerCase()
    return places.filter((place) => activeCategoryIds.includes(place.categoryId) && (place.distanceFromRoute ?? Infinity) <= radius && (!text || `${place.name} ${place.type} ${place.address}`.toLowerCase().includes(text))).sort((a,b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'detour' ? (a.detourMinutes ?? Infinity) - (b.detourMinutes ?? Infinity) : a.distanceFromRoute - b.distanceFromRoute)
  }, [places, activeCategoryIds, radius, sort, query])
  const selected = selectedPlace && visible.find((place) => place.id === selectedPlace.id)
  const selectedStop = selected && stops.some((stop) => stop.id === selected.id)
  return (
    <aside className="discover-dock" aria-label="Places along your route">
      <div className="discover-dock__head">
        <div><span className="discover-dock__kicker">✦ DISCOVER</span><h2>Along your route</h2><p>{loading ? `Finding places${progress ? ` · ${progress.done}/${progress.total}` : '…'}` : activeCategoryIds.length ? `${visible.length} places found` : 'Pick a category to discover places'}</p></div>
        <button type="button" className="discover-close" aria-label="Close the places panel" onClick={onClose}>✕</button>
      </div>
      <div className="discover-categories" aria-label="Place categories">
        {EXPLORE_CATEGORIES.map((category) => <button key={category.id} type="button" className={`discover-category ${activeCategoryIds.includes(category.id) ? 'is-active' : ''}`} aria-pressed={activeCategoryIds.includes(category.id)} onClick={() => { onToggleCategory(category.id); setShowList(false) }}><span aria-hidden="true">{ICONS[category.id] || '📍'}</span><small>{category.label}</small></button>)}
      </div>
      <div className="discover-tools">
        <label className="discover-search"><span aria-hidden="true">⌕</span><input aria-label="Filter found places" placeholder="Filter found places" value={query} onChange={(event) => onQueryChange(event.target.value)} /></label>
        <button type="button" className="discover-list-toggle" aria-expanded={showList} onClick={() => setShowList((value) => !value)}>{showList ? 'Hide list' : 'View list'}</button>
      </div>
      <details className="discover-filter"><summary>Filters &amp; stops {stops.length ? `(${stops.length})` : ''}</summary><div className="discover-filter__body"><label>Distance from route <select value={radius} onChange={(e)=>onRadiusChange(Number(e.target.value))}><option value={500}>Within 500 m</option><option value={1000}>Within 1 km</option><option value={1500}>Within 1.5 km</option></select></label><label>Sort list <select value={sort} onChange={(e)=>onSortChange(e.target.value)}><option value="nearest">Closest to route</option><option value="detour">Smallest estimated detour</option><option value="name">Name A–Z</option></select></label>{stops.length ? <div className="discover-stops"><strong>Your stops</strong>{stops.map((stop)=><div key={stop.id}><span>{stop.name}</span><button type="button" onClick={()=>onRemoveStop(stop.id)} aria-label={`Remove ${stop.name}`}>Remove</button></div>)}</div> : null}</div></details>
      {error ? <p className="discover-message" role="alert">{error} <button type="button" onClick={onRetry}>Try again</button></p> : null}
      {selected ? <section className="discover-selected" aria-label="Selected place"><button type="button" className="discover-selected__dismiss" aria-label="Close place details" onClick={() => onSelectPlace(null)}>✕</button><div className="discover-selected__title"><span aria-hidden="true">{ICONS[selected.categoryId] || '📍'}</span><div><strong>{selected.name}</strong><small>{selected.type} · {formatDistance(selected.distanceFromRoute)} from route</small></div></div>{selected.address ? <p>{selected.address}</p> : null}<p>{selected.openingHours ? `Hours: ${selected.openingHours}` : 'Opening hours not available'}</p>{selected.detourMinutes != null ? <p>{selected.detourIsMeasured ? 'Estimated road detour' : 'Approximate detour'}: +{selected.detourMinutes} min</p> : null}<div className="discover-selected__actions"><button type="button" onClick={()=>onAddStop(selected)} disabled={selectedStop}>{selectedStop ? '✓ Added as a stop' : '+ Add stop'}</button><button type="button" onClick={()=>onGoHere(selected)}>Navigate here</button></div></section> : null}
      {showList && !selected ? <div className="discover-results" aria-label="Place results">{!loading && !visible.length ? <p>{activeCategoryIds.length ? 'No places found for these filters.' : 'Choose a category first.'}</p> : null}{visible.map((place)=><button type="button" key={place.id} className="discover-result" onClick={()=>onSelectPlace(place)}><span className="discover-result__icon" aria-hidden="true">{ICONS[place.categoryId] || '📍'}</span><span><strong>{place.name}</strong><small>{place.type} · {formatDistance(place.distanceFromRoute)} from route</small></span><b aria-hidden="true">↗</b></button>)}</div> : null}
    </aside>
  )
}
