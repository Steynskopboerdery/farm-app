// A few clear Sentinel-2 pictures of one area (a field or the whole farm), from different seasons,
// lined up on the same 10 m grid, for tracing field edges. Free, no key; runs on the phone.
import type { MultiPolygon, Polygon } from 'geojson'
import { insideRing } from './calc/affine'
import { isCloudy, ndvi } from './calc/cropHealth'
import type { Stack } from './calc/traceField'
import { fromUtm, tileFor, toUtm } from './calc/utm'
import { listPictures, readBand, realOffset } from './sentinel'

const STORE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
const ROOT = 'sentinel-s2-l2a-cogs'

export interface Grid {
  zone: number
  south: boolean
  west: number
  north: number
  res: number
  cols: number
  rows: number
}

export interface SatStack extends Grid {
  stack: Stack
  dates: string[]
  /** Smallest spread per layer (greenness, brightness, greenness, brightness...). */
  minSpread: number[]
}

type LngLat = { lat: number; lng: number }
const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000

/**
 * Loads up to `want` nearly cloud-free pictures of the area around `points`, at least 40 days apart
 * (different crop stages show the edges between fields better), from the last `months` months.
 */
export async function loadStack(points: LngLat[], opts: { marginM?: number; months?: number; want?: number; onProgress?: (msg: { found: number; tried: number }) => void } = {}): Promise<SatStack> {
  const tile = tileFor(points)
  if (!tile) throw new Error('too-big')
  const south = tile.band < 'N'
  const us = points.map((p) => toUtm(p.lat, p.lng, tile.zone))
  const m = opts.marginM ?? 100
  const minE = Math.min(...us.map((u) => u.e)) - m, maxE = Math.max(...us.map((u) => u.e)) + m
  const minN = Math.min(...us.map((u) => u.n)) - m, maxN = Math.max(...us.map((u) => u.n)) + m

  const from = new Date()
  from.setUTCMonth(from.getUTCMonth() - (opts.months ?? 15))
  const pictures = await listPictures(tile, from.toISOString().slice(0, 10))
  const want = opts.want ?? 4
  const layers: Float32Array[] = []
  const dates: string[] = []
  let grid: Grid | null = null
  let tried = 0

  for (const pic of pictures) {
    if (dates.length >= want || tried >= 24) break
    if (dates.some((d) => daysApart(d, pic.date) < 40)) continue
    tried++
    opts.onProgress?.({ found: dates.length, tried })
    const base = `${STORE}/${ROOT}/${tile.zone}/${tile.band}/${tile.square}/${pic.date.slice(0, 4)}/${Number(pic.date.slice(5, 7))}/${pic.id}`
    let scl
    try { scl = await readBand(`${base}/SCL.tif`, minE, maxE, minN, maxN) } catch { continue }
    let bad = 0
    for (let i = 0; i < scl.data.length; i++) if (isCloudy(scl.data[i])) bad++
    if (!scl.data.length || bad / scl.data.length > 0.03) continue

    const meta = await fetch(`${base}/${pic.id}.json`).then((r) => r.json()).catch(() => null) as { assets?: Record<string, { 'raster:bands'?: { scale?: number; offset?: number }[] }> } | null
    const band = meta?.assets?.red?.['raster:bands']?.[0]
    const saidDn = -((band?.offset ?? (pic.date >= '2022-01-25' ? -0.1 : 0)) / (band?.scale ?? 0.0001))

    const [red, nir] = await Promise.all([readBand(`${base}/B04.tif`, minE, maxE, minN, maxN), readBand(`${base}/B08.tif`, minE, maxE, minN, maxN)])
    const offsetDn = realOffset(saidDn, [red.data, nir.data])
    const refl = (dn: number) => (dn > 0 ? Math.max(0, dn - offsetDn) / 10000 : NaN)
    const cols = red.width, rows = red.data.length / red.width
    const g: Grid = { zone: tile.zone, south, west: red.ox + red.c0 * red.res, north: red.oy - red.r0 * red.res, res: red.res, cols, rows }
    if (grid && (grid.cols !== cols || grid.rows !== rows || grid.west !== g.west || grid.north !== g.north)) continue
    grid = g
    const green = new Float32Array(cols * rows), bright = new Float32Array(cols * rows)
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      const e = g.west + (c + 0.5) * g.res, n = g.north - (r + 0.5) * g.res
      const sc = Math.floor((e - scl.ox) / scl.res) - scl.c0, sr = Math.floor((scl.oy - n) / scl.res) - scl.r0
      const cloudy = sc < 0 || sr < 0 || sc >= scl.width || isCloudy(scl.data[sr * scl.width + sc] ?? 0)
      const rr = refl(red.data[i]), nn = refl(nir.data[i])
      green[i] = cloudy ? NaN : ndvi(rr, nn)
      bright[i] = cloudy ? NaN : rr
    }
    layers.push(green, bright)
    dates.push(pic.date)
  }
  opts.onProgress?.({ found: dates.length, tried })
  if (!grid || !dates.length) throw new Error('no-clear-pictures')
  return { ...grid, stack: { cols: grid.cols, rows: grid.rows, layers }, dates, minSpread: dates.flatMap(() => [0.03, 0.008]) }
}

