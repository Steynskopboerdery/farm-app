import { describe, expect, it, vi } from 'vitest'
vi.mock('../supabase', () => ({ supabase: {} }))
import { flow, isolines, simplify, type Grid } from './grid'
import { demTileName, studyBox } from './makeLayers'
import { runStudy, shortNo } from './study'

const ARC = 1 / 3600

/** A valley running north to south with slopes on both sides, falling to the south. */
function valley(w = 120, h = 120): Grid {
  const z = new Float32Array(w * h)
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) z[r * w + c] = 200 - r * 0.6 + Math.abs(c - w / 2) * 1.2
  return { w, h, west: 20, north: -34, dLng: ARC, dLat: ARC, z }
}
const square = (g: Grid, c0: number, r0: number, c1: number, r1: number) => ({
  type: 'Polygon' as const,
  coordinates: [[[c0, r0], [c1, r0], [c1, r1], [c0, r1], [c0, r0]].map(([c, r]) => [g.west + c * g.dLng, g.north - r * g.dLat])],
})

describe('grid maths', () => {
  it('draws a closed ring round a hill', () => {
    const w = 21, z = new Float32Array(w * w)
    for (let r = 0; r < w; r++) for (let c = 0; c < w; c++) z[r * w + c] = 100 - Math.hypot(r - 10, c - 10)
    const lines = isolines(z, w, w, 95)
    expect(lines).toHaveLength(1)
    const ring = lines[0]
    expect(ring[0]).toEqual(ring[ring.length - 1])
    for (const [x, y] of ring) expect(Math.hypot(x - 10, y - 10)).toBeCloseTo(5, 0)
  })
  it('lets water run down the valley floor', () => {
    const g = valley()
    const { acc, down } = flow(g.z, g.w, g.h, 25, 30)
    const mid = 60
    // the valley floor gathers far more water than the slopes beside it
    expect(acc[100 * g.w + mid]).toBeGreaterThan(acc[100 * g.w + mid + 20] * 10)
    expect(down[50 * g.w + mid]).toBeGreaterThan(50 * g.w) // flows to a lower row (south)
  })
  it('simplifies straight lines to their ends', () => {
    expect(simplify([[0, 0], [1, 0.01], [2, 0], [3, 0]], 0.1)).toEqual([[0, 0], [3, 0]])
  })
})

describe('naming', () => {
  it('finds the field number', () => {
    expect(shortNo('Land 7 – Sem')).toBe('7')
    expect(shortNo('Land 21a')).toBe('21a')
    expect(shortNo('Bakenkamp')).toBe('Bakenkamp')
    expect(shortNo('Klein Lamb Hokkies')).toBe('Klein Lamb…')
  })
  it('names height tiles', () => {
    expect(demTileName(-34.3, 20.38)).toBe('Copernicus_DSM_COG_10_S35_00_E020_00_DEM')
    expect(demTileName(51.5, -0.12)).toBe('Copernicus_DSM_COG_10_N51_00_W001_00_DEM')
  })
  it('puts a margin round the farm', () => {
    const b = studyBox([{ name: 'a', boundary: { type: 'Polygon', coordinates: [[[20, -34], [20.01, -34], [20.01, -34.01], [20, -34]]] } }], 1.11)
    expect(b.north).toBeCloseTo(-33.99, 3)
    expect(b.west).toBeLessThan(20)
  })
})

describe('the farm study', () => {
  const g = valley()
  const areas = [
    { name: 'Land 1', hectares: 20, boundary: square(g, 35, 40, 60, 90) },
    { name: 'Land 2', hectares: 20, boundary: square(g, 60, 40, 85, 90) },
  ]
  const s = runStudy(g, areas)
  it('makes every layer', () => {
    expect(s.contours.features.length).toBeGreaterThan(5)
    expect(s.drainage.features.length).toBeGreaterThan(0)
    expect(s.fields.features.map((f) => f.properties!.no)).toEqual(['1', '2'])
    expect(s.geology).toBeNull()
  })
  it('puts the water spots in the valley, with reasons in both languages', () => {
    expect(s.targets.features.length).toBeGreaterThan(0)
    const t = s.targets.features[0]
    const [lng] = (t.geometry as { coordinates: number[] }).coordinates
    expect(Math.abs((lng - g.west) / g.dLng - 60)).toBeLessThan(4)
    expect(t.properties!.why).toMatch(/Catchment/)
    expect(t.properties!.why_af).toMatch(/Opvangsgebied/)
    expect(t.properties!.title).toMatch(/at Land [12]/)
  })
  it('marks the low point where the stream leaves', () => {
    const low = s.heights.features.find((f) => f.properties!.kind === 'low')
    expect(low).toBeTruthy()
  })
  it('refuses a farm with no outlines inside the heights', () => {
    expect(() => runStudy(g, [{ name: 'x', boundary: square(g, 500, 500, 510, 510) }])).toThrow('no-fields')
  })
})
