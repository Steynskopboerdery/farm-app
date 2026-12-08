import { describe, expect, it } from 'vitest'
import { fillHoles, grown, outlineOf, ringArea2, simplifyRing, sureness, traceField, type Stack } from './traceField'

const COLS = 40, ROWS = 40
function rect(c0: number, r0: number, c1: number, r1: number): Uint8Array {
  const m = new Uint8Array(COLS * ROWS)
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) m[r * COLS + c] = 1
  return m
}
// small repeatable wobble so the field is not perfectly even
const wobble = (i: number) => ((i * 7919) % 13) / 13 - 0.5

function picture(inField: Uint8Array, inside: number, outside: number): Float32Array {
  const a = new Float32Array(COLS * ROWS)
  for (let i = 0; i < a.length; i++) a[i] = (inField[i] ? inside : outside) + wobble(i) * 0.04
  return a
}

describe('traceField', () => {
  const truth = rect(10, 8, 30, 26) // 20 × 18 pixels
  const stack: Stack = { cols: COLS, rows: ROWS, layers: [picture(truth, 0.7, 0.25), picture(truth, 0.3, 0.5)] }

  it('finds the real edge from an outline that is off by a few pixels', () => {
    const old = rect(12, 9, 33, 27) // drawn 2–3 pixels too far east
    const seed = grown(COLS, ROWS, old, -2)
    const allowed = grown(COLS, ROWS, old, 4)
    const r = traceField(stack, seed, allowed)!
    expect(r.pixels).toBe(360)
    expect(Math.abs(ringArea2(r.ring)) / 2).toBe(360)
    expect(r.ring.length).toBe(5) // a clean rectangle: 4 corners + closing point
    expect(sureness(r)).toBe('high')
  })

  it('is unsure when the land next door looks the same', () => {
    const even: Stack = { cols: COLS, rows: ROWS, layers: [picture(rect(0, 0, 0, 0), 0.7, 0.7)] }
    const old = rect(12, 9, 33, 27)
    const r = traceField(even, grown(COLS, ROWS, old, -2), grown(COLS, ROWS, old, 4))!
    expect(sureness(r)).toBe('low')
    expect(r.limitShare).toBeGreaterThan(0.9)
  })

  it('keeps a dam inside the field as part of the field', () => {
    const withDam = picture(truth, 0.7, 0.25)
    for (let r = 15; r < 18; r++) for (let c = 18; c < 21; c++) withDam[r * COLS + c] = 0.0
    const s: Stack = { cols: COLS, rows: ROWS, layers: [withDam] }
    const old = rect(10, 8, 30, 26)
    const r = traceField(s, grown(COLS, ROWS, old, -2), grown(COLS, ROWS, old, 4))!
    expect(r.pixels).toBe(360)
  })

  it('starts from a single tapped point when there is no outline', () => {
    const seed = rect(19, 16, 22, 19)
    const allowed = new Uint8Array(COLS * ROWS).fill(1)
    const r = traceField(stack, seed, allowed)!
    expect(r.pixels).toBe(360)
  })
})

describe('outline helpers', () => {
  it('walks around an L shape and simplifies it to 6 corners', () => {
    const m = rect(2, 2, 6, 10)
    for (let r = 6; r < 10; r++) for (let c = 6; c < 12; c++) m[r * COLS + c] = 1
    const ring = outlineOf(COLS, m)
    expect(ring[0]).toEqual(ring[ring.length - 1])
    expect(Math.abs(ringArea2(ring)) / 2).toBe(32 + 24)
    expect(simplifyRing(ring, 0.5).length).toBe(7)
  })
  it('fills holes', () => {
    const m = rect(2, 2, 10, 10)
    m[5 * COLS + 5] = 0
    expect(fillHoles(COLS, ROWS, m)[5 * COLS + 5]).toBe(1)
  })
})

describe('no edge to be seen', () => {
  it('keeps the old line where the land next door looks the same', () => {
    // field and the land east of it look alike; old outline drawn 2 px short on the west (where there is a clear edge)
    const truth = rect(10, 8, 40, 26)
    const s: Stack = { cols: COLS, rows: ROWS, layers: [picture(truth, 0.7, 0.25)] }
    const old = rect(12, 8, 30, 26)
    const r = traceField(s, grown(COLS, ROWS, old, -2), grown(COLS, ROWS, old, 4), { old })!
    expect(r.pixels).toBe(20 * 18) // moved out to the real west edge (col 10), kept the old east line (col 30)
    expect(r.limitShare).toBeGreaterThan(0.15)
  })
})
