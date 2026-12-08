import { describe, expect, it } from 'vitest'
import { checkFlow, heightAt, lineLength, litresAt, samplesAlong } from './water'

const prof = (zs: number[]) => zs.map((z, i) => ({ d: i * 100, z }))

describe('will water flow?', () => {
  it('runs downhill by itself, with about 1 bar per 10 m', () => {
    const r = checkFlow(prof([120, 115, 110, 100]))
    expect(r.verdict).toBe('gravity')
    expect(r.drop).toBe(20)
    expect(r.bar).toBe(2)
  })
  it('warns about a rise on the way that is higher than the water at the start', () => {
    const r = checkFlow(prof([120, 125, 110, 100]))
    expect(r.verdict).toBe('hump')
    expect(r.high).toBe(125)
    expect(r.highAt).toBe(100)
  })
  it('a tank stand can lift the water over the rise', () => {
    expect(checkFlow(prof([120, 125, 110, 100]), 8).verdict).toBe('gravity')
  })
  it('needs a pump uphill', () => {
    const r = checkFlow(prof([100, 105, 112]))
    expect(r.verdict).toBe('pump')
    expect(r.drop).toBe(-12)
  })
})

describe('distances', () => {
  const line = { type: 'LineString' as const, coordinates: [[20, -34], [20, -34.01]] }
  it('measures a pipe', () => expect(lineLength(line)).toBeCloseTo(1112, -1))
  it('samples along it', () => {
    const s = samplesAlong(line, 100)
    expect(s[0].d).toBe(0)
    expect(s[s.length - 1].d).toBeCloseTo(1112, -1)
    expect(s.length).toBe(13)
  })
  it('litres from the level', () => {
    expect(litresAt(10000, 45)).toBe(4500)
    expect(litresAt(null, 45)).toBeNull()
  })
  it('reads a height between grid cells', () => {
    const g = { w: 2, h: 2, west: 0, north: 2, dLng: 1, dLat: 1, z: Float32Array.from([10, 20, 30, 40]) }
    expect(heightAt(g, 1, 1)).toBeCloseTo(25)
  })
})
