/* ===========================================================================
 * Navigate.jsx  --  the new "Navigate" page.
 *
 * This is the Google-Maps-style experience: a big map, a search bar at the
 * top, and a side panel on the left (a bottom sheet on a phone).
 *
 * It reuses what you already built:
 *   getBrowserLocation()    -> the same "use my location" helper
 *   NavigateMap.jsx         -> the map (Stage 2a)
 *   searchPlaces()          -> free place search (Stage 2a)
 *   routeService.js         -> the real road route (Stage 3)
 *
 * HOW THE TWO TEXT BOXES WORK
 *   There is really only ONE search box. The Start and Destination boxes in
 *   the panel and the search bar at the top all show the same text and all
 *   write to the same place. Whichever one you click becomes the active box,
 *   and the suggestions drop down under it.
 *
 * Stage 4 will add the places along the route.
 * =========================================================================== */

import { useEffect, useMemo, useRef, useState } from 'react'
import NavigateMap from '../components/NavigateMap.jsx'
import SmartExplorePanel from '../components/SmartExplorePanel.jsx'
import { searchPlaces } from '../services/placeSearch.js'
import { getRouteOptions, formatDuration, formatKm } from '../services/routeService.js'
import {
  exploreAlongRoute,
  measureRealDetours,
} from '../services/exploreService.js'
import { getBrowserLocation } from '../utils/geo.js'
import { projectOnRoute } from '../utils/routeProgress.js'

// SVG icons for each travel mode — consistent stroke style, no emoji variance.
const MODE_SVGS = {
  driving: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
      <rect x="1" y="3" width="15" height="13" rx="2"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
    </svg>
  ),
  walking: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="4" r="1.5"/><path d="M9 12l3-8 3 4-3 1 2 7M7 20l2-4M17 20l-2-7"/>
    </svg>
  ),
  cycling: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" aria-hidden="true">
      <circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 2 0 1 1 0 0 0-2 0"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
    </svg>
  ),
}

// The travel modes. The free routing engine can do these three.
// Public transport is NOT available without a paid Google Maps key, so it is
// shown as disabled with an explanation instead of pretending to work.
const TRAVEL_MODES = [
  { id: 'driving', label: 'Driving' },
  { id: 'walking', label: 'Walking' },
  { id: 'cycling', label: 'Cycling' },
]

