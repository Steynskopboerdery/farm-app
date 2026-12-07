import { describe, expect, it } from 'vitest'
import { thinRing } from './thinDots'

// A 100 m-ish square near the farm with extra dots along every side.
const lat0 = -34.4, lng0 = 20.2, d = 0.001
const square = [
  { lat: lat0, lng: lng0 }, { lat: lat0, lng: lng0 + d / 3 }, { lat: lat0, lng: lng0 + (2 * d) / 3 },
  { lat: lat0, lng: lng0 + d }, { lat: lat0 + d / 2, lng: lng0 + d },
  { lat: lat0 + d, lng: lng0 + d }, { lat: lat0 + d, lng: lng0 + d / 2 },
  { lat: lat0 + d, lng: lng0 }, { lat: lat0 + d / 2, lng: lng0 + 0.0000001 },
]

describe('thinRing', () => {
  it('keeps only the four corners of a square with dots along the sides', () => {
    const out = thinRing(square)
    expect(out).toHaveLength(4)
    expect(out).toContainEqual({ lat: lat0, lng: lng0 })
    expect(out).toContainEqual({ lat: lat0 + d, lng: lng0 + d })
  })

  it('keeps a real bend', () => {
    const bent = [...square]
    bent[1] = { lat: lat0 - 0.0002, lng: lng0 + d / 3 } // ~22 m out
    expect(thinRing(bent)).toContainEqual(bent[1])
  })

  it('leaves a triangle alone', () => {
    const tri = square.slice(0, 3)
    expect(thinRing(tri)).toBe(tri)
  })
})
