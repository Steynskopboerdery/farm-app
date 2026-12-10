// Crop health history: the average greenness (NDVI) of each field on every clear Sentinel-2 picture.
// One read per picture covers all the fields asked for (the farm's corner of the picture), so filling a whole
// season for every field takes one pass. Free, no key; runs on the phone. Only the numbers are kept.
import { useQuery } from '@tanstack/react-query'
import type { MultiPolygon, Polygon } from 'geojson'
import { insideRing } from './calc/affine'
import { isCloudy, ndvi, ndviColour } from './calc/cropHealth'
import { tileFor, toUtm } from './calc/utm'
import { listPictures, readBand, realOffset } from './sentinel'
import { supabase } from './supabase'

const STORE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
const ROOT = 'sentinel-s2-l2a-cogs'

export interface GreenArea { id: string; kind: 'field' | 'camp'; boundary: Polygon | MultiPolygon }
export interface GreenRow { area_id: string; area_kind: 'field' | 'camp'; date: string; ndvi: number; cloud: number; scene_id: string }

type Ring = [number, number][]
const ringsOf = (b: Polygon | MultiPolygon, zone: number): Ring[][] =>
  (b.type === 'Polygon' ? [b.coordinates] : b.coordinates).map((poly) => poly.map((ring) => ring.map(([lng, lat]) => { const u = toUtm(lat, lng, zone); return [u.e, u.n] as [number, number] })))
const inside = (p: [number, number], polys: Ring[][]) => polys.some(([outer, ...holes]) => insideRing(p, outer) && !holes.some((h) => insideRing(p, h)))

const dayNo = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86400000)
/** Readings closer together than this are not needed. */
export const SPACING_DAYS = 6

/**
 * Single readings far off both neighbours (within 15 days), the same way, are left out of the curve: usually thin
 * haze or smoke the satellite's own cloud map missed.
 */
export function withoutOddReadings<T extends { date: string; ndvi: number }>(rows: T[], jump = 0.2): { kept: T[]; odd: T[] } {
  const kept: T[] = [], odd: T[] = []
  rows.forEach((r, i) => {
    const a = rows[i - 1], b = rows[i + 1]
    const close = a && b && dayNo(b.date) - dayNo(a.date) <= 15
    const off = close && ((r.ndvi < a.ndvi - jump && r.ndvi < b.ndvi - jump) || (r.ndvi > a.ndvi + jump && r.ndvi > b.ndvi + jump))
    ;(off ? odd : kept).push(r)
  })
  return { kept, odd }
}

/** A field is used on a picture only when at most this share of it is under cloud. */
export const MAX_CLOUD = 0.2

/**
 * Greenness of each area on each clear picture from `from` (YYYY-MM-DD) to today.
 * `have` holds `${areaId}|${date}` already saved, so those are not read again.
 */
