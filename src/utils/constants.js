// ---------------------------------------------------------------------------
// constants.js  --  values that many files need.
// Change them here once and the whole website follows.
// ---------------------------------------------------------------------------

// The 5 report types the Backend Team stores.
export const REPORT_TYPES = ['Complaint', 'Incident', 'Announcement', 'Event', 'Other']

// The status values the Backend Team returns.
export const REPORT_STATUSES = ['Unverified', 'In Progress', 'Resolved', 'Verified']

// SVG markup strings used as pin icons on the map (via Leaflet divIcon html).
// Using inline SVG instead of emoji ensures consistent rendering across all
// operating systems and browsers.
export const TYPE_ICONS = {
  Complaint:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  Incident:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  Announcement:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg>',
  Event:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  Other:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><circle cx="12" cy="12" r="4"/></svg>',
}

// A report that no one has confirmed yet.
export const DEFAULT_STATUS = 'Unverified'

// Main menu, used by the Navbar (and the mobile menu).
export const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/map', label: 'Map' },
  { to: '/navigate', label: 'Navigate' },
  { to: '/transport', label: 'Transport' },
  { to: '/reports', label: 'Reports' },
  { to: '/news', label: 'News' },
  { to: '/events', label: 'Events' },
]

// Sample photos are stored as data/images URLs. The Backend Team will replace
// this with Firebase Storage URLs - the frontend code does not change.
export const MAX_PHOTO_MB = 5
