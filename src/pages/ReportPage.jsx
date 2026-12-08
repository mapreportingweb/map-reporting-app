import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import MapView from '../components/MapView.jsx'
import ReportForm from '../components/ReportForm.jsx'
import usePhotoPreview from '../hooks/usePhotoPreview.js'
import { REPORT_TYPES } from '../utils/constants.js'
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
const DRAFT_KEY = 'map-report.compose-text'

function readDraftText() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY))
    if (typeof saved?.title === 'string' && typeof saved?.description === 'string') {
      return { title: saved.title, description: saved.description, type: REPORT_TYPES.find((item) => item === saved.type) }
    }
  } catch {
    // The form also works when browser storage is unavailable.
  }
  return null
}

function saveDraftText(text) {
  try {
    if (text?.title || text?.description) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(text))
    else sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Draft persistence is optional.
  }
}

export default function ReportPage() {
  const navigate = useNavigate()
  const { addReport, reports } = useReports()

  const [selectedLocation, setSelectedLocation] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [step, setStep] = useState('location')
  const [draft, setDraft] = useState(null)
  const [restoredText] = useState(readDraftText)
  const [photoFile, setPhotoFile] = useState(null)
  const photoPreview = usePhotoPreview(step === 'review' ? photoFile : null)
  const detailsTitle = useRef(null)
  const locationTitle = useRef(null)
  const reviewTitle = useRef(null)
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

  function placeManualPin() {
    const lat = Number(manualLat)
    const lng = Number(manualLng)
    if (!manualLat.trim() || !manualLng.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setManualError('Enter a valid latitude and longitude.')
      return
    }
    setManualError('')
    handleMapClick(lat, lng)
  }

  function openStep(next, heading) {
    setStep(next)
    setErrorMessage('')
    requestAnimationFrame(() => heading.current?.focus())
  }

  function reviewReport(values) {
    setDraft(values)
    openStep('review', reviewTitle)
  }

  async function handleSubmit() {
    if (!draft || submitting) return
    try {
      setSubmitting(true)
      setErrorMessage('')

      const saved = await addReport({ ...draft, photoFile })
      saveDraftText(null)
      setSubmitting(false)

      // Show the new report's own page, the same as clicking a pin.
      navigate(`/reports/${saved.id}`, { state: saved.photoWarning ? { photoWarning: saved.photoWarning } : null })
    } catch (error) {
      setSubmitting(false)
      setErrorMessage(error?.message || 'Could not save your report. Please try again.')
    }
  }

  return (
    <section className="container page design-page create-report compact-page">
      <PageHeader
        title="Create a Report"
        subtitle="Pick the spot, describe what happened, and review your report before posting."
      />

      {restoredText && <p className="draft-restored" role="status">Draft text restored. Choose the location and reattach any photo.</p>}
      <ol className="report-steps" aria-label="Report progress">
        {['Location', 'Details', 'Review'].map((label, index) => (
          <li key={label} aria-current={step === label.toLowerCase() ? 'step' : undefined}>
            <span aria-hidden="true">{index + 1}</span>{label}
          </li>
        ))}
      </ol>

      <div className="report-layout" data-step={step} hidden={step === 'review'}>
        {/* ------------- LEFT: the map used for choosing a location ------------- */}
        <div className="report-layout__map">
          <div className="card__title-row">
            <h2 className="card__title" ref={locationTitle} tabIndex={-1}>Pick the location</h2>
            {selectedLocation ? <span className="pill pill--live">Pin placed</span> : <span className="pill">Not selected</span>}
          </div>

          <MapView
            reports={[]}                          /* no existing pins here, so the new pin is clear */
            selectedLocation={selectedLocation}    /* the Maps Team draws this pin */
            onMapClick={handleMapClick}            /* the Maps Team gives us lat/lng back */
            height="clamp(220px, 42svh, 420px)"
            showLegend={false}
          />

          <details className="manual-coordinates">
            <summary>Enter coordinates instead</summary>
            <p>Enter latitude and longitude, then check the pin on the map.</p>
            <div>
              <label>Latitude <input type="number" step="any" value={manualLat} onChange={(event) => setManualLat(event.target.value)} /></label>
              <label>Longitude <input type="number" step="any" value={manualLng} onChange={(event) => setManualLng(event.target.value)} /></label>
              <button type="button" className="btn btn--outline" onClick={placeManualPin}>Place pin</button>
            </div>
            {manualError && <p role="alert">{manualError}</p>}
          </details>

          <div className="location-readout">
            {selectedLocation ? (
              <>
                <span className="pill pill--live">📍 Location selected</span>
                <span>Check the pin on the map before submitting.</span>
              </>
            ) : (
              <p className="muted">
                Tap the map to place the report pin.
              </p>
            )}
          </div>
          <div className="report-location-actions">
            {!selectedLocation && <button type="button" className="btn btn--outline" onClick={handleUseMyLocation} disabled={locating}>
              {locating ? 'Finding location…' : 'Use my location'}
            </button>}
            <button type="button" className="btn btn--primary" disabled={!selectedLocation || locating}
              onClick={() => openStep('details', detailsTitle)}>Continue to details</button>
            {locationNote && <p className="geo-note" role="status">{locationNote}</p>}
            {errorMessage && <p className="alert alert--error" role="alert">{errorMessage}</p>}
          </div>
        </div>

        {/* ------------- RIGHT: the form ------------- */}
        <div className="report-layout__form">
          <div className="card">
            <h2 className="card__title" ref={detailsTitle} tabIndex={-1}>Describe it</h2>
            <button type="button" className="btn btn--ghost report-back-location"
              onClick={() => openStep('location', locationTitle)}>← Change location</button>
            <ReportForm
              onSubmit={reviewReport}
              draftText={restoredText}
              onDraftTextChange={saveDraftText}
              photo={photoFile}
              onPhotoChange={setPhotoFile}
              submitLabel="Review report"
              submitting={submitting}
              location={selectedLocation}
              onClearLocation={() => {
                setSelectedLocation(null)
                setLocationNote('')
                openStep('location', locationTitle)
              }}
              onUseMyLocation={handleUseMyLocation}
              locating={locating}
              locationNote={locationNote}
              errorMessage={errorMessage}
              existingReports={reports}
            />
          </div>

          <div className="card tips-card">
            <h3 className="card__title">Tips for a good report</h3>
            <ul className="tips-card__list">
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true" className="tips-card__icon"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                Put the pin on the exact spot, not the whole street.
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true" className="tips-card__icon"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                Say what someone walking past should look for.
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true" className="tips-card__icon"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                A photo from the spot helps the concerned team a lot.
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true" className="tips-card__icon"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Do not post personal details of other people.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {step === 'review' && draft && (
        <section className="card report-review" aria-labelledby="report-review-title">
          <h2 id="report-review-title" ref={reviewTitle} tabIndex={-1}>Review your report</h2>
          <p className="pill">{draft.type}</p>
          <h3>{draft.title}</h3>
          <p className="report-review__description">{draft.description}</p>
          <dl className="report-review__facts">
            <dt>Pinned location</dt>
            <dd>{draft.locationName && <>{draft.locationName} · </>}{draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}</dd>
            <dt>Reported by</dt>
            <dd>{draft.reportedBy?.trim() || 'Anonymous'}</dd>
            <dt>Photo</dt>
            <dd>{photoFile?.name || 'No photo attached'}</dd>
          </dl>
          <div className="report-review__photo">
            {photoPreview && <img src={photoPreview} alt="Photo attached to this report" />}
            <label className="report-review__photo-picker">
              {photoFile ? 'Replace photo' : 'Add photo'}
              <input type="file" accept="image/jpeg,image/png" disabled={submitting}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) setPhotoFile(file)
                  event.target.value = ''
                }} />
            </label>
            {photoFile && <button type="button" className="btn btn--ghost" disabled={submitting}
              onClick={() => setPhotoFile(null)}>Remove photo</button>}
          </div>
          <p className="muted">Your report and its pinned location can be seen by other visitors.</p>
          {errorMessage && <p className="alert alert--error" role="alert">{errorMessage}</p>}
          <div className="report-review__actions">
            <button type="button" className="btn btn--primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit report'}
            </button>
            <button type="button" className="btn btn--outline" disabled={submitting}
              onClick={() => openStep('details', detailsTitle)}>Edit details</button>
          </div>
        </section>
      )}
    </section>
  )
}