export default function NavigatePage() {

  // ---- the two ends of the journey ----
  const [origin, setOrigin] = useState(null) // { name, address, lat, lng }
  const [destination, setDestination] = useState(null)

  // Which box is being typed in right now: 'origin' or 'destination'
  const [activeField, setActiveField] = useState('origin')

  // The text in each box. These are the real inputs.
  const [originText, setOriginText] = useState('')
  const [destinationText, setDestinationText] = useState('')

  // ---- the search ----
  const [suggestions, setSuggestions] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchComplete, setSearchComplete] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searchAttempt, setSearchAttempt] = useState(0)

  // ---- the route ----
  const [routes, setRoutes] = useState([]) // every route option we found
  const [selectedRouteId, setSelectedRouteId] = useState('')
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState('')
  const [showAllSteps, setShowAllSteps] = useState(false)

  // ---- everything else ----
  const [mode, setMode] = useState('driving')
  const [userLocation, setUserLocation] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [fitKey, setFitKey] = useState('')
  // which tab of the side panel is open: the route list or the turn-by-turn steps
  const [panelView, setPanelView] = useState('routes')
  const [panelOpen, setPanelOpen] = useState(false)
  const [trackingState, setTrackingState] = useState('idle')
  const [trackingError, setTrackingError] = useState('')
  const [guidanceStep, setGuidanceStep] = useState(0)
  const [rerouting, setRerouting] = useState(false)
  const [guidanceNote, setGuidanceNote] = useState('')
  const [rerouteStart, setRerouteStart] = useState(null)
  const progressRef = useRef({ along: 0, index: 0, initialized: false, lastPosition: null, lastFixTimestamp: null, offCount: 0, offSince: 0, lastReroute: 0 })
  const rerouteBusy = useRef(false)
  const routeInputRef = useRef('')
  const activeRouteRef = useRef(null)
  const trackingWatch = useRef(null)
  const trackingGeneration = useRef(0)

  // Always stop GPS when leaving the page, even while waiting for permission.
  useEffect(() => () => {
    trackingGeneration.current += 1
    if (trackingWatch.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(trackingWatch.current)
      trackingWatch.current = null
    }
  }, [])

  function stopTracking() {
    trackingGeneration.current += 1
    if (trackingWatch.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(trackingWatch.current)
      trackingWatch.current = null
    }
    setTrackingState('idle')
    setTrackingError('')
    setUserLocation(null)
    setRerouting(false)
    setGuidanceNote('')
    rerouteBusy.current = false
    setFocusPoint(null)
  }

  function startTracking() {
    if (trackingWatch.current !== null) return
    setTrackingError('')
    if (!window.isSecureContext || !navigator.geolocation) {
      setTrackingError('Location needs HTTPS and a browser that supports GPS.')
      return
    }
    const generation = ++trackingGeneration.current
    setTrackingState('waiting')
    if (!wideScreen) setPanelOpen(false)
    try {
      trackingWatch.current = navigator.geolocation.watchPosition(
        (position) => {
          if (generation !== trackingGeneration.current) return
          const { latitude: lat, longitude: lng, accuracy } = position.coords
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
          setUserLocation({ lat, lng, accuracy, timestamp: position.timestamp })
          setFocusPoint({ lat, lng, follow: true })
          setTrackingState('active')
          setTrackingError('')
        },
        (err) => {
          if (generation !== trackingGeneration.current) return
          if (err.code === 1) {
            if (trackingWatch.current !== null) navigator.geolocation.clearWatch(trackingWatch.current)
            trackingWatch.current = null
            trackingGeneration.current += 1
            setTrackingState('idle')
            setTrackingError('Location permission was denied. Allow location in your browser settings and try again.')
          } else {
            setTrackingState('waiting')
            setTrackingError(err.code === 3 ? 'GPS is taking too long. Still trying…' : 'GPS is unavailable. Still trying…')
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      )
    } catch {
      trackingWatch.current = null
      setTrackingState('idle')
      setTrackingError('Could not start location tracking. Check your browser settings.')
    }
  }

  // ---- Stage 4: the places that are on the way ----
  const [exploreOpen, setExploreOpen] = useState(false)
  const [places, setPlaces] = useState([])
  const [exploreLoading, setExploreLoading] = useState(false)
  const [exploreProgress, setExploreProgress] = useState(null)
  const [exploreError, setExploreError] = useState('')
  const [activeCategoryIds, setActiveCategoryIds] = useState([])
  const [exploreQuery, setExploreQuery] = useState('')
  const [exploreRevision, setExploreRevision] = useState(0)
  const exploreRequest = useRef(0)
  const [exploreRadius, setExploreRadius] = useState(1000)
  const [exploreSort, setExploreSort] = useState('nearest')
  const [selectedPlace, setSelectedPlace] = useState(null)
  const [stops, setStops] = useState([])
  const [focusPoint, setFocusPoint] = useState(null)
  // How long the journey took BEFORE we added any stop. With that number we
  // can show the real extra time a stop adds.
  const [baseDurationMin, setBaseDurationMin] = useState(null)

  // A text version of the stops, so the route is only recalculated when a
  // stop really changes and not on every single render.
  const stopsKey = stops.map((stop) => stop.id).join('|')

  // On a computer the places panel sits on the right of the map, so the map
  // has to leave room for it. On a phone the panel is a bottom sheet, so it
  // does not.
  const [wideScreen, setWideScreen] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 901px)').matches,
  )
  useEffect(() => {
    const query = window.matchMedia('(min-width: 901px)')
    const onChange = (event) => setWideScreen(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  // Lets us ignore the reply of a search that is no longer wanted.
  const requestId = useRef(0)
  // Lets us put the cursor back in the search box.
  const searchRef = useRef(null)

  // ONE search text, whichever box is active.
  const query = activeField === 'origin' ? originText : destinationText

  function setQuery(value) {
    if (activeField === 'origin') {
      setOriginText(value)
      if (origin && value !== origin.name) setOrigin(null)
    } else {
      setDestinationText(value)
      if (destination && value !== destination.name) setDestination(null)
    }
  }

  // Make a box active AND put the cursor in it.
  function focusField(field) {
    setActiveField(field)
    // The browser needs the field to be active before we can focus it.
    window.setTimeout(() => searchRef.current?.focus(), 0)
  }

  // ------------------------------------------------------------------
  // PLACE SEARCH - waits until the user stops typing, then searches.
  // ------------------------------------------------------------------
  useEffect(() => {
    const text = query.trim()
    const chosen = activeField === 'origin' ? origin : destination
    const id = ++requestId.current
    setSuggestions([])
    setSearchError('')
    setSearchComplete(false)

    // A selected place is not a new search, even when its field is active.
    if (text.length < 3 || (chosen && text === chosen.name)) {
      setSearching(false)
      return undefined
    }

    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        const found = await searchPlaces(text)
        if (id !== requestId.current) return
        setSuggestions(found)
        setSearchComplete(true)
      } catch (err) {
        if (id !== requestId.current) return
        setSearchError(err?.message || 'Place search failed. Please try again.')
      } finally {
        if (id === requestId.current) setSearching(false)
      }
    }, 900)

    return () => {
      clearTimeout(timer)
      // Invalidate a request already in flight when the query changes or clears.
      if (requestId.current === id) requestId.current += 1
    }
  }, [query, activeField, origin?.name, destination?.name, searchAttempt])

  // ------------------------------------------------------------------
  // THE ROUTE - recalculated whenever a point or the travel mode changes.
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!origin || !destination) {
      setRoutes([])
      setSelectedRouteId('')
      setRouteError('')
      setRouteLoading(false)
      return undefined
    }

    let cancelled = false
    setRouteLoading(true)
    setRouteError('')

    // Any stop the user added has to be on the route.
    const vias = stops.map((stop) => ({ lat: stop.lat, lng: stop.lng }))

    getRouteOptions({ origin, destination, mode, vias })
      .then((found) => {
        if (cancelled) return
        setRoutes(found)
        setRerouteStart(null)
        setSelectedRouteId(found[0]?.id || '')
        // Remember the journey time without any stop, so we can work out
        // exactly how much a stop adds.
        if (!stopsKey) setBaseDurationMin(found[0]?.durationMin ?? null)
        // Make the map show the new route.
        setFitKey((key) => `${key}|route-${mode}-${stopsKey}`)
      })
      .catch((err) => {
        if (cancelled) return
        setRoutes([])
        setRouteError(err?.message || 'Could not calculate a route.')
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false)
      })

    return () => {
      cancelled = true
    }
    // stopsKey changes only when a stop is added or removed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin, destination, mode, stopsKey])

  // The route the user has chosen.
  const activeRoute = routes.find((route) => route.id === selectedRouteId) || routes[0] || null

  activeRouteRef.current = activeRoute
  routeInputRef.current = JSON.stringify([origin, destination, mode, stopsKey])

  // Reset progress when the selected geometry changes. Keep the reroute
  // cooldown across a successful reroute to avoid repeated requests.
  useEffect(() => {
    const lastReroute = progressRef.current.lastReroute
    progressRef.current = { along: 0, index: 0, initialized: false, lastPosition: null, lastFixTimestamp: null, offCount: 0, offSince: 0, lastReroute }
    setGuidanceStep(0)
  }, [activeRoute])

  useEffect(() => {
    if (trackingState !== 'active' || !userLocation || !activeRoute || !destination || routeLoading || rerouting) return
    const accuracy = Number(userLocation.accuracy)
    // GPS can be wildly inaccurate indoors: do not advance or reroute on it.
    if (!Number.isFinite(accuracy) || accuracy > 50) {
      setGuidanceNote('Waiting for a more accurate GPS signal.')
      return
    }
    const now = Date.now()
    if (!Number.isFinite(userLocation.timestamp) || now - userLocation.timestamp > 30000) {
      setGuidanceNote('Waiting for a fresh GPS location.')
      return
    }
    const state = progressRef.current
    // State updates such as a failed reroute must not count as new GPS fixes.
    if (state.lastFixTimestamp === userLocation.timestamp) return
    state.lastFixTimestamp = userLocation.timestamp
    const moved = state.lastPosition ? Math.hypot(
      (userLocation.lat - state.lastPosition.lat) * 111320,
      (userLocation.lng - state.lastPosition.lng) * 111320 * Math.cos(userLocation.lat * Math.PI / 180),
    ) : 0
    const limit = state.initialized ? state.along + Math.max(300, moved * 1.75 + 120) : Infinity
    const result = projectOnRoute(userLocation, activeRoute.geometry, limit)
    state.lastPosition = { lat: userLocation.lat, lng: userLocation.lng }
    if (!result?.nearest) { setGuidanceNote('Route geometry unavailable for live guidance.'); return }
    const threshold = Math.max(75, accuracy * 2 + 20)
    if (result.nearest.distance > threshold) {
      state.offCount += 1
      if (!state.offSince) state.offSince = now
      setGuidanceNote('You may be off the route; checking GPS…')
      if (state.offCount < 3 || now - state.offSince < 10000 || now - state.lastReroute < 60000 || rerouteBusy.current) return
      state.lastReroute = now
      state.offCount = 0
      state.offSince = 0
      rerouteBusy.current = true
      setRerouting(true)
      setGuidanceNote('Off route — finding a new route…')
      const generation = trackingGeneration.current
      const inputs = routeInputRef.current
      const oldRoute = activeRoute
      const from = { lat: userLocation.lat, lng: userLocation.lng, name: 'Current location' }
      getRouteOptions({ origin: from, destination, mode, vias: stops.map(({ lat, lng }) => ({ lat, lng })) })
        .then((found) => {
          if (generation !== trackingGeneration.current || inputs !== routeInputRef.current || oldRoute !== activeRouteRef.current) return
          if (!found.length) throw new Error('No route found')
          setRoutes(found)
          setSelectedRouteId(found[0].id)
          setRerouteStart(from)
          setGuidanceNote(stops.length ? 'Route updated. All selected stops remain on the route.' : 'Route updated from your current location.')
        })
        .catch(() => {
          if (generation === trackingGeneration.current && inputs === routeInputRef.current && oldRoute === activeRouteRef.current) setGuidanceNote('Could not reroute. Showing the previous route; check your connection.')
        })
        .finally(() => {
          if (generation === trackingGeneration.current) { rerouteBusy.current = false; setRerouting(false) }
        })
      return
    }
    state.offCount = 0
    state.offSince = 0
    const match = result.near
    if (!match || match.distance > Math.max(35, accuracy * 2)) {
      setGuidanceNote('Position unclear; directions are paused.')
      return
    }
    // Do not jump backwards or jump far forward at an overlapping road.
    state.initialized = true
    state.along = Math.max(state.along, match.along)
    state.index = Math.max(state.index, match.index)
    if (!activeRoute.steps.some((step) => Number.isInteger(step.shapeIndex))) {
      setGuidanceNote('Live direction progress is unavailable for this route.')
      setGuidanceStep(-1)
      return
    }
    let next = activeRoute.steps.findIndex((step, i) => i > 0 && Number.isInteger(step.shapeIndex) && step.shapeIndex > state.index + 0.05)
    if (next < 0) next = Math.max(0, activeRoute.steps.length - 1)
    setGuidanceStep(next)
    setGuidanceNote('Directions are approximate. Follow road signs.')
  }, [trackingState, userLocation, activeRoute, destination, mode, stopsKey, routeLoading, rerouting])

  // The shapes of every route we found. This is remembered so the map is not
  // redrawn on every single render.
  const routeGeometries = useMemo(() => routes.map((route) => route.geometry), [routes])

  // ------------------------------------------------------------------
  // The user picked one of the suggestions.
  // ------------------------------------------------------------------
  function pickSuggestion(place) {
    const chosen = {
      name: place.name,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
    }

    if (activeField === 'origin') {
      setOrigin(chosen)
      setOriginText(place.name)
    } else {
      setDestination(chosen)
      setDestinationText(place.name)
    }

    setSuggestions([])
    setSearchError('')
    setFocusPoint(null)

    // Move on to the other box, like a booking form does.
    setActiveField(activeField === 'origin' ? 'destination' : 'origin')

    // Tell the map to move to the new point.
    setFitKey((key) => `${key}|${place.id}`)
  }

  // Clear one of the boxes completely.
  function clearField(field) {
    if (field === 'origin') {
      setOrigin(null)
      setOriginText('')
    } else {
      setDestination(null)
      setDestinationText('')
    }
    setSuggestions([])
    setSearchError('')
    setFitKey((key) => `${key}|clear-${field}`)
  }

  // ------------------------------------------------------------------
  // Swap start and destination.
  // ------------------------------------------------------------------
  function swapEnds() {
    setOrigin(destination)
    setDestination(origin)
    setOriginText(destinationText)
    setDestinationText(originText)
    setFitKey((key) => `${key}|swap`)
  }

  // ------------------------------------------------------------------
  // "Use my location" - reuses the helper the report form already uses.
  // ------------------------------------------------------------------
  async function handleLocate(asStart = false) {
    setLocating(true)
    setLocationError('')
    try {
      const position = await getBrowserLocation()
      setUserLocation(position)
      if (asStart) {
        setOrigin({ name: 'My location', address: 'Current position', lat: position.lat, lng: position.lng })
        setOriginText('My location')
        setActiveField('destination')
        setFocusPoint(null)
      } else {
        setFocusPoint({ lat: position.lat, lng: position.lng, zoom: 14 })
      }
      setFitKey((key) => `${key}|locate`)
    } catch (err) {
      setLocationError(err?.message || 'Could not get your location.')
    } finally {
      setLocating(false)
    }
  }

  function useMyLocationAsStart() {
    if (!userLocation) return
    setOrigin({
      name: 'My location',
      address: 'Current position',
      lat: userLocation.lat,
      lng: userLocation.lng,
    })
    setOriginText('My location')
    setFocusPoint(null)
    setFitKey((key) => `${key}|start-from-locate`)
  }

  // ------------------------------------------------------------------
  // STAGE 4 - find the places that are beside the route.
  // ------------------------------------------------------------------

  // A single selected category is searched at a time; old search callbacks
  // cannot replace newer results after a change of category or route.
  useEffect(() => {
    const request = ++exploreRequest.current
    const current = () => exploreRequest.current === request
    setPlaces([])
    setExploreError('')
    setExploreProgress(null)
    if (!exploreOpen || !activeRoute || !activeCategoryIds.length) {
      setExploreLoading(false)
      return () => { exploreRequest.current += 1 }
    }
    setExploreLoading(true)
    const geometry = activeRoute.geometry
    exploreAlongRoute({
      geometry, mode, categoryIds: activeCategoryIds, radius: 1500,
      isCancelled: () => !current(),
      onProgress: (info) => { if (current()) { setExploreProgress(info); setPlaces(info.places) } },
    }).then((found) => {
      if (!current()) return
      setPlaces(found.places)
      setExploreProgress(null)
      if (found.failures) setExploreError('Some results could not be loaded. Try again to refresh.')
      measureRealDetours(found.places, geometry, mode, { limit: 8, onUpdate: (updated) => {
        if (current()) setPlaces((prev) => prev.map((item) => item.id === updated.id ? { ...item, ...updated } : item))
      } })
    }).catch(() => {
      if (current()) { setExploreError('Could not load places. Check your connection and try again.'); setExploreProgress(null) }
    }).finally(() => { if (current()) setExploreLoading(false) })
    return () => { exploreRequest.current += 1 }
  }, [exploreOpen, activeRoute, mode, activeCategoryIds, exploreRevision])

  function handleExplore() {
    if (!activeRoute) return
    setExploreOpen(true)
    if (!wideScreen) setPanelOpen(false)
    setFocusPoint(null)
  }

  function toggleCategory(categoryId) {
    setActiveCategoryIds((prev) => prev.includes(categoryId) ? [] : [categoryId])
    setSelectedPlace(null)
    setExploreQuery('')
  }

  function handleSelectPlace(place) {
    setSelectedPlace(place)
    setFocusPoint(place ? { lat: place.lat, lng: place.lng, zoom: 16 } : null)
  }

  function handleAddStop(place) {
    setStops((prev) => (prev.some((stop) => stop.id === place.id) ? prev : [...prev, place]))
  }

  function handleRemoveStop(stopId) {
    setStops((prev) => prev.filter((stop) => stop.id !== stopId))
  }

  /** "Navigate here" - make this place the destination. */
  function handleGoHere(place) {
    setDestination({ name: place.name, address: place.address, lat: place.lat, lng: place.lng })
    setDestinationText(place.name)
    setActiveField('destination')
    setFocusPoint(null)
  }

  const mapPadding = useMemo(() => wideScreen
    ? { paddingTopLeft: [375, 30], paddingBottomRight: [exploreOpen ? 405 : 30, 95] }
    : { paddingTopLeft: [20, 30], paddingBottomRight: [20, 100] },
    [wideScreen, exploreOpen])

  const targetLabel = activeField === 'origin' ? 'Start' : 'Destination'

  // The exact extra time the stops add, once the route has been recalculated.
  const stopExtraMinutes =
    baseDurationMin !== null && activeRoute ? activeRoute.durationMin - baseDurationMin : null
  const activeMode = TRAVEL_MODES.find((item) => item.id === mode)
  const activeSelection = activeField === 'origin' ? origin : destination
  const showSuggestions = query.trim().length >= 3 &&
    !(activeSelection && query.trim() === activeSelection.name) &&
    (searching || Boolean(searchError) || searchComplete)

  // What a field shows right now.
  function fieldValue(field) {
    if (field === activeField && query.trim()) return query
    const chosen = field === 'origin' ? origin : destination
    return chosen ? chosen.name : ''
  }

  function fieldAddress(field) {
    const chosen = field === 'origin' ? origin : destination
    if (chosen) return chosen.address || 'Selected location'
    if (field === activeField && query.trim()) return 'Choose a matching place above'
    return ''
  }

  const visibleSteps = activeRoute
    ? showAllSteps
      ? activeRoute.steps
      : activeRoute.steps.slice(trackingState === 'active' ? Math.max(0, guidanceStep) : 0, (trackingState === 'active' ? Math.max(0, guidanceStep) : 0) + 6)
    : []

  const firstStep = activeRoute?.steps?.[0] || null

  return (
    <div className="nav-page">
      <h1 className="sr-only">Navigate</h1>
      <div className="nav-page__body">
        {/* ---------------- THE MAP ---------------- */}
        <div className="nav-page__map">
          <NavigateMap
            origin={rerouteStart || origin}
            destination={destination}
            userLocation={userLocation}
            routeLine={activeRoute ? activeRoute.geometry : null}
            routeOptions={routeGeometries}
            places={exploreOpen ? places.filter((place) => activeCategoryIds.includes(place.categoryId) && (place.distanceFromRoute ?? Infinity) <= exploreRadius && (!exploreQuery.trim() || `${place.name} ${place.type} ${place.address}`.toLowerCase().includes(exploreQuery.trim().toLowerCase()))) : []}
            selectedPlaceId={selectedPlace ? selectedPlace.id : ''}
            focusPoint={focusPoint}
            mapPadding={mapPadding}
            fitKey={fitKey}
            onPlaceClick={(place) => handleSelectPlace(place)}
          />

          <button
            type="button"
            className="nav-page__locate"
            onClick={() => handleLocate()}
            aria-label="Use my current location"
            title="Use my current location"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>
          </button>

          <h2 className="nav-map-title">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 2c3.9 0 7 3 7 6.8 0 4.7-7 13.2-7 13.2S5 13.5 5 8.8C5 5 8.1 2 12 2Z" />
              <circle cx="12" cy="8.6" r="2.4" />
            </svg>
            {destination?.name ? `To ${destination.name}` : origin?.name || 'Hyderabad'}
          </h2>

          {exploreOpen && trackingState !== 'idle' ? (
            <button type="button" className="nav-tracking-stop-overlay" onClick={stopTracking}>Stop tracking</button>
          ) : null}

          {exploreOpen ? (
            <SmartExplorePanel
              places={places}
              loading={exploreLoading}
              progress={exploreProgress}
              error={exploreError}
              activeCategoryIds={activeCategoryIds}
              onToggleCategory={toggleCategory}
              radius={exploreRadius}
              onRadiusChange={setExploreRadius}
              sort={exploreSort}
              onSortChange={setExploreSort}
              selectedPlace={selectedPlace}
              onSelectPlace={handleSelectPlace}
              onAddStop={handleAddStop}
              onGoHere={handleGoHere}
              onClose={() => {
                setExploreOpen(false)
                setSelectedPlace(null)
                setFocusPoint(null)
              }}
              stops={stops}
              onRemoveStop={handleRemoveStop}
              stopExtraMinutes={stopExtraMinutes}
              mode={mode}
              query={exploreQuery}
              onQueryChange={setExploreQuery}
              onRetry={() => setExploreRevision((value) => value + 1)}
            />
          ) : null}

          {/* ---------------- BOTTOM ROUTE BAR ---------------- */}
          <div className="nav-summary">
            <div className="nav-summary__top">
              <span className="nav-summary__id">
                Route
                <span className={`nav-summary__chip ${activeRoute ? 'is-ready' : ''}`}>
                  {activeRoute ? 'READY' : 'NEW'}
                </span>
              </span>
              <button
                type="button"
                className="nav-summary__cta"
                onClick={handleExplore}
                disabled={!activeRoute}
              >
                Explore along route
              </button>
            </div>
            <div className="nav-summary__meta">
              <div>
                <span>From</span>
                <strong>{origin?.name || '—'}</strong>
              </div>
              <div>
                <span>To</span>
                <strong>{destination?.name || '—'}</strong>
              </div>
              <div>
                <span>Distance</span>
                <strong>{activeRoute ? formatKm(activeRoute.distanceKm) : '—'}</strong>
              </div>
              <div>
                <span>Est. time</span>
                <strong>{activeRoute ? formatDuration(activeRoute.durationMin) : '—'}</strong>
              </div>
              <div>
                <span>Mode</span>
                <strong>{activeMode?.label || '—'}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* ---------------- THE ROUTES PANEL ---------------- */}
        <aside className={`nav-page__panel ${panelOpen ? 'is-expanded' : 'is-collapsed'} ${exploreOpen ? 'is-exploring' : ''}`} aria-label="Route planner">
          <button type="button" className="nav-sheet-toggle" aria-expanded={panelOpen} aria-controls="route-planner-content" onClick={() => setPanelOpen((value) => !value)}>
            <span className="nav-sheet-toggle__handle" aria-hidden="true" />
            <span className="nav-sheet-toggle__content"><span className="nav-sheet-toggle__pin" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 21s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12Z"/><circle cx="12" cy="9" r="2.3"/></svg></span><span><strong>{activeRoute ? `${origin?.name} → ${destination?.name}` : 'Where would you like to go?'}</strong><small>{activeRoute ? `${formatDuration(activeRoute.durationMin)} estimate · ${formatKm(activeRoute.distanceKm)} · ${activeMode?.label}` : 'Choose a start and destination'}</small></span><span className="nav-sheet-toggle__action">{panelOpen ? 'Close' : 'Plan route'}</span></span>
          </button>
          {(activeRoute || trackingState !== 'idle' || trackingError) ? (
            <div className="nav-tracking" role="region" aria-label="Live location tracking">
              <div className="nav-tracking__info" role="status" aria-live="polite">
                <strong>{trackingState === 'active' ? (activeRoute?.steps?.[guidanceStep]?.instruction ? `Next: ${activeRoute.steps[guidanceStep].instruction}` : 'Following your location') : trackingState === 'waiting' ? 'Finding your location…' : 'Follow your location'}</strong>
                <span>{trackingError || (trackingState === 'active' ? (guidanceNote || 'Following your phone') : 'GPS sent to routing service on reroute · keep page open')}</span>
              </div>
              <button type="button" className={`nav-tracking__button ${trackingState !== 'idle' ? 'is-stop' : ''}`} onClick={trackingState !== 'idle' ? stopTracking : startTracking} disabled={trackingState === 'idle' && !activeRoute}>
                {trackingState !== 'idle' ? 'Stop' : 'Start'}
              </button>
            </div>
          ) : null}
          {activeRoute ? <button type="button" className="discover-entry" onClick={handleExplore}><span aria-hidden="true">✦</span><span><strong>Explore along your route</strong><small>Find cafés, food, fuel & more</small></span><span aria-hidden="true">→</span></button> : null}
          <div id="route-planner-content" className="nav-sheet-content">
          <header className="nav-panel__head">
            <span className="nav-panel__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="12" cy="12" r="8.5" />
                <path d="M3.5 12h17M12 3.5c3 3.2 3 13.8 0 17M12 3.5c-3 3.2-3 13.8 0 17" />
              </svg>
            </span>
            <h2 className="nav-panel__title">Routes</h2>

          </header>

          {/* search box */}
          <div className="nav-panel__search">
            <span className="nav-page__search-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                <circle cx="11" cy="11" r="7" />
                <path d="m16.5 16.5 4 4" />
              </svg>
            </span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search the ${targetLabel.toLowerCase()}…`}
              aria-label={`Search for a ${targetLabel.toLowerCase()}`}
            />
            {searching ? <span className="nav-page__search-state">Searching…</span> : null}
            {showSuggestions ? (
              <ul className="nm-suggestions" aria-label="Place search results">
                {searchError ? <li className="nm-suggestions__error" role="alert">{searchError} <button type="button" className="link-button" onClick={() => setSearchAttempt((attempt) => attempt + 1)}>Try again</button></li> : null}
                {suggestions.map((place) => (
                  <li key={place.id}>
                    <button type="button" onClick={() => pickSuggestion(place)}>
                      <strong>{place.name}</strong>
                      <span>{place.address}</span>
                    </button>
                  </li>
                ))}
                {!searching && !searchError && searchComplete && suggestions.length === 0 ? (
                  <li className="nm-suggestions__empty">
                    No place found. Try a bigger name, like “Uppal, Hyderabad”.
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>

          {/* start + destination */}
          <div className="nav-endpoints">
            <div
              className={`nav-endpoint ${activeField === 'origin' ? 'is-active' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => focusField('origin')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  focusField('origin')
                }
              }}
            >
              <span className="nav-endpoint__dot nav-endpoint__dot--start" aria-hidden="true" />
              <span className="nav-endpoint__text">
                <span>From</span>
                <strong>{fieldValue('origin') || 'Choose a starting point'}</strong>
              </span>
              {origin ? (
                <button
                  type="button"
                  className="nav-endpoint__clear"
                  aria-label="Clear the starting point"
                  onClick={(event) => {
                    event.stopPropagation()
                    clearField('origin')
                  }}
                >
                  ✕
                </button>
              ) : null}
            </div>

            <button type="button" className="nav-endpoints__swap" onClick={swapEnds} aria-label="Swap start and destination">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true">
                <path d="M7 16V4m0 0L3 8m4-4 4 4"/><path d="M17 8v12m0 0 4-4m-4 4-4-4"/>
              </svg>
            </button>

            <div
              className={`nav-endpoint ${activeField === 'destination' ? 'is-active' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => focusField('destination')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  focusField('destination')
                }
              }}
            >
              <span className="nav-endpoint__dot nav-endpoint__dot--end" aria-hidden="true" />
              <span className="nav-endpoint__text">
                <span>To</span>
                <strong>{fieldValue('destination') || 'Choose a destination'}</strong>
              </span>
              {destination ? (
                <button
                  type="button"
                  className="nav-endpoint__clear"
                  aria-label="Clear the destination"
                  onClick={(event) => {
                    event.stopPropagation()
                    clearField('destination')
                  }}
                >
                  ✕
                </button>
              ) : null}
            </div>
          </div>

          <div className="nav-modes" role="group" aria-label="Travel mode">
            {TRAVEL_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-mode ${mode === item.id ? 'is-active' : ''}`}
                disabled={item.disabled}
                title={item.note || item.label}
                onClick={() => setMode(item.id)}
                aria-pressed={mode === item.id}
              >
                {MODE_SVGS[item.id]} {item.label}
              </button>
            ))}
          </div>

          <button type="button" className="nav-locate-row" onClick={() => handleLocate(true)} disabled={locating}>
            {locating ? 'Finding you…' : 'Use my current location'}
          </button>
          {userLocation ? (
            <button type="button" className="link-button nav-locate-link" onClick={useMyLocationAsStart}>
              Use my location as the start
            </button>
          ) : null}
          {locationError ? <p className="nm-note nm-note--warn">{locationError}</p> : null}

          <div className="nav-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={panelView === 'routes'}
              className={panelView === 'routes' ? 'is-active' : ''}
              onClick={() => setPanelView('routes')}
            >
              Routes <span>{routes.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panelView === 'directions'}
              className={panelView === 'directions' ? 'is-active' : ''}
              onClick={() => setPanelView('directions')}
            >
              Directions
            </button>
          </div>

          {panelView === 'routes' ? (
            <div className="nav-route-list">
              {routes.length ? <p className="nav-note">Estimated times use no live traffic; routes may not be the fastest in current conditions.</p> : null}
              {routeLoading ? <p className="nav-note">Finding the best road route…</p> : null}
              {!routeLoading && routeError ? <p className="nm-note nm-note--warn">{routeError}</p> : null}
              {!routeLoading && !routeError && routes.length === 0 ? (
                <div className="nav-empty">
                  <strong>No route yet</strong>
                  <p>Search for a start and a destination above.</p>
                </div>
              ) : null}

              {routes.map((route, index) => {
                const isOpen = Boolean(activeRoute && route.id === activeRoute.id)
                return (
                  <article key={route.id} className={`route-card ${isOpen ? 'is-open' : ''}`}>
                    <div className="route-card__top">
                      <div className="route-card__names">
                        <strong className="route-card__title">
                          {origin?.name || 'Start'} → {destination?.name || 'Destination'}
                        </strong>
                      </div>
                      <span className={`route-card__chip route-card__chip--${index === 0 ? 'fast' : 'alt'}`}>
                        {index === 0 ? 'QUICKEST EST.' : 'ALTERNATE'}
                      </span>
                    </div>

                    {isOpen ? (
                      <>
                        <span className="route-card__pill">
                          {activeMode?.label} · {formatDuration(route.durationMin)}
                        </span>

                        <div className="route-card__meta">
                          <div>
                            <span>Distance</span>
                            <strong>{formatKm(route.distanceKm)}</strong>
                          </div>
                          <div>
                            <span>Est. time</span>
                            <strong>{formatDuration(route.durationMin)}</strong>
                          </div>
                          <div>
                            <span>Mode</span>
                            <strong>{activeMode?.label}</strong>
                          </div>
                          <div>
                            <span>Stops</span>
                            <strong>{stops.length}</strong>
                          </div>
                        </div>

                        <div className="route-card__extra">
                          <span className="route-card__avatar" aria-hidden="true">
                            🧭
                          </span>
                          <span className="route-card__extra-text">
                            <span>{trackingState === 'active' ? 'Next instruction' : 'First turn'}</span>
                            <strong>{trackingState === 'active' ? (activeRoute?.steps?.[guidanceStep]?.instruction || 'Directions unavailable') : firstStep ? firstStep.instruction : 'Start on the road'}</strong>
                          </span>
                          <button
                            type="button"
                            className="route-card__icon"
                            onClick={handleExplore}
                            title="Explore places along this route"
                            aria-label="Explore places along this route"
                          >
                            🔍
                          </button>
                        </div>

                        <button
                          type="button"
                          className="route-card__foot"
                          onClick={() => setPanelView('directions')}
                        >
                          Turn-by-turn directions <span aria-hidden="true">▾</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="route-card__expand"
                        onClick={() => setSelectedRouteId(route.id)}
                      >
                        {formatDuration(route.durationMin)} · {formatKm(route.distanceKm)}{routes[0] ? ` · ${Math.max(0, route.durationMin - routes[0].durationMin)} min vs fastest` : ''}
                      </button>
                    )}
                  </article>
                )
              })}

              {stops.length ? (
                <div className="nav-stops">
                  <span className="nav-stops__label">Stops ({stops.length})</span>
                  <div className="nav-stops__list">
                    {stops.map((stop) => (
                      <span key={stop.id} className="nav-stop">
                        {stop.name}
                        <button
                          type="button"
                          onClick={() => handleRemoveStop(stop.id)}
                          aria-label={`Remove ${stop.name}`}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="nav-directions">
              {activeRoute ? (
                <>
                  <div className="nav-directions__head">
                    <strong>
                      {formatDuration(activeRoute.durationMin)} · {formatKm(activeRoute.distanceKm)}
                    </strong>
                    <span>
                      {activeRoute.steps.length} steps · {activeMode?.label}
                    </span>
                  </div>

                  <ol className="nm-steps">
                    {visibleSteps.map((step, index) => (
                      <li key={`${step.instruction}-${index}`}>
                        <span className="nm-steps__icon" aria-hidden="true">
                          {step.type === 1 ? '🟢' : step.type === 4 ? '🏁' : '➡️'}
                        </span>
                        <span className="nm-steps__text">
                          <strong>{step.instruction}</strong>
                          <small>
                            {step.distanceKm ? `${step.distanceKm.toFixed(1)} km` : ''}
                            {step.street ? ` · ${step.street}` : ''}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ol>

                  {activeRoute.steps.length > 6 ? (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => setShowAllSteps((value) => !value)}
                    >
                      {showAllSteps ? 'Show fewer steps' : `Show all ${activeRoute.steps.length} steps`}
                    </button>
                  ) : null}
                </>
              ) : (
                <div className="nav-empty">
                  <strong>No directions yet</strong>
                  <p>Choose a route first, then its steps appear here.</p>
                </div>
              )}
            </div>
          )}

          </div>
        </aside>
      </div>
    </div>
  )
}
