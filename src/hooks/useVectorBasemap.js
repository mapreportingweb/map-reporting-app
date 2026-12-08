import { useEffect, useState } from 'react'
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet'

// Register after the effect that creates the Leaflet map. Reload the basemap
// independently so a retry preserves the viewport, pins and route overlays.
export default function useVectorBasemap(mapRef, style, attribution) {
  const [attempt, setAttempt] = useState(0)
  const [mapStatus, setMapStatus] = useState('loading')

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    let layer
    let vector
    let ready = false
    let timer

    function markReady() {
      ready = true
      clearTimeout(timer)
      setMapStatus('ready')
    }

    function reportError() {
      if (!ready) setMapStatus('unavailable')
    }

    setMapStatus('loading')
    try {
      layer = maplibreGL({ style, attribution, interactive: false })
      layer.addTo(map)
      vector = layer.getMaplibreMap()
      vector.on('load', markReady)
      vector.on('error', reportError)
      timer = setTimeout(reportError, 10000)
    } catch {
      reportError()
    }

    return () => {
      clearTimeout(timer)
      vector?.off('load', markReady)
      vector?.off('error', reportError)
      if (layer && map.hasLayer(layer)) {
        try {
          map.removeLayer(layer)
        } catch {
          // A layer that failed during initialization may be partly mounted.
        }
      }
    }
  }, [mapRef, style, attribution, attempt])

  return { mapStatus, retryMap: () => setAttempt((previous) => previous + 1) }
}
