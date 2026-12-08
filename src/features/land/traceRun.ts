// Runs the field tracer over a loaded satellite stack: one field, several, or from a tapped point.
// Each field is worked on in a small window around it (fast), and may not grow into another field.
import type { MultiPolygon, Polygon } from 'geojson'
import { grown, sureness, traceField, type Stack, type Sureness } from '../../lib/calc/traceField'
import { maskOf, pixelAt, ringToPolygon, type Grid, type SatStack } from '../../lib/satelliteStack'

export interface TraceInput { id: string; name: string; boundary: Polygon | MultiPolygon | null }
export interface Traced {
  id: string
  name: string
  polygon: Polygon
  sure: Sureness
  /** Share of the edge the satellite could see (0–1). */
  seen: number
  oldHa: number | null
  newHa: number
  /** How much of the old and new shapes overlap (1 = the same). */
  same: number | null
}

const MARGIN = 4 // pixels (40 m) the edge may move outwards
const PAD = MARGIN + 3

function crop(s: SatStack, c0: number, r0: number, c1: number, r1: number): { grid: Grid; stack: Stack; take: (m: Uint8Array) => Uint8Array } {
  const cols = c1 - c0, rows = r1 - r0
  const take = (m: Uint8Array) => {
    const out = new Uint8Array(cols * rows)
    for (let r = 0; r < rows; r++) out.set(m.subarray((r0 + r) * s.cols + c0, (r0 + r) * s.cols + c1), r * cols)
    return out
  }
  const layers = s.stack.layers.map((l) => {
    const out = new Float32Array(cols * rows)
    for (let r = 0; r < rows; r++) out.set(l.subarray((r0 + r) * s.cols + c0, (r0 + r) * s.cols + c1), r * cols)
    return out
  })
  return { grid: { ...s, west: s.west + c0 * s.res, north: s.north - r0 * s.res, cols, rows }, stack: { cols, rows, layers }, take }
}

function boxOf(cols: number, m: Uint8Array): [number, number, number, number] | null {
  let c0 = Infinity, r0 = Infinity, c1 = -1, r1 = -1
  for (let i = 0; i < m.length; i++) if (m[i]) { const c = i % cols, r = (i - c) / cols; c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r) }
  return c1 < 0 ? null : [c0, r0, c1 + 1, r1 + 1]
}

/** Traces each target field. `others` are all the farm's outlined fields and camps (kept out of each other). */
export function traceFields(s: SatStack, targets: TraceInput[], others: TraceInput[], onField?: (name: string, i: number) => void): Traced[] {
  const masks = new Map(others.filter((o) => o.boundary).map((o) => [o.id, maskOf(s, o.boundary!)]))
  const out: Traced[] = []
  targets.forEach((t, k) => {
    onField?.(t.name, k)
    const full = t.boundary ? masks.get(t.id) ?? maskOf(s, t.boundary) : null
    if (!full) return
    const box = boxOf(s.cols, full)
    if (!box) return
    const [c0, r0, c1, r1] = [Math.max(0, box[0] - PAD), Math.max(0, box[1] - PAD), Math.min(s.cols, box[2] + PAD), Math.min(s.rows, box[3] + PAD)]
    const w = crop(s, c0, r0, c1, r1)
    const old = w.take(full)
    let seed = grown(w.grid.cols, w.grid.rows, old, -2)
    if (!seed.some(Boolean)) seed = grown(w.grid.cols, w.grid.rows, old, -1)
    if (!seed.some(Boolean)) seed = old
    const allowed = grown(w.grid.cols, w.grid.rows, old, MARGIN)
    for (const [id, m] of masks) {
      if (id === t.id) continue
      const core = grown(w.grid.cols, w.grid.rows, w.take(m), -1)
      for (let i = 0; i < core.length; i++) if (core[i]) allowed[i] = 0
    }
    const r = traceField(w.stack, seed, allowed, { minSpread: s.minSpread, old })
    if (!r) return
    let inter = 0, uni = 0, oldN = 0
    for (let i = 0; i < old.length; i++) { oldN += old[i]; if (old[i] && r.mask[i]) inter++; if (old[i] || r.mask[i]) uni++ }
    const px = (s.res * s.res) / 10000
    out.push({ id: t.id, name: t.name, polygon: ringToPolygon(w.grid, r.ring), sure: sureness(r), seen: r.confidence, oldHa: Math.round(oldN * px * 10) / 10, newHa: Math.round(r.pixels * px * 10) / 10, same: uni ? inter / uni : null })
  })
  return out
}

/** A field with no outline yet: start from a tapped point and search up to `radiusM` around it. */
export function traceFromPoint(s: SatStack, at: { lat: number; lng: number }, target: { id: string; name: string }, others: TraceInput[], radiusM = 600): Traced | null {
  const centre = pixelAt(s, at)
  if (centre < 0) return null
  const cc = centre % s.cols, cr = (centre - cc) / s.cols
  const rad = Math.round(radiusM / s.res)
  const [c0, r0, c1, r1] = [Math.max(0, cc - rad), Math.max(0, cr - rad), Math.min(s.cols, cc + rad + 1), Math.min(s.rows, cr + rad + 1)]
  const w = crop(s, c0, r0, c1, r1)
  const seed = new Uint8Array(w.grid.cols * w.grid.rows)
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const c = cc - c0 + dc, r = cr - r0 + dr
    if (c >= 0 && r >= 0 && c < w.grid.cols && r < w.grid.rows) seed[r * w.grid.cols + c] = 1
  }
  const allowed = new Uint8Array(seed.length).fill(1)
  for (const o of others) {
    if (!o.boundary || o.id === target.id) continue
    const core = grown(w.grid.cols, w.grid.rows, w.take(maskOf(s, o.boundary)), -1)
    for (let i = 0; i < core.length; i++) if (core[i]) allowed[i] = 0
  }
  const r = traceField(w.stack, seed, allowed, { minSpread: s.minSpread })
  if (!r) return null
  const px = (s.res * s.res) / 10000
  return { id: target.id, name: target.name, polygon: ringToPolygon(w.grid, r.ring), sure: sureness(r), seen: r.confidence, oldHa: null, newHa: Math.round(r.pixels * px * 10) / 10, same: null }
}

/** Points to load pictures for: the targets' outlines (or the tapped point). */
export function pointsOf(items: (Polygon | MultiPolygon | null)[], extra: { lat: number; lng: number }[] = []) {
  const pts = items.flatMap((b) => (b ? (b.type === 'Polygon' ? [b.coordinates] : b.coordinates).flatMap((p) => p[0]).map(([lng, lat]) => ({ lat, lng })) : []))
  return [...pts, ...extra]
}