export async function greennessHistory(areas: GreenArea[], from: string, opts: { have?: Set<string>; onProgress?: (done: number, total: number) => void } = {}): Promise<GreenRow[]> {
  if (!areas.length) return []
  const pts = areas.flatMap((a) => (a.boundary.type === 'Polygon' ? [a.boundary.coordinates] : a.boundary.coordinates).flatMap((p) => p[0]).map(([lng, lat]) => ({ lat, lng })))
  const tile = tileFor(pts)
  if (!tile) throw new Error('too-big')
  const polys = areas.map((a) => ringsOf(a.boundary, tile.zone))
  const all = polys.flatMap((pp) => pp.flatMap((poly) => poly[0]))
  const minE = Math.min(...all.map((p) => p[0])) - 20, maxE = Math.max(...all.map((p) => p[0])) + 20
  const minN = Math.min(...all.map((p) => p[1])) - 20, maxN = Math.max(...all.map((p) => p[1])) + 20

  const pictures = (await listPictures(tile, from)).reverse() // oldest first
  const have = opts.have ?? new Set<string>()
  // One reading a week per field is plenty for the season curve: skip pictures close to one already kept.
  const keptDays = new Map<string, number[]>(areas.map((a) => [a.id, [] as number[]]))
  for (const key of have) { const [id, date] = key.split('|'); keptDays.get(id)?.push(dayNo(date)) }
  const near = (id: string, date: string) => keptDays.get(id)!.some((d) => Math.abs(d - dayNo(date)) < SPACING_DAYS)
  const todo = pictures.filter((p, i) => pictures.findIndex((q) => q.date === p.date) === i)
  const out: GreenRow[] = []
  // Which pixels of the 20 m cloud map and the 10 m picture fall in each area (worked out once, same window each time).
  let cloudPx: number[][] | null = null
  let greenPx: number[][] | null = null

  for (let k = 0; k < todo.length; k++) {
    opts.onProgress?.(k, todo.length)
    const pic = todo[k]
    if (areas.every((a) => near(a.id, pic.date))) continue
    const base = `${STORE}/${ROOT}/${tile.zone}/${tile.band}/${tile.square}/${pic.date.slice(0, 4)}/${Number(pic.date.slice(5, 7))}/${pic.id}`
    let scl
    try { scl = await readBand(`${base}/SCL.tif`, minE, maxE, minN, maxN) } catch { continue }
    const sRows = scl.data.length / scl.width
    if (!cloudPx) {
      cloudPx = polys.map((pp) => {
        const list: number[] = []
        for (let r = 0; r < sRows; r++) for (let c = 0; c < scl.width; c++) {
          if (inside([scl.ox + (scl.c0 + c + 0.5) * scl.res, scl.oy - (scl.r0 + r + 0.5) * scl.res], pp)) list.push(r * scl.width + c)
        }
        return list
      })
    }
    const cloud = cloudPx.map((list) => (list.length ? list.filter((i) => isCloudy(scl.data[i])).length / list.length : 1))
    const wanted = areas.map((a, i) => cloud[i] <= MAX_CLOUD && !near(a.id, pic.date))
    if (!wanted.some(Boolean)) continue

    const meta = await fetch(`${base}/${pic.id}.json`).then((r) => r.json()).catch(() => null) as { assets?: Record<string, { 'raster:bands'?: { scale?: number; offset?: number }[] }> } | null
    const band = meta?.assets?.red?.['raster:bands']?.[0]
    const saidDn = -((band?.offset ?? (pic.date >= '2022-01-25' ? -0.1 : 0)) / (band?.scale ?? 0.0001))
    let red, nir
    try { [red, nir] = await Promise.all([readBand(`${base}/B04.tif`, minE, maxE, minN, maxN), readBand(`${base}/B08.tif`, minE, maxE, minN, maxN)]) } catch { continue }
    const offsetDn = realOffset(saidDn, [red.data, nir.data])
    const refl = (dn: number) => (dn > 0 ? Math.max(0, dn - offsetDn) : NaN)
    const rows = red.data.length / red.width
    if (!greenPx) {
      greenPx = polys.map((pp) => {
        const list: number[] = []
        for (let r = 0; r < rows; r++) for (let c = 0; c < red.width; c++) {
          if (inside([red.ox + (red.c0 + c + 0.5) * red.res, red.oy - (red.r0 + r + 0.5) * red.res], pp)) list.push(r * red.width + c)
        }
        return list
      })
    }
    areas.forEach((a, i) => {
      if (!wanted[i]) return
      let sum = 0, n = 0
      for (const p of greenPx![i]) {
        const c = p % red.width, r = (p - c) / red.width
        const e = red.ox + (red.c0 + c + 0.5) * red.res, nn = red.oy - (red.r0 + r + 0.5) * red.res
        const sc = Math.floor((e - scl.ox) / scl.res) - scl.c0, sr = Math.floor((scl.oy - nn) / scl.res) - scl.r0
        if (sc < 0 || sr < 0 || sc >= scl.width || isCloudy(scl.data[sr * scl.width + sc] ?? 0)) continue
        const v = ndvi(refl(red.data[p]), refl(nir.data[p]))
        if (Number.isFinite(v)) { sum += v; n++ }
      }
      if (n) keptDays.get(a.id)!.push(dayNo(pic.date))
      if (n) out.push({ area_id: a.id, area_kind: a.kind, date: pic.date, ndvi: Math.round((sum / n) * 1000) / 1000, cloud: Math.round(cloud[i] * 100) / 100, scene_id: pic.id })
    })
  }
  opts.onProgress?.(todo.length, todo.length)
  return out
}

