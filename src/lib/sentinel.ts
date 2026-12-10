// Reads free Sentinel-2 satellite pictures (European Copernicus programme, hosted openly by AWS) for one field:
// only the few kilobytes covering the field are downloaded. No account, key or cost. Runs on the phone.
import type { MultiPolygon, Polygon } from 'geojson'
import { insideRing } from './calc/affine'
import { isCloudy, ndre, ndvi, scenesFromListing } from './calc/cropHealth'
import { fromUtm, tileFor, toUtm } from './calc/utm'

const STORE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
const ROOT = 'sentinel-s2-l2a-cogs'

export interface FieldPicture {
  sceneId: string
  date: string
  tile: string
  cols: number
  rows: number
  res: number
  /** Map corners of the picture (for laying it over the map). */
  bounds: [[number, number], [number, number]]
  ndvi: Float32Array // NaN outside the field or under cloud
  ndre: Float32Array
  inside: Uint8Array // 1 = pixel centre inside the field outline
  cloudFraction: number // of the field's pixels
  insideCount: number
}

type Ring = [number, number][]
function utmRings(b: Polygon | MultiPolygon, zone: number): Ring[][] {
  const polys = b.type === 'Polygon' ? [b.coordinates] : b.coordinates
  return polys.map((poly) => poly.map((ring) => ring.map(([lng, lat]) => { const u = toUtm(lat, lng, zone); return [u.e, u.n] as [number, number] })))
}
const inField = (p: [number, number], polys: Ring[][]) => polys.some(([outer, ...holes]) => insideRing(p, outer) && !holes.some((h) => insideRing(p, h)))

