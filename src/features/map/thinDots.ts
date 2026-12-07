/** A corner of an outline: lat/lng in degrees. */
export interface Pt { lat: number; lng: number }

/** Metres from p to the straight line a–b (flat-earth is fine at field size). */
function offLine(p: Pt, a: Pt, b: Pt): number {
  const k = Math.cos((a.lat * Math.PI) / 180) * 111_320
  const ax = a.lng * k, ay = a.lat * 110_540
  const bx = b.lng * k - ax, by = b.lat * 110_540 - ay
  const px = p.lng * k - ax, py = p.lat * 110_540 - ay
  const len2 = bx * bx + by * by
  if (len2 === 0) return Math.hypot(px, py)
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / len2))
  return Math.hypot(px - t * bx, py - t * by)
}

function simplifyOpen(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts
  let worst = 0, at = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const d = offLine(pts[i], pts[0], pts[pts.length - 1])
    if (d > worst) { worst = d; at = i }
  }
  if (worst <= tol) return [pts[0], pts[pts.length - 1]]
  return [...simplifyOpen(pts.slice(0, at + 1), tol).slice(0, -1), ...simplifyOpen(pts.slice(at), tol)]
}

/**
 * Fewer dots on a closed outline: drops dots that sit (almost) on the straight line between their
 * neighbours, keeping real corners. tol is how far off the line (metres) a dot may be and still go.
 * Never leaves fewer than 3 dots.
 */
export function thinRing(ring: Pt[], tol = 2): Pt[] {
  if (ring.length <= 3) return ring
  // Split the ring at the dot furthest from the first one, simplify both halves.
  let far = 1, best = -1
  for (let i = 1; i < ring.length; i++) {
    const d = offLine(ring[i], ring[0], ring[0])
    if (d > best) { best = d; far = i }
  }
  const a = simplifyOpen(ring.slice(0, far + 1), tol)
  const b = simplifyOpen([...ring.slice(far), ring[0]], tol)
  const out = [...a.slice(0, -1), ...b.slice(0, -1)]
  return out.length >= 3 ? out : ring
}