/** Colours for a spot compared with the rest of its own field. */
export const PATCH_COLOURS: Record<'weaker' | 'same' | 'stronger', [number, number, number]> = { weaker: [214, 96, 40], same: [236, 222, 150], stronger: [30, 120, 50] }
/** How far (NDVI) a spot must be from its field's middle value to count as weaker or stronger. */
export const PATCH_STEP = 0.07

export interface FarmPicture {
  date: string
  /** Map corners [[south, west], [north, east]]. */
  bounds: [[number, number], [number, number]]
  /** Pictures for the map: greenness, and spots weaker / stronger than the rest of their field. */
  greenUrl: string
  patchUrl: string
  cloud: number
}

/**
 * The newest clear picture over all the fields, drawn on a map-aligned grid (about 10 m) with only the inside of the
 * fields coloured. Cloudy spots are left grey. Runs on the phone; takes a few seconds.
 */
export async function latestFarmPicture(areas: GreenArea[], opts: { days?: number; maxCloud?: number; date?: string } = {}): Promise<FarmPicture | null> {
  if (!areas.length) return null
  const pts = areas.flatMap((a) => (a.boundary.type === 'Polygon' ? [a.boundary.coordinates] : a.boundary.coordinates).flatMap((p) => p[0]).map(([lng, lat]) => ({ lat, lng })))
  const tile = tileFor(pts)
  if (!tile) throw new Error('too-big')
  const polys = areas.map((a) => ringsOf(a.boundary, tile.zone))
  const all = polys.flatMap((pp) => pp.flatMap((poly) => poly[0]))
  const minE = Math.min(...all.map((p) => p[0])) - 30, maxE = Math.max(...all.map((p) => p[0])) + 30
  const minN = Math.min(...all.map((p) => p[1])) - 30, maxN = Math.max(...all.map((p) => p[1])) + 30
  // A chosen day: only that day's picture, and some cloud is allowed (it is left grey).
  // For a chosen day, pictures up to 4 days either side are tried, closest first.
  const shift = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)
  const from = opts.date ? shift(opts.date, -4) : new Date(Date.now() - (opts.days ?? 45) * 86400000).toISOString().slice(0, 10)
  let pictures = await listPictures(tile, from, opts.date ? shift(opts.date, 4) : undefined)
  if (opts.date) { const at = Date.parse(opts.date); pictures = [...pictures].sort((x, y) => Math.abs(Date.parse(x.date) - at) - Math.abs(Date.parse(y.date) - at)) }
  const maxCloud = opts.maxCloud ?? (opts.date ? 0.7 : 0.15)

  // Map-aligned output grid (about 10 m) and which field each cell belongs to.
  const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng)
  const south = Math.min(...lats), north = Math.max(...lats), west = Math.min(...lngs), east = Math.max(...lngs)
  const dLat = 10 / 111320, dLng = 10 / (111320 * Math.cos((((south + north) / 2) * Math.PI) / 180))
  const cols = Math.ceil((east - west) / dLng), rows = Math.ceil((north - south) / dLat)
  const fieldOf = new Int16Array(cols * rows).fill(-1)
  const utmE = new Float64Array(cols * rows), utmN = new Float64Array(cols * rows)
  const lonLat = areas.map((a) => (a.boundary.type === 'Polygon' ? [a.boundary.coordinates] : a.boundary.coordinates) as [number, number][][][])
  const boxes = lonLat.map((pp) => { const q = pp.flatMap((p) => p[0]); return [Math.min(...q.map((x) => x[0])), Math.max(...q.map((x) => x[0])), Math.min(...q.map((x) => x[1])), Math.max(...q.map((x) => x[1]))] })
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const lng = west + (c + 0.5) * dLng, lat = north - (r + 0.5) * dLat
    const i = r * cols + c
    for (let k = 0; k < areas.length; k++) {
      const b = boxes[k]
      if (lng < b[0] || lng > b[1] || lat < b[2] || lat > b[3]) continue
      if (lonLat[k].some(([outer, ...holes]) => insideRing([lng, lat], outer) && !holes.some((h) => insideRing([lng, lat], h)))) { fieldOf[i] = k; break }
    }
    if (fieldOf[i] >= 0) { const u = toUtm(lat, lng, tile.zone); utmE[i] = u.e; utmN[i] = u.n }
  }
  const inside = [...fieldOf.keys()].filter((i) => fieldOf[i] >= 0)

  for (const pic of pictures.slice(0, 12)) {
    const base = `${STORE}/${ROOT}/${tile.zone}/${tile.band}/${tile.square}/${pic.date.slice(0, 4)}/${Number(pic.date.slice(5, 7))}/${pic.id}`
    let scl
    try { scl = await readBand(`${base}/SCL.tif`, minE, maxE, minN, maxN) } catch { continue }
    const sAt = (e: number, n: number) => { const c = Math.floor((e - scl.ox) / scl.res) - scl.c0, r = Math.floor((scl.oy - n) / scl.res) - scl.r0; return c < 0 || r < 0 || c >= scl.width ? 0 : scl.data[r * scl.width + c] ?? 0 }
    let cloudy = 0
    for (const i of inside) if (isCloudy(sAt(utmE[i], utmN[i]))) cloudy++
    const cloud = inside.length ? cloudy / inside.length : 1
    if (cloud > maxCloud) continue
    const meta = await fetch(`${base}/${pic.id}.json`).then((r) => r.json()).catch(() => null) as { assets?: Record<string, { 'raster:bands'?: { scale?: number; offset?: number }[] }> } | null
    const band = meta?.assets?.red?.['raster:bands']?.[0]
    const saidDn = -((band?.offset ?? (pic.date >= '2022-01-25' ? -0.1 : 0)) / (band?.scale ?? 0.0001))
    let red, nir
    try { [red, nir] = await Promise.all([readBand(`${base}/B04.tif`, minE, maxE, minN, maxN), readBand(`${base}/B08.tif`, minE, maxE, minN, maxN)]) } catch { continue }
    const offsetDn = realOffset(saidDn, [red.data, nir.data])
    const refl = (dn: number) => (dn > 0 ? Math.max(0, dn - offsetDn) : NaN)
    const at = (b: typeof red, e: number, n: number) => { const c = Math.floor((e - b.ox) / b.res) - b.c0, r = Math.floor((b.oy - n) / b.res) - b.r0; return c < 0 || r < 0 || c >= b.width ? 0 : b.data[r * b.width + c] ?? 0 }
    const v = new Float32Array(cols * rows).fill(NaN)
    const perField: number[][] = areas.map(() => [])
    for (const i of inside) {
      if (isCloudy(sAt(utmE[i], utmN[i]))) continue
      const x = ndvi(refl(at(red, utmE[i], utmN[i])), refl(at(nir, utmE[i], utmN[i])))
      if (Number.isFinite(x)) { v[i] = x; perField[fieldOf[i]].push(x) }
    }
    const middle = perField.map((list) => { if (!list.length) return NaN; const q = [...list].sort((a, b) => a - b); return q[Math.floor(q.length / 2)] })
    const draw = (colour: (i: number) => [number, number, number] | null) => {
      const canvas = document.createElement('canvas'); canvas.width = cols; canvas.height = rows
      const ctx = canvas.getContext('2d')!; const img = ctx.createImageData(cols, rows)
      for (const i of inside) { const c = colour(i); img.data.set(c ? [...c, 235] : [200, 200, 200, 140], i * 4) }
      ctx.putImageData(img, 0, 0); return canvas.toDataURL('image/png')
    }
    const greenUrl = draw((i) => (Number.isFinite(v[i]) ? ndviColour(v[i]) : null))
    // The outer 10–20 m of a field mixes with trees, roads and fences next to it: it is not judged as a spot.
    const edge = (i: number) => {
      const c = i % cols, r = (i - c) / cols, f = fieldOf[i]
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        const cc = c + dc, rr = r + dr
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows || fieldOf[rr * cols + cc] !== f) return true
      }
      return false
    }
    const patchUrl = draw((i) => {
      if (!Number.isFinite(v[i])) return null
      if (edge(i)) return PATCH_COLOURS.same
      const d = v[i] - middle[fieldOf[i]]
      return PATCH_COLOURS[d < -PATCH_STEP ? 'weaker' : d > PATCH_STEP ? 'stronger' : 'same']
    })
    return { date: pic.date, bounds: [[north - rows * dLat, west], [north, west + cols * dLng]], greenUrl, patchUrl, cloud }
  }
  return null
}

