import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom'
import Loader from '../components/Loader.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MiniMap from '../components/MiniMap.jsx'
import MapView from '../components/MapView.jsx'
import ReportCard from '../components/ReportCard.jsx'
import ReportForm from '../components/ReportForm.jsx'
import { StatusBadge, TypeBadge } from '../components/Badge.jsx'
import { isDemoMode } from '../services/firebase.js'
import useAuth from '../hooks/useAuth.js'
import {
  isReportOwner,
  canModerate,
  deleteReport,
  getReportById,
  getReports,
  setReportStatus,
  updateReport,
  getReportConfirmationCount,
  hasConfirmedReport,
  toggleReportConfirmation,
  toggleFollowReport,
  retryReportPhoto,
  isFollowingReport,
} from '../services/api.js'
import { REPORT_STATUSES } from '../utils/constants.js'
import { formatDateTime } from '../utils/mapMath.js'

// ---------------------------------------------------------------------------
// REPORT DETAILS PAGE  (Step 3 of the plan)
//
// useParams() reads the ":id" part of the URL /reports/r-1003  ->  "r-1003".
// The page then asks the backend for that one report.
// ---------------------------------------------------------------------------
export default function ReportDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const routeLocation = useLocation()
  const listQuery = routeLocation.state?.listQuery
  const reportsPath = typeof listQuery === 'string' ? { pathname: '/reports', search: listQuery } : '/reports'
  const [retryPhotoBusy, setRetryPhotoBusy] = useState(false)

  // Re-renders this page once we know which browser identity we are, so the
  // Edit / Delete buttons appear for the person who posted the report.
  useAuth()

  const [report, setReport] = useState(null)
  const [nearby, setNearby] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // --- editing ---
  const [editing, setEditing] = useState(false)
  const [editLocation, setEditLocation] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [shareMessage, setShareMessage] = useState('')
  const [shareFallbackUrl, setShareFallbackUrl] = useState('')

  // --- moderator ---
  const [moderating, setModerating] = useState(false)

  // --- neighbours: confirmations and following ---
  const [confirmCount, setConfirmCount] = useState(null)
  const [confirmedByMe, setConfirmedByMe] = useState(false)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [following, setFollowing] = useState(false)
  const [followBusy, setFollowBusy] = useState(false)
  const [neighbourLoadError, setNeighbourLoadError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      try {
        setLoading(true)
        setError('')

        const found = await getReportById(id)
        if (!active) return
        setReport(found)

        if (found) {
          // How many neighbours have confirmed it, and has this browser?
          setConfirmCount(null)
          setNeighbourLoadError('')
          const [count, mine, follow] = await Promise.allSettled([
            getReportConfirmationCount(found.id),
            hasConfirmedReport(found.id),
            isFollowingReport(found.id),
          ])
          if (!active) return
          setConfirmCount(count.status === 'fulfilled' ? count.value : null)
          setConfirmedByMe(mine.status === 'fulfilled' ? Boolean(mine.value) : false)
          setFollowing(follow.status === 'fulfilled' ? Boolean(follow.value) : false)
          const errors = [count, mine, follow].filter((result) => result.status === 'rejected')
          if (errors.length) setNeighbourLoadError(errors.map((result) => result.reason?.message || 'Could not load neighbour information.').join(' '))

          // "Nearby" = other reports within roughly 2 km of this one.
          // About 0.018 degrees of latitude is ~2 km.
          const all = await getReports()
          const close = all
            .filter((item) => item.id !== found.id)
            .filter(
              (item) =>
                Math.abs(item.lat - found.lat) < 0.018 && Math.abs(item.lng - found.lng) < 0.018,
            )
            .slice(0, 3)
          if (active) setNearby(close)
        }
      } catch (err) {
        if (active) setError(err?.message || 'Could not load this report.')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [id])

  /** Open the edit form, starting it at the report's current pin. */
  function startEditing() {
    setEditLocation({ lat: report.lat, lng: report.lng })
    setActionError('')
    setEditing(true)
  }

  /** Save the edits through api.js. */
  async function handleSaveEdits(values) {
    try {
      setSaving(true)
      setActionError('')
      const updated = await updateReport(report.id, {
        ...values,
        lat: editLocation?.lat ?? report.lat,
        lng: editLocation?.lng ?? report.lng,
      })
      setReport(updated)
      setEditing(false)
    } catch (err) {
      setActionError(err?.message || 'Could not save your changes.')
    } finally {
      setSaving(false)
    }
  }

  /** Delete, after asking. Deleting cannot be undone. */
  async function handleDelete() {
    const sure = window.confirm(
      `Delete "${report.title}"?\n\nThis removes the report and its pin for everyone. It cannot be undone.`,
    )
    if (!sure) return

    try {
      setSaving(true)
      setActionError('')
      await deleteReport(report.id)
      navigate(reportsPath)
    } catch (err) {
      setActionError(err?.message || 'Could not delete this report.')
      setSaving(false)
    }
  }

  /** Moderator: change the status. */
  async function handleStatusChange(nextStatus) {
    try {
      setModerating(true)
      setActionError('')
      const updated = await setReportStatus(report.id, nextStatus)
      setReport(updated)
    } catch (err) {
      setActionError(err?.message || 'Could not change the status.')
    } finally {
      setModerating(false)
    }
  }

  if (loading) {
    return (
      <section className="container page design-page">
        <Loader text="Loading report…" />
      </section>
    )
  }

  if (error) {
    return (
      <section className="container page design-page">
        <EmptyState icon="⚠️" title="Something went wrong" message={error} actionLabel="Back to reports" actionTo="/reports" />
      </section>
    )
  }

  if (!report) {
    return (
      <section className="container page design-page">
        <EmptyState
          icon="🔍"
          title="Report not found"
          message="This report may have been removed, or the link is wrong."
          actionLabel="See all reports"
          actionTo="/reports"
        />
      </section>
    )
  }

  // Who may do what. The rules enforce this for real - these flags only
  // decide which buttons to draw.
  const iAmOwner = isReportOwner(report)
  const canAttachPhoto = !isDemoMode && iAmOwner && !report.photoUrl && !report.photoReadWarning
  const photoWarning = !report.photoUrl ? routeLocation.state?.photoWarning : ''
  const iAmModerator = canModerate()
  const showEditControls = iAmOwner || iAmModerator

  /** "I saw this too" - confirm (or un-confirm) this report. */
  async function handleConfirm() {
    setConfirmBusy(true)
    setActionError('')
    try {
      const result = await toggleReportConfirmation(report.id)
      setConfirmedByMe(result.confirmed)
      setConfirmCount(result.count)
    } catch (err) {
      setActionError(err?.message || 'Could not confirm this report.')
    } finally {
      setConfirmBusy(false)
    }
  }

  /** Follow this report so it is easy to find again. */
  async function handleFollow() {
    setFollowBusy(true)
    setActionError('')
    try {
      const result = await toggleFollowReport(report.id)
      setFollowing(result.following)
    } catch (err) {
      setActionError(err?.message || 'Could not follow this report.')
    } finally {
      setFollowBusy(false)
    }
  }

  async function handleRetryPhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setRetryPhotoBusy(true)
    try {
      const photoUrl = await retryReportPhoto(report.id, file)
      setReport(previous => ({ ...previous, photoUrl }))
      setActionError('')
    } catch (error) {
      setActionError(error?.message || 'The photo could not be saved. Try again.')
    } finally {
      event.target.value = ''
      setRetryPhotoBusy(false)
    }
  }

  async function handleShare() {
    setShareMessage('')
    setShareFallbackUrl('')
    const url = new URL(window.location.href)
    url.hash = `/reports/${encodeURIComponent(report.id)}`
    const link = url.toString()

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: report.title, url: link })
        return
      } catch (error) {
        if (error?.name === 'AbortError') return
        // If the share sheet fails, try copying instead.
      }
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(link)
      setShareMessage('Report link copied.')
    } catch {
      setShareFallbackUrl(link)
      setShareMessage('Copy this link to share the report:')
    }
  }

  return (
    <section className="container page design-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to={reportsPath}>Reports</Link>
        <span aria-hidden="true">/</span>
        <span>{report.title}</span>
      </nav>

      <div className="details-layout">
        <article className="card details-main">
          {editing ? (
            /* ============ EDIT MODE ============ */
            <div className="edit-panel">
              <header className="details-main__head">
                <div className="report-card__badges">
                  <TypeBadge type={report.type} />
                  <StatusBadge status={report.status} />
                </div>
                <h1>Edit this report</h1>
                <p className="muted">
                  Change the words below, and click the map if the pin is in the wrong place.
                </p>
              </header>

              {actionError ? <p className="alert alert--error">{actionError}</p> : null}

              <MapView
                reports={[]}
                selectedLocation={editLocation}
                onMapClick={(lat, lng) => setEditLocation({ lat, lng })}
                height="300px"
                showLegend={false}
              />

              <ReportForm
                onSubmit={handleSaveEdits}
                submitting={saving}
                location={editLocation}
                onClearLocation={() => setEditLocation(null)}
                initialValues={report}
                submitLabel="Save changes"
                errorMessage=""
              />

              <div className="edit-panel__cancel">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setEditing(false)
                    setActionError('')
                  }}
                  disabled={saving}
                >
                  Cancel
                </button>
                <p className="field__hint">
                  The status and the original report date are not changed by an edit.
                </p>
              </div>
            </div>
          ) : (
          <>
          <header className="details-main__head">
            <div className="report-card__badges">
              <TypeBadge type={report.type} />
              <StatusBadge status={report.status} />
            </div>
            <h1>{report.title}</h1>
            <p className="muted">
              Reported {formatDateTime(report.reportedAt)}
              {report.updatedAt ? ` · edited ${formatDateTime(report.updatedAt)}` : ''}
            </p>
          </header>

          {actionError ? <p className="alert alert--error">{actionError}</p> : null}

          {report.photoReadWarning && <p className="alert alert--error" role="status">{report.photoReadWarning}</p>}
          {photoWarning && <p className="alert alert--error" role="alert">{photoWarning}</p>}
          {canAttachPhoto && (
            <div>
              <label>Choose a photo for this report <input type="file" accept="image/*" disabled={retryPhotoBusy} onChange={handleRetryPhoto} /></label>
              {retryPhotoBusy && <p role="status">Saving photo…</p>}
            </div>
          )}

          {/* ---------- You are the moderator: change the status ---------- */}
          {iAmModerator ? (
            <div className="moderator-bar">
              <span className="moderator-bar__label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                Moderator
              </span>
              <label htmlFor="moderate-status" className="sr-only">
                Change status
              </label>
              <select
                id="moderate-status"
                value={report.status}
                onChange={(event) => handleStatusChange(event.target.value)}
                disabled={moderating}
              >
                {REPORT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn--danger btn--small" onClick={handleDelete} disabled={saving}>
                Delete report
              </button>
            </div>
          ) : null}

          {/* ---------- You posted this report: edit it ---------- */}
          {!iAmModerator && iAmOwner ? (
            <div className="owner-bar">
              <span className="owner-bar__label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                You posted this report
              </span>
              <button type="button" className="btn btn--outline btn--small" onClick={startEditing} disabled={editing}>
                Edit report
              </button>
              <button type="button" className="btn btn--danger btn--small" onClick={handleDelete} disabled={saving}>
                Delete
              </button>
            </div>
          ) : null}

          {report.photoUrl ? (
            <img className="details-main__photo" src={report.photoUrl} alt={`Photo for ${report.title}`} />
          ) : null}

          <section className="details-section">
            <h2>Description</h2>
            <p className="details-text">{report.description}</p>
          </section>

          <section className="details-section">
            <h2>Location</h2>
            {/* The Maps Team's mini-map comes in here (see MiniMap.jsx) */}
            <MiniMap lat={report.lat} lng={report.lng} report={report} />
          </section>

          <section className="details-section">
            <h2>Progress</h2>
            {report.statusHistory && report.statusHistory.length ? (
              <ol className="timeline">
                {report.statusHistory.map((entry, index) => (
                  <li key={`${entry.at}-${index}`} className="timeline__item">
                    <span className="timeline__dot" aria-hidden="true" />
                    <div className="timeline__body">
                      <StatusBadge status={entry.status} />
                      <small>{formatDateTime(entry.at)}</small>
                      {entry.note ? <p>{entry.note}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">
                No progress has been recorded for this report yet.
              </p>
            )}
          </section>

          <section className="details-section">
            <h2>Neighbours</h2>
            <div className="confirm-box">
              {confirmCount === null ? (
                <p>Confirmation count is unavailable.</p>
              ) : (
                <p><strong>{confirmCount}</strong>{' '}
                  {confirmCount === 1 ? 'neighbour has' : 'neighbours have'} confirmed this report.
                </p>
              )}
              {neighbourLoadError ? <p className="alert alert--error">{neighbourLoadError}</p> : null}
              <div className="confirm-box__actions">
                <button
                  type="button"
                  className={`btn btn--small ${confirmedByMe ? 'btn--confirmed' : 'btn--outline'}`}
                  onClick={handleConfirm}
                  disabled={confirmBusy}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                  {confirmedByMe ? 'You confirmed this' : 'I saw this too'}
                </button>
                <button
                  type="button"
                  className={`btn btn--small ${following ? 'btn--following' : 'btn--ghost'}`}
                  onClick={handleFollow}
                  disabled={followBusy}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                  {following ? 'Following' : 'Follow this report'}
                </button>
              </div>
            </div>
          </section>

          <section className="details-section">
            <h2>Report information</h2>
            <dl className="detail-list detail-list--rows">
              <div>
                <dt>Type</dt>
                <dd>{report.type}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={report.status} />
                </dd>
              </div>
              <div>
                <dt>Place</dt>
                <dd>{!report.locationName || report.locationName === 'Location selected on map' ? 'Pinned location (see map)' : report.locationName}</dd>
              </div>
              <div>
                <dt>Reported by</dt>
                <dd>{report.reportedBy || 'Anonymous'}</dd>
              </div>
            </dl>
          </section>

          </>
          )}

          <footer className="details-main__actions">
            <button type="button" className="btn btn--outline" onClick={handleShare}>
              Share report
            </button>
            <Link to="/map" className="btn btn--primary">
              View on map
            </Link>
            <Link to="/report" className="btn btn--outline">
              + Report something else
            </Link>
            {shareMessage ? (
              <div className="share-feedback" role="status" aria-live="polite">
                <p>{shareMessage}</p>
                {shareFallbackUrl ? <input aria-label="Report link" readOnly value={shareFallbackUrl} onClick={(event) => event.currentTarget.select()} /> : null}
              </div>
            ) : null}
          </footer>
        </article>

        <aside className="details-side">
          <div className="card">
            <h3 className="card__title">Status legend</h3>
            <ul className="legend-list">
              <li>
                <StatusBadge status="Unverified" /> not yet verified
              </li>
              <li>
                <StatusBadge status="In Progress" /> marked as being worked on
              </li>
              <li>
                <StatusBadge status="Resolved" /> marked as resolved
              </li>
              <li>
                <StatusBadge status="Verified" /> marked as verified
              </li>
            </ul>
            <p className="muted small">Neighbour confirmations do not automatically change a report’s status.</p>
          </div>

          <div className="card">
            <h3 className="card__title">Nearby reports</h3>
            {nearby.length === 0 ? (
              <p className="muted small">No other reports close by.</p>
            ) : (
              <div className="stack">
                {nearby.map((item) => (
                  <ReportCard key={item.id} report={item} compact />
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  )
}
