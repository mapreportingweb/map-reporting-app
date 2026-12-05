import { Link } from 'react-router-dom'

// SVG illustrations keyed to common icon prop values so callers don't need
// to change. Any unrecognised string is rendered as-is for compatibility.
const ICON_SVGS = {
  '🔍': (
    <svg viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="48" height="48">
      <circle cx="22" cy="22" r="14" stroke="var(--olive)" strokeWidth="2.5" />
      <path d="m32 32 8 8" stroke="var(--olive)" strokeWidth="2.5" />
      <path d="M17 22h10M22 17v10" stroke="var(--muted)" strokeWidth="2" />
    </svg>
  ),
  '⚠️': (
    <svg viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="48" height="48">
      <path d="M24 8 4 40h40L24 8z" stroke="var(--coral)" strokeWidth="2.5" />
      <line x1="24" y1="20" x2="24" y2="30" stroke="var(--coral)" strokeWidth="2.5" />
      <circle cx="24" cy="36" r="2" fill="var(--coral)" />
    </svg>
  ),
  '🗂️': (
    <svg viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="48" height="48">
      <rect x="6" y="14" width="36" height="28" rx="4" stroke="var(--olive)" strokeWidth="2.5" />
      <path d="M6 22h36" stroke="var(--olive)" strokeWidth="2.5" />
      <path d="M16 6h16l4 8H12L16 6z" stroke="var(--muted)" strokeWidth="2" />
      <line x1="16" y1="30" x2="32" y2="30" stroke="var(--muted)" strokeWidth="2" />
    </svg>
  ),
  '📍': (
    <svg viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="48" height="48">
      <path d="M24 4C16.27 4 10 10.27 10 18c0 10.5 14 26 14 26S38 28.5 38 18c0-7.73-6.27-14-14-14z" stroke="var(--olive)" strokeWidth="2.5" />
      <circle cx="24" cy="18" r="5" stroke="var(--olive)" strokeWidth="2.5" />
    </svg>
  ),
  '📰': (
    <svg viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="48" height="48">
      <rect x="6" y="8" width="36" height="32" rx="3" stroke="var(--olive)" strokeWidth="2.5" />
      <line x1="14" y1="18" x2="34" y2="18" stroke="var(--muted)" strokeWidth="2" />
      <line x1="14" y1="24" x2="34" y2="24" stroke="var(--muted)" strokeWidth="2" />
      <line x1="14" y1="30" x2="26" y2="30" stroke="var(--muted)" strokeWidth="2" />
    </svg>
  ),
  '🎉': (
    <svg viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="48" height="48">
      <rect x="8" y="12" width="32" height="28" rx="3" stroke="var(--olive)" strokeWidth="2.5" />
      <line x1="8" y1="20" x2="40" y2="20" stroke="var(--olive)" strokeWidth="2.5" />
      <line x1="18" y1="6" x2="18" y2="14" stroke="var(--muted)" strokeWidth="2.5" />
      <line x1="30" y1="6" x2="30" y2="14" stroke="var(--muted)" strokeWidth="2.5" />
      <circle cx="24" cy="32" r="4" stroke="var(--lilac)" strokeWidth="2" />
    </svg>
  ),
  '🧭': (
    <svg viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="48" height="48">
      <circle cx="24" cy="24" r="18" stroke="var(--olive)" strokeWidth="2.5" />
      <polygon points="24,10 28,24 24,22 20,24" fill="var(--coral)" />
      <polygon points="24,38 20,24 24,26 28,24" fill="var(--muted)" />
    </svg>
  ),
}

// Shown when a list is empty, or when the backend returns an error.
export default function EmptyState({
  icon = '🗂️',
  title = 'Nothing here yet',
  message = 'Try changing the filters or come back later.',
  actionLabel,
  actionTo,
}) {
  const svgIcon = ICON_SVGS[icon]

  return (
    <div className="empty-state">
      <span className="empty-state__icon" aria-hidden="true">
        {svgIcon ?? icon}
      </span>
      <h3>{title}</h3>
      <p>{message}</p>
      {actionLabel && actionTo ? (
        <Link to={actionTo} className="btn btn--primary">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  )
}