/** The newest clear picture of the farm's fields for the map (kept for a few hours, not stored on the phone). */
export function useFarmPicture(farmId: string | undefined, areas: GreenArea[], enabled: boolean, date?: string | null) {
  const key = areas.map((a) => a.id).sort().join(',')
  return useQuery({
    queryKey: ['farm-picture', farmId, key, date ?? 'newest'],
    enabled: enabled && !!farmId && areas.length > 0,
    staleTime: 6 * 3600_000,
    gcTime: 12 * 3600_000,
    retry: 1,
    queryFn: () => latestFarmPicture(areas, date ? { date } : {}),
    placeholderData: (prev) => prev,
  })
}

// ---- saved history (table crop_health) ----

export interface SavedGreen { area_id: string; date: string; ndvi: number; cloud: number | null }

/** Saved greenness of one field or camp, oldest first. */
export function useAreaGreenness(areaId: string | undefined) {
  return useQuery({
    queryKey: ['crop_health', 'area', areaId],
    enabled: !!areaId,
    queryFn: async (): Promise<SavedGreen[]> => {
      const { data, error } = await supabase.from('crop_health').select('area_id, date, ndvi, cloud').eq('area_id', areaId!).order('date').limit(1000)
      if (error) throw new Error(error.message)
      return (data ?? []).map((r) => ({ ...r, ndvi: Number(r.ndvi), cloud: r.cloud == null ? null : Number(r.cloud) }))
    },
  })
}

