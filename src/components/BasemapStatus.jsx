export default function BasemapStatus({ mapStatus, retryMap, fallback }) {
  if (mapStatus === 'ready') return null

  return (
    <div className="basemap-status">
      <p role="status">
        {mapStatus === 'loading' ? 'Loading map background…' : 'Map background could not load.'}
      </p>
      {mapStatus === 'unavailable' && (
        <>
          <p>{fallback}</p>
          <button type="button" className="btn btn--outline btn--small" onClick={retryMap}>Retry map</button>
        </>
      )}
    </div>
  )
}
