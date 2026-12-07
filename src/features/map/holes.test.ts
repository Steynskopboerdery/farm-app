import { describe, expect, it } from 'vitest'
import type { MultiPolygon, Polygon } from 'geojson'
import { addHole } from './holes'
import { hectaresFromBoundary } from '../../lib/calc/area'

const sq = (x: number, y: number, d: number) => [[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]
const field: Polygon = { type: 'Polygon', coordinates: [sq(20.2, -34.4, 0.01)] }

describe('addHole', () => {
  it('cuts the area out of the field and the hectares go down', () => {
    const out = addHole(field, sq(20.203, -34.397, 0.002).slice(0, 4))!
    expect(out.coordinates).toHaveLength(2)
    expect(out.coordinates[1][0]).toEqual(out.coordinates[1][4]) // closed ring
    expect(hectaresFromBoundary(out)).toBeLessThan(hectaresFromBoundary(field))
    expect(hectaresFromBoundary(field) - hectaresFromBoundary(out)).toBeCloseTo(hectaresFromBoundary({ type: 'Polygon', coordinates: [sq(20.203, -34.397, 0.002)] }), 1)
  })

  it('refuses an area that sticks out of the field', () => {
    expect(addHole(field, sq(20.209, -34.397, 0.005))).toBeNull()
  })

  it('puts the hole in the right part of a field in two pieces', () => {
    const two: MultiPolygon = { type: 'MultiPolygon', coordinates: [[sq(20.2, -34.4, 0.01)], [sq(20.3, -34.4, 0.01)]] }
    const out = addHole(two, sq(20.303, -34.397, 0.002))!
    expect(out.coordinates[0]).toHaveLength(1)
    expect(out.coordinates[1]).toHaveLength(2)
  })
})
