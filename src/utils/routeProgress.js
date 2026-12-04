// Approximate projection for short road segments. Returns metres and distance
// along the route; it does not claim lane-level map matching.
const R = Math.PI / 180
const M = 111320
export function projectOnRoute(location, points, maxAlong = Infinity) {
  if (!location || !Array.isArray(points) || points.length < 2) return null
  const xScale = M * Math.cos(location.lat * R)
  let along = 0
  let best = null
  let bestAny = null
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1]
    if (!a || !b || !a.every(Number.isFinite) || !b.every(Number.isFinite)) continue
    const ax = (a[1] - location.lng) * xScale, ay = (a[0] - location.lat) * M
    const bx = (b[1] - location.lng) * xScale, by = (b[0] - location.lat) * M
    const dx = bx - ax, dy = by - ay
    const length = Math.hypot(dx, dy)
    const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (length * length))) : 0
    const distance = Math.hypot(ax + t * dx, ay + t * dy)
    const result = { distance, along: along + t * length, index: i + t }
    if (!bestAny || result.distance < bestAny.distance) bestAny = result
    if (result.along <= maxAlong && (!best || result.distance < best.distance)) best = result
    along += length
  }
  return { near: best, nearest: bestAny, total: along }
}
