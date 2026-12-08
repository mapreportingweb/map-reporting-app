import { Link } from 'react-router-dom'
import { StatusBadge, TypeBadge } from './Badge.jsx'
import { formatDateTime, slugify } from '../utils/mapMath.js'

// ---------------------------------------------------------------------------
// ReportCard  --  one report shown as a card in a list.
// Props:
//   report (object)
//   onSelect (optional function, used on the Map page)
//   compact (boolean)
//   distanceLabel (optional string, e.g. "3.4 km") - shown when the user has
//   shared their location and asked for "nearest first"
// ---------------------------------------------------------------------------
export default function ReportCard({ report, onSelect, compact = false, distanceLabel = '', listQuery = '' }) {
  const typeClass = `report-card--${slugify(report.type || 'Other')}`
  const content = (
    <>
      {report.photoUrl ? (
        <img className="report-card__photo" src={report.photoUrl} alt={`Photo for ${report.title}`} loading="lazy" />
      ) : null}

      <div className="report-card__body">
        <div className="report-card__badges">
          <TypeBadge type={report.type} />
          <StatusBadge status={report.status} />
        </div>

        <h3 className="report-card__title">{report.title}</h3>

        {!compact && report.description ? (
          <p className="report-card__text">{report.description}</p>
        ) : null}

        <ul className="report-card__meta">
          {distanceLabel ? <li className="report-card__distance">{distanceLabel} away</li> : null}
          <li>{report.locationName || 'Location on map'}</li>
          <li>{formatDateTime(report.reportedAt)}</li>
          {report.reportedBy ? <li>{report.reportedBy}</li> : null}
        </ul>

        <span className="link-arrow">
              View details
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </span>
      </div>
    </>
  )

  // If a parent gives us onSelect (Map page side panel), use a button.
  if (onSelect) {
    return (
      <article className={`report-card ${typeClass} ${compact ? 'report-card--compact' : ''}`}>
        <button type="button" className="report-card__clickable" onClick={() => onSelect(report)}>
          {content}
        </button>
      </article>
    )
  }

  return (
    <article className={`report-card ${typeClass} ${compact ? 'report-card--compact' : ''}`}>
      <Link to={`/reports/${report.id}`} className="report-card__clickable" state={listQuery ? { listQuery } : undefined}>
        {content}
      </Link>
    </article>
  )
}
