import type { MultiPolygon, Polygon, Position } from 'geojson'
import { insideRing } from '../../lib/calc/affine'

/**
 * Cut an area you cannot use (trees, a vlei, rocks) out of a field: the drawn ring becomes a hole in the part of the
 * outline it lies in, so the hectares only count usable land. Returns null if the ring is not fully inside the field.
 */
export function addHole<G extends Polygon | MultiPolygon>(geometry: G, ring: Position[]): G | null {
  if (ring.length < 3) return null
  const closed = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring : [...ring, ring[0]]
  const inside = (outer: Position[]) => closed.every((p) => insideRing([p[0], p[1]], outer as [number, number][]))
  if (geometry.type === 'Polygon') {
    return inside(geometry.coordinates[0]) ? { ...geometry, coordinates: [...geometry.coordinates, closed] } : null
  }
  const at = geometry.coordinates.findIndex((poly) => inside(poly[0]))
  if (at < 0) return null
  return { ...geometry, coordinates: geometry.coordinates.map((poly, i) => (i === at ? [...poly, closed] : poly)) }
}
