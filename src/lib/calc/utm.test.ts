import { describe, expect, it } from 'vitest'
import { fromUtm, tileFor, toUtm } from './utm'

describe('UTM', () => {
  it('converts a Spitskop point and back', () => {
    const u = toUtm(-34.335, 20.375)
    expect(u.zone).toBe(34)
    expect(u.e).toBeCloseTo(442509.7, 0)
    expect(u.n).toBeCloseTo(6200522.0, 0)
    const back = fromUtm(u)
    expect(back.lat).toBeCloseTo(-34.335, 6)
    expect(back.lng).toBeCloseTo(20.375, 6)
  })
  it('works in the northern hemisphere too', () => {
    const back = fromUtm(toUtm(51.5, -0.12))
    expect(back.lat).toBeCloseTo(51.5, 6)
    expect(back.lng).toBeCloseTo(-0.12, 6)
  })
})

describe('tileFor', () => {
  it('names the tile of a single point', () => {
    // 600 m above the bottom of square DH: also inside DG (tiles overlap 9.8 km), which starts lower, so DG is chosen.
    expect(tileFor([{ lat: -34.335, lng: 20.375 }])?.name).toMatch(/^34H(DH|DG)$/)
  })
  it('picks a tile that holds the whole farm when it straddles a 100 km line', () => {
    // Spitskop runs from about -34.31 to -34.36: across the DG/DH line, but wholly inside DG.
    expect(tileFor([{ lat: -34.31, lng: 20.36 }, { lat: -34.36, lng: 20.39 }])?.name).toBe('34HDG')
  })
  it('gives up for an area bigger than a tile', () => {
    expect(tileFor([{ lat: -34, lng: 20 }, { lat: -36, lng: 22 }])).toBeNull()
  })
})