/** The newest saved greenness of each field and camp of the farm (last 60 days). */
export function useLatestGreenness(farmId: string | undefined) {
  return useQuery({
    queryKey: ['crop_health', 'latest', farmId],
    enabled: !!farmId,
    queryFn: async () => {
      const since = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10)
      const { data, error } = await supabase.from('crop_health').select('area_id, date, ndvi').eq('farm_id', farmId!).gte('date', since).order('date', { ascending: false }).limit(5000)
      if (error) throw new Error(error.message)
      const latest = new Map<string, { date: string; ndvi: number }>()
      for (const r of data ?? []) if (!latest.has(r.area_id)) latest.set(r.area_id, { date: r.date, ndvi: Number(r.ndvi) })
      return latest
    },
  })
}

/** Dates already saved for these areas since `from`, as `${areaId}|${date}`. */
export async function savedKeys(farmId: string, from: string): Promise<Set<string>> {
  const out = new Set<string>()
  for (let page = 0; page < 20; page++) {
    const { data, error } = await supabase.from('crop_health').select('area_id, date').eq('farm_id', farmId).gte('date', from).order('date').range(page * 1000, page * 1000 + 999)
    if (error) throw new Error(error.message)
    for (const r of data ?? []) out.add(`${r.area_id}|${r.date}`)
    if ((data ?? []).length < 1000) break
  }
  return out
}

export async function saveGreenness(farmId: string, rows: GreenRow[]) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from('crop_health').upsert(rows.slice(i, i + 500).map((r) => ({ ...r, farm_id: farmId })), { onConflict: 'area_id,date' })
    if (error) throw new Error(error.message)
  }
}

/** Days with saved greenness for the farm in the last year, oldest first, each with the reading of every field seen that day. */
export function useGreennessDays(farmId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['crop_health', 'days', farmId],
    enabled: enabled && !!farmId,
    queryFn: async () => {
      const since = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10)
      const { data, error } = await supabase.from('crop_health').select('area_id, date, ndvi').eq('farm_id', farmId!).gte('date', since).order('date').limit(20000)
      if (error) throw new Error(error.message)
      const days = new Map<string, Map<string, number>>()
      for (const r of data ?? []) {
        if (!days.has(r.date)) days.set(r.date, new Map())
        days.get(r.date)!.set(r.area_id, Number(r.ndvi))
      }
      return [...days.entries()].map(([date, ndvi]) => ({ date, ndvi }))
    },
  })
}
