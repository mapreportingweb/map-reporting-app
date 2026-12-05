// The archived source has a Kothaguda X Road entry with a suspiciously distant
// coordinate. Hide that one record until an authoritative location is found;
// do not guess a replacement or imply the rest of the feed is verified.
export const UNVERIFIED_BUS_STOP_IDS = new Set(['jGGoLu7U'])

export function filterBusStops(stops) {
  if (!Array.isArray(stops)) throw new Error('Invalid bus stop dataset')
  return stops.filter(stop => !UNVERIFIED_BUS_STOP_IDS.has(stop.id))
}
