import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MAX_PHOTO_MB, REPORT_TYPES } from '../utils/constants.js'
import usePhotoPreview from '../hooks/usePhotoPreview.js'
import { distanceKm } from '../utils/geo.js'

// ---------------------------------------------------------------------------
// ReportForm  --  Step 3/4 of the plan: the form users fill in.
//
// Props:
//   onSubmit(values)        -> parent saves it through services/api.js
//   submitting (boolean)    -> shows "Submitting…" on the button
//   location ({lat,lng}|null) -> comes from the MAP component (Step 5)
//   onClearLocation()       -> "change location" button
//   errorMessage (string)   -> shown in a red box
//
// IMPORTANT: this form NEVER tries to find the location itself. It only reads
// the lat/lng that the map component handed to the page. That is the deal
// between the Frontend Team and the Maps Team.
// ---------------------------------------------------------------------------
export default function ReportForm({
  onSubmit,
  submitting = false,
  location = null,
  onClearLocation,
  onUseMyLocation,
  locating = false,
  locationNote = '',
  errorMessage = '',
  submitLabel = 'Submit Report',
  initialValues = null,
  draftText = null,
  onDraftTextChange,
  photo,
  onPhotoChange,
  existingReports = [],
}) {
  // `initialValues` lets the SAME form be reused for editing an existing
  // report: the details page passes the report's current text and we start
  // with those boxes filled in instead of empty.
  const [values, setValues] = useState({
    title: initialValues?.title || draftText?.title || '',
    type: initialValues?.type || draftText?.type || 'Complaint',
    description: initialValues?.description || draftText?.description || '',
    locationName: initialValues?.locationName || '',
    reportedBy: initialValues?.reportedBy || '',
  })
  const [localPhoto, setLocalPhoto] = useState(null)
  const photoFile = onPhotoChange ? photo : localPhoto
  const setPhotoFile = onPhotoChange || setLocalPhoto
  const photoPreview = usePhotoPreview(photoFile)
  const [errors, setErrors] = useState({})

  const photoInputRef = useRef(null)
  const { title, type, description } = values
  useEffect(() => {
    onDraftTextChange?.({ title, type, description })
  }, [title, type, description, onDraftTextChange])

  // ---------------------------------------------------------------------------
  // DUPLICATE WARNING
  // If somebody has already reported the same KIND of problem at almost the
  // same spot, we point it out. It is only a suggestion - the report is
  // still sent, because sometimes two people really do see two problems.
  // ---------------------------------------------------------------------------
  const duplicates = useMemo(() => {
    if (!location || !Array.isArray(existingReports)) return []

    return existingReports
      .filter((report) => report.id !== initialValues?.id)
      .filter((report) => report.type === values.type)
      .filter((report) => report.status !== 'Resolved')
      .map((report) => ({
        ...report,
        distanceKm: distanceKm(location.lat, location.lng, report.lat, report.lng),
      }))
      .filter((report) => report.distanceKm <= 0.15)
      .slice(0, 3)
  }, [existingReports, location, values.type, initialValues])
  const mapSectionRef = useRef(null)

  function update(field, value) {
    setValues((previous) => ({ ...previous, [field]: value }))
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setPhotoFile(file)
  }

  function removePhoto() {
    setPhotoFile(null)
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  /** Small validation so we never send an empty report to the backend. */
  function validate() {
    const next = {}
    if (!values.title.trim()) next.title = 'Please write a short title.'
    if (values.description.trim().length < 10) next.description = 'Please describe it in at least 10 characters.'
    if (!location) next.location = 'Please pick the exact spot on the map.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!validate()) {
      requestAnimationFrame(() => document.querySelector('.report-form [aria-invalid="true"]')?.focus())
      return
    }

    await onSubmit({
      title: values.title,
      type: values.type,
      description: values.description,
      locationName: values.locationName,
      reportedBy: values.reportedBy,
      lat: location.lat, // <-- from the map
      lng: location.lng, // <-- from the map
      photoFile,
    })
  }

  return (
    <form className="report-form" onSubmit={handleSubmit} noValidate>
      {errorMessage ? <p className="alert alert--error" role="alert">{errorMessage}</p> : null}

      {/* 1. Report type */}
      <div className="field">
        <label htmlFor="report-type">Report Type</label>
        <select id="report-type" value={values.type} onChange={(event) => update('type', event.target.value)}>
          {REPORT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {/* 2. Title */}
      <div className="field">
        <label htmlFor="report-title">Title</label>
        <input
          id="report-title"
          type="text"
          maxLength={80}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "report-title-error" : undefined}
          placeholder="e.g. Broken road near college gate"
          value={values.title}
          onChange={(event) => update('title', event.target.value)}
        />
        {errors.title ? <span id="report-title-error" className="field__error">{errors.title}</span> : null}
      </div>

      {/* 3. Description */}
      <div className="field">
        <label htmlFor="report-description">Description</label>
        <textarea
          id="report-description"
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? "report-description-error" : undefined}
          rows={5}
          maxLength={600}
          placeholder="What is happening? Add any detail that will help others understand."
          value={values.description}
          onChange={(event) => update('description', event.target.value)}
        />
        <div className="field__row">
          {errors.description ? <span id="report-description-error" className="field__error">{errors.description}</span> : <span />}
          <span className="field__hint">{values.description.length}/600</span>
        </div>
      </div>

      {/* 4. Photo (Step 7) */}
      <div className="field">
        <label htmlFor="report-photo">Photo (optional)</label>
        <div className="photo-input">
          {photoPreview ? (
            <div className="photo-preview-wrap">
              <img src={photoPreview} alt="Preview of the photo you chose" className="photo-preview" />
              <button type="button" className="btn btn--ghost btn--small photo-remove-btn" onClick={removePhoto}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="13" height="13" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
                Remove photo
              </button>
            </div>
          ) : (
            <label className="photo-upload-area" htmlFor="report-photo">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28" aria-hidden="true">
                <polyline points="16 16 12 12 8 16" />
                <line x1="12" y1="12" x2="12" y2="21" />
                <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
              </svg>
              <span>Click to choose a photo</span>
              <small>Up to {MAX_PHOTO_MB} MB · jpg or png</small>
              <input
                id="report-photo"
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handlePhotoChange}
              />
            </label>
          )}
        </div>
      </div>

      {/* 5. Location -- comes from the map, or from the browser's own GPS */}
      <div className="field" ref={mapSectionRef} tabIndex={errors.location ? -1 : undefined} aria-invalid={Boolean(errors.location)} aria-describedby={errors.location ? "report-location-error" : undefined}>
        <span className="report-location-label">Location</span>
        <div className={`location-box ${location ? 'is-set' : ''}`}>
          {location ? (
            <>
              <p className="location-box__coords">
                <strong>Pin placed</strong>
                <span>Check the map to make sure it’s in the right place.</span>
              </p>
              <button type="button" className="btn btn--ghost btn--small" onClick={onClearLocation}>
                Choose a different point
              </button>
            </>
          ) : (
            <p className="location-box__empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" aria-hidden="true" style={{flexShrink:0,marginTop:'2px'}}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              Click a point on the map to set the exact location
              {onUseMyLocation ? ' — or use your current position:' : '.'}
            </p>
          )}

          {/* The GPS button. It only appears if the page gave us a handler,
              so this form still works without it. */}
          {onUseMyLocation ? (
            <button
              type="button"
              className="btn btn--outline btn--small geo-button"
              onClick={onUseMyLocation}
              disabled={locating}
            >
              {locating ? '📍 Finding you…' : '📍 Use my current location'}
            </button>
          ) : null}

          {locationNote ? <p className="geo-note">{locationNote}</p> : null}
        </div>
        {errors.location ? <span id="report-location-error" className="field__error">{errors.location}</span> : null}
      </div>

      {/* 6. Extra fields */}
      <div className="field-grid">
        <div className="field">
          <label htmlFor="report-place">Place name (optional)</label>
          <input
            id="report-place"
            type="text"
            placeholder="e.g. College Main Gate, Gachibowli"
            value={values.locationName}
            onChange={(event) => update('locationName', event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="report-by">Your name (optional)</label>
          <input
            id="report-by"
            type="text"
            placeholder="Leave blank to stay anonymous"
            value={values.reportedBy}
            onChange={(event) => update('reportedBy', event.target.value)}
          />
        </div>
      </div>

      {duplicates.length ? (
        <div className="duplicate-warning">
          <strong>⚠️ This may already have been reported</strong>
          <p className="duplicate-warning__lead">
            These are the same kind of {values.type.toLowerCase()} report within 150 m of your pin:
          </p>
          <ul>
            {duplicates.map((report) => (
              <li key={report.id}>
                <Link to={`/reports/${report.id}`}>{report.title}</Link>
                <small>
                  {report.locationName || 'Unknown place'} ·{' '}
                  {Math.round(report.distanceKm * 1000)} m away · {report.status}
                </small>
              </li>
            ))}
          </ul>
          <p className="duplicate-warning__note">
            You can still send your report if it describes a different issue.
          </p>
        </div>
      ) : null}

      <div className="report-form__actions">
        <button type="submit" className="btn btn--primary btn--large" disabled={submitting}>
          {submitting ? 'Submitting…' : submitLabel}
        </button>
        <p className="field__hint">
          Your report and its pinned location can be seen by other visitors.
        </p>
      </div>
    </form>
  )
}
