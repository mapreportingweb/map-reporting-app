// A Google Maps URL hands the journey off to Google; it does not call an API
// or provide any in-app timetable or live-arrival data.
export function googleMapsTransitUrl(destination, origin = '') {
  const end = String(destination ?? '').trim()
  const start = String(origin ?? '').trim()
  if (!end) throw new Error('A destination is required')
  const params = new URLSearchParams({ api: '1', destination: end, travelmode: 'transit' })
  if (start) params.set('origin', start)
  return `https://www.google.com/maps/dir/?${params}`
}
