import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import MapView from '../components/MapView.jsx'
import ReportForm from '../components/ReportForm.jsx'
import { StatusBadge, TypeBadge } from '../components/Badge.jsx'
import useReports from '../hooks/useReports.js'
import { getBrowserLocation, formatDistance } from '../utils/geo.js'

// ---------------------------------------------------------------------------
// REPORT PAGE  (Step 3 of the plan - "Report Form" page)
//
// This page is the "glue". It does exactly three things:
//   1. keeps the location that the MAP gave us  (selectedLocation)
//   2. puts the map and the form side by side on the screen
//   3. when the form is submitted, saves it through useReports -> services/api.js
//
// NOTE: this page contains NO Google Maps code and NO Firebase code.
// The map comes from MapView (Maps Team) and the saving comes from api.js
// (Backend Team). We only connect them.
// ---------------------------------------------------------------------------
export default function ReportPage() {
  const navigate = useNavigate()
  const { addReport, reports } = useReports()

  const [selectedLocation, setSelectedLocation] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [lastSubmitted, setLastSubmitted] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locationNote, setLocationNote] = useState('')
  const [manualLat, setManualLat] = useState('')
  const [manualLng, setManualLng] = useState('')
  const [manualError, setManualError] = useState('')

  /** The map calls this with (lat, lng) — this is the Maps Team contract. */
  function handleMapClick(lat, lng) {
    setSelectedLocation({ lat, lng })
    setLocationNote('') // the user placed this by hand, so drop the GPS note
    setErrorMessage('')
  }

  /**
   * "📍 Use my current location" on the form calls this.
   *
   * The browser asks the user for permission, then hands back coordinates.
   * Those go into exactly the same selectedLocation state the map fills in,
   * so nothing downstream needs to know where the pin came from.
   */
  async function handleUseMyLocation() {
    setLocating(true)
    setErrorMessage('')
    setLocationNote('')

    try {
      const position = await getBrowserLocation()
      setSelectedLocation({ lat: position.lat, lng: position.lng })
      setLocationNote(
        position.accuracy
          ? `📍 Found you — accurate to about ${formatDistance(position.accuracy / 1000)}. Drag the map if the pin looks wrong.`
          : '📍 Found you. Drag the map if the pin looks wrong.',
      )
    } catch (error) {
      setErrorMessage(error?.message || 'Could not get your location.')
    } finally {
      setLocating(false)
    }
  }

  /** The form calls this with all the field values. */
  async function handleSubmit(values) {
    try {
      setSubmitting(true)
      setErrorMessage('')

      // values already contains lat and lng, put there by the form from
      // the location we got from the map.
      const saved = await addReport(values)

      setLastSubmitted(saved)
      setSubmitting(false)

      // Show the new report's own page, the same as clicking a pin.
      navigate(`/reports/${saved.id}`, { state: saved.photoWarning ? { photoWarning: saved.photoWarning } : null })
    } catch (error) {
      setSubmitting(false)
      setErrorMessage(error?.message || 'Could not save your report. Please try again.')
    }
  }

  return (
    <section className="container page design-page">
      <PageHeader
        eyebrow="Add to the map"
        title="Create a Report"
        subtitle="Click the exact spot on the map, describe what is happening, add a photo if you have one, then submit."
      />

      <div className="report-layout">
        {/* ------------- LEFT: the map used for choosing a location ------------- */}
        <div className="report-layout__map">
          <div className="card__title-row">
            <h2 className="card__title">1. Pick the location</h2>
            {selectedLocation ? <span className="pill pill--live">Pin placed</span> : <span className="pill">Not selected</span>}
          </div>

          <MapView
            reports={[]}                          /* no existing pins here, so the new pin is clear */
            selectedLocation={selectedLocation}    /* the Maps Team draws this pin */
            onMapClick={handleMapClick}            /* the Maps Team gives us lat/lng back */
            height="420px"
          />

          <details className="manual-coordinates"><summary>Enter coordinates instead</summary><p>Enter latitude and longitude, then check the pin on the map.</p><div><label>Latitude <input type="number" step="any" value={manualLat} onChange={e=>setManualLat(e.target.value)} /></label><label>Longitude <input type="number" step="any" value={manualLng} onChange={e=>setManualLng(e.target.value)} /></label><button type="button" className="btn btn--outline" onClick={()=>{const lat=Number(manualLat),lng=Number(manualLng);if(!manualLat.trim()||!manualLng.trim()||!Number.isFinite(lat)||!Number.isFinite(lng)||lat < -90||lat > 90||lng < -180||lng > 180){setManualError('Enter a valid latitude and longitude.');return}setManualError('');handleMapClick(lat,lng)}}>Place pin</button></div>{manualError && <p role="alert">{manualError}</p>}</details>

          <div className="location-readout">
            {selectedLocation ? (
              <>
                <span className="pill pill--live">📍 Location selected</span>
                <span>Check the pin on the map before submitting.</span>
              </>
            ) : (
              <p className="muted">
                Tap or click the map above to select the location for your report.
              </p>
            )}
          </div>
        </div>

        {/* ------------- RIGHT: the form ------------- */}
        <div className="report-layout__form">
          <div className="card">
            <h2 className="card__title">2. Describe it</h2>
            <ReportForm
              onSubmit={handleSubmit}
              submitting={submitting}
              location={selectedLocation}
              onClearLocation={() => {
                setSelectedLocation(null)
                setLocationNote('')
              }}
              onUseMyLocation={handleUseMyLocation}
              locating={locating}
              locationNote={locationNote}
              errorMessage={errorMessage}
              existingReports={reports}
            />
          </div>

          {lastSubmitted ? (
            <div className="card success-card">
              <h3 className="card__title">✅ Report submitted</h3>
              <p>It was saved with these details:</p>
              <ul className="success-card__list">
                <li>
                  <strong>{lastSubmitted.title}</strong>
                </li>
                <li>
                  <TypeBadge type={lastSubmitted.type} /> <StatusBadge status={lastSubmitted.status} />
                </li>
                <li>
                  Location saved on the map
                </li>
              </ul>
            </div>
          ) : null}

          <div className="card tips-card">
            <h3 className="card__title">Tips for a good report</h3>
            <ul className="tips-card__list">
              <li>Put the pin on the exact spot, not the whole street.</li>
              <li>Say what someone walking past should look for.</li>
              <li>A photo from the spot helps the concerned team a lot.</li>
              <li>Do not post personal details of other people.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