type Ring = [number, number][]
function utmPolys(g: Grid, b: Polygon | MultiPolygon): Ring[][] {
  const polys = b.type === 'Polygon' ? [b.coordinates] : b.coordinates
  return polys.map((poly) => poly.map((ring) => ring.map(([lng, lat]) => { const u = toUtm(lat, lng, g.zone); return [u.e, u.n] as [number, number] })))
}

/** Pixels whose middle is inside the outline. */
export function maskOf(g: Grid, b: Polygon | MultiPolygon): Uint8Array {
  const out = new Uint8Array(g.cols * g.rows)
  for (const [outer, ...holes] of utmPolys(g, b)) {
    const c0 = Math.max(0, Math.floor((Math.min(...outer.map((p) => p[0])) - g.west) / g.res))
    const c1 = Math.min(g.cols - 1, Math.ceil((Math.max(...outer.map((p) => p[0])) - g.west) / g.res))
    const r0 = Math.max(0, Math.floor((g.north - Math.max(...outer.map((p) => p[1]))) / g.res))
    const r1 = Math.min(g.rows - 1, Math.ceil((g.north - Math.min(...outer.map((p) => p[1]))) / g.res))
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const p: [number, number] = [g.west + (c + 0.5) * g.res, g.north - (r + 0.5) * g.res]
      if (insideRing(p, outer) && !holes.some((h) => insideRing(p, h))) out[r * g.cols + c] = 1
    }
  }
  return out
}

/** Pixel under a map position, or -1 outside the grid. */
export function pixelAt(g: Grid, p: LngLat): number {
  const u = toUtm(p.lat, p.lng, g.zone)
  const c = Math.floor((u.e - g.west) / g.res), r = Math.floor((g.north - u.n) / g.res)
  return c >= 0 && r >= 0 && c < g.cols && r < g.rows ? r * g.cols + c : -1
}

/** A traced ring (grid units) as a map outline, going anticlockwise as GeoJSON likes. */
export function ringToPolygon(g: Grid, ring: [number, number][]): Polygon {
  let coords = ring.map(([x, y]) => { const p = fromUtm({ zone: g.zone, south: g.south, e: g.west + x * g.res, n: g.north - y * g.res }); return [Math.round(p.lng * 1e7) / 1e7, Math.round(p.lat * 1e7) / 1e7] })
  let s = 0
  for (let i = 0; i < coords.length - 1; i++) s += coords[i][0] * coords[i + 1][1] - coords[i + 1][0] * coords[i][1]
  if (s < 0) coords = coords.reverse()
  return { type: 'Polygon', coordinates: [coords] }
}