/** Picture dates for a tile from `from` (YYYY-MM-DD) to today, newest first. */
export async function listPictures(tile: { zone: number; band: string; square: string }, from: string, to?: string): Promise<{ id: string; date: string }[]> {
  const out: { id: string; date: string }[] = []
  const d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`)
  const now = to ? new Date(`${to}T23:59:59Z`) : new Date()
  const months: string[] = []
  while (d <= now) { months.push(`${d.getUTCFullYear()}/${d.getUTCMonth() + 1}`); d.setUTCMonth(d.getUTCMonth() + 1) }
  for (const m of months.reverse()) {
    const prefix = `${ROOT}/${tile.zone}/${tile.band}/${tile.square}/${m}/`
    const res = await fetch(`${STORE}/?list-type=2&delimiter=/&prefix=${encodeURIComponent(prefix)}`)
    if (!res.ok) throw new Error(`Satellite pictures not available (${res.status})`)
    out.push(...scenesFromListing(await res.text()).filter((s) => s.date >= from && (!to || s.date <= to)))
  }
  return out
}

/**
 * The brightness shift of a picture's numbers. Newer pictures say their numbers are stored 1000 higher, but in this
 * store some are not: a real shifted picture can have no value under 1000 (other than 0, "no data"), so if any band
 * has one, the shift is not there.
 */
export function realOffset(saidDn: number, bands: ArrayLike<number>[]): number {
  if (saidDn <= 0) return 0
  for (const b of bands) for (let i = 0; i < b.length; i++) if (b[i] > 0 && b[i] < saidDn) return 0
  return saidDn
}

export interface Band { data: ArrayLike<number>; width: number; c0: number; r0: number }

export async function readBand(url: string, minE: number, maxE: number, minN: number, maxN: number): Promise<Band & { res: number; ox: number; oy: number }> {
  const { fromUrl } = await import('geotiff')
  const tiff = await fromUrl(url, { allowFullFile: false })
  const img = await tiff.getImage()
  const [ox, oy] = img.getOrigin()
  const res = img.getResolution()[0]
  const c0 = Math.max(0, Math.floor((minE - ox) / res)), c1 = Math.min(img.getWidth(), Math.ceil((maxE - ox) / res))
  const r0 = Math.max(0, Math.floor((oy - maxN) / res)), r1 = Math.min(img.getHeight(), Math.ceil((oy - minN) / res))
  const rasters = await img.readRasters({ window: [c0, r0, c1, r1], samples: [0] }) as unknown as ArrayLike<number>[]
  return { data: rasters[0], width: c1 - c0, c0, r0, res, ox, oy }
}

/**
 * The newest picture of a field with (almost) no cloud over it, from `from` onwards.
 * Tries at most `tries` pictures; maxCloud is the share of the field that may be cloudy (0.1 = 10%).
 */
export function tileOfBoundary(boundary: Polygon | MultiPolygon) {
  const pts = (boundary.type === 'Polygon' ? [boundary.coordinates] : boundary.coordinates).flatMap((p) => p[0]).map(([lng, lat]) => ({ lat, lng }))
  return tileFor(pts)
}

export async function latestFieldPicture(boundary: Polygon | MultiPolygon, opts: { from: string; until?: string; tries?: number; maxCloud?: number }): Promise<FieldPicture | null> {
  const tile = tileOfBoundary(boundary)
  if (!tile) throw new Error('This field is too big for one satellite picture')
  const polys = utmRings(boundary, tile.zone)
  const all = polys.flatMap((p) => p[0])
  const minE = Math.min(...all.map((p) => p[0])) - 10, maxE = Math.max(...all.map((p) => p[0])) + 10
  const minN = Math.min(...all.map((p) => p[1])) - 10, maxN = Math.max(...all.map((p) => p[1])) + 10
  const pictures = (await listPictures(tile, opts.from)).filter((p) => !opts.until || p.date <= opts.until)

  for (const pic of pictures.slice(0, opts.tries ?? 8)) {
    const base = `${STORE}/${ROOT}/${tile.zone}/${tile.band}/${tile.square}/${pic.date.slice(0, 4)}/${Number(pic.date.slice(5, 7))}/${pic.id}`
    // Cloud check first (the small 20 m cloud map), so cloudy pictures cost almost nothing.
    const scl = await readBand(`${base}/SCL.tif`, minE, maxE, minN, maxN)
    let inside = 0, cloudy = 0
    const sclRows = scl.data.length / scl.width
    for (let r = 0; r < sclRows; r++) for (let c = 0; c < scl.width; c++) {
      const e = scl.ox + (scl.c0 + c + 0.5) * scl.res, n = scl.oy - (scl.r0 + r + 0.5) * scl.res
      if (!inField([e, n], polys)) continue
      inside++
      if (isCloudy(scl.data[r * scl.width + c])) cloudy++
    }
    if (!inside || cloudy / inside > (opts.maxCloud ?? 0.1)) continue

    // Brightness scale and shift of this picture (newer pictures store values 1000 higher).
    const meta = await fetch(`${base}/${pic.id}.json`).then((r) => r.json()).catch(() => null) as { assets?: Record<string, { 'raster:bands'?: { scale?: number; offset?: number }[] }> } | null
    const saidDn = -((meta?.assets?.red?.['raster:bands']?.[0]?.offset ?? (pic.date >= '2022-01-25' ? -0.1 : 0)) / (meta?.assets?.red?.['raster:bands']?.[0]?.scale ?? 0.0001))

    const [red, nir, re, nir20] = await Promise.all([
      readBand(`${base}/B04.tif`, minE, maxE, minN, maxN), readBand(`${base}/B08.tif`, minE, maxE, minN, maxN),
      readBand(`${base}/B05.tif`, minE, maxE, minN, maxN), readBand(`${base}/B8A.tif`, minE, maxE, minN, maxN),
    ])
    const offsetDn = realOffset(saidDn, [red.data, nir.data, re.data, nir20.data])
    const refl = (dn: number) => (dn > 0 ? Math.max(0, dn - offsetDn) : NaN)
    const cols = red.width, rows = red.data.length / red.width
    const outNdvi = new Float32Array(cols * rows).fill(NaN)
    const outNdre = new Float32Array(cols * rows).fill(NaN)
    const inMask = new Uint8Array(cols * rows)
    let count = 0
    const at20 = (b: Band & { res: number; ox: number; oy: number }, e: number, n: number) => {
      const c = Math.floor((e - b.ox) / b.res) - b.c0, r = Math.floor((b.oy - n) / b.res) - b.r0
      return c >= 0 && c < b.width && r >= 0 ? b.data[r * b.width + c] : 0
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const e = red.ox + (red.c0 + c + 0.5) * red.res, n = red.oy - (red.r0 + r + 0.5) * red.res
      if (!inField([e, n], polys)) continue
      const i = r * cols + c
      inMask[i] = 1
      count++
      if (isCloudy(at20(scl, e, n))) continue
      outNdvi[i] = ndvi(refl(red.data[i]), refl(nir.data[i]))
      outNdre[i] = ndre(refl(at20(re, e, n)), refl(at20(nir20, e, n)))
    }
    const west = red.ox + red.c0 * red.res, north = red.oy - red.r0 * red.res
    const nw = fromUtm({ zone: tile.zone, south: tile.band < 'N', e: west, n: north })
    const se = fromUtm({ zone: tile.zone, south: tile.band < 'N', e: west + cols * red.res, n: north - rows * red.res })
    return {
      sceneId: pic.id, date: pic.date, tile: tile.name, cols, rows, res: red.res,
      bounds: [[se.lat, nw.lng], [nw.lat, se.lng]], ndvi: outNdvi, ndre: outNdre, inside: inMask,
      cloudFraction: cloudy / inside, insideCount: count,
    }
  }
  return null
}
