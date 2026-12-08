// Makes the geology and water layers for any farm from its drawn fields and camps.
// Heights: Copernicus GLO-30 (free, 30 m) through the app's own server (/api/dem). Rocks: Macrostrat (/api/geology).
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { supabase } from '../supabase'
import type { Grid } from './grid'
import { runStudy, type RockUnit, type Study, type StudyArea } from './study'

const ARC = 1 / 3600 // Copernicus 30 m cells are one arc-second

/** File name of the Copernicus height tile holding the 1° square whose south-west corner is (lat, lng). */
export function demTileName(lat: number, lng: number) {
  const la = Math.floor(lat), lo = Math.floor(lng)
  const ns = `${la < 0 ? 'S' : 'N'}${String(Math.abs(la)).padStart(2, '0')}`
  const ew = `${lo < 0 ? 'W' : 'E'}${String(Math.abs(lo)).padStart(3, '0')}`
  return `Copernicus_DSM_COG_10_${ns}_00_${ew}_00_DEM`
}

/** Corners of everything drawn, plus a margin in km (for the streams that flow in from outside). */
export function studyBox(areas: StudyArea[], marginKm = 2.5) {
  const pts = areas.flatMap((a) => (a.boundary.type === 'Polygon' ? [a.boundary.coordinates] : a.boundary.coordinates).flatMap((p) => p[0]))
  const lngs = pts.map((p) => p[0]), lats = pts.map((p) => p[1])
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2
  const mLat = marginKm / 111, mLng = marginKm / (111 * Math.cos((midLat * Math.PI) / 180))
  return { west: Math.min(...lngs) - mLng, east: Math.max(...lngs) + mLng, south: Math.min(...lats) - mLat, north: Math.max(...lats) + mLat }
}

export async function loadHeights(box: ReturnType<typeof studyBox>, base = ''): Promise<Grid> {
  const { fromUrl } = await import('geotiff')
  const west = Math.floor(box.west / ARC) * ARC, north = Math.ceil(box.north / ARC) * ARC
  const w = Math.ceil((box.east - west) / ARC), h = Math.ceil((north - box.south) / ARC)
  if (w * h > 1_500_000) throw new Error('too-big')
  const z = new Float32Array(w * h).fill(NaN)
  for (let la = Math.floor(box.south); la <= Math.floor(box.north); la++) for (let lo = Math.floor(box.west); lo <= Math.floor(box.east); lo++) {
    const name = demTileName(la, lo)
    let img
    try { img = await (await fromUrl(`${base}/api/dem/${name}.tif`, { allowFullFile: false })).getImage() } catch { continue } // sea: no tile
    const [ox, oy] = img.getOrigin(), [rx, ryNeg] = img.getResolution(), ry = Math.abs(ryNeg)
    const cw = img.getWidth(), ch = img.getHeight()
    const c0 = Math.max(0, Math.floor((box.west - ox) / rx) - 1), c1 = Math.min(cw, Math.ceil((box.east - ox) / rx) + 1)
    const r0 = Math.max(0, Math.floor((oy - north) / ry) - 1), r1 = Math.min(ch, Math.ceil((oy - box.south) / ry) + 1)
    if (c1 <= c0 || r1 <= r0) continue
    const [d] = await img.readRasters({ window: [c0, r0, c1, r1], samples: [0] }) as unknown as ArrayLike<number>[]
    const tw = c1 - c0
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      const lng = west + (c + 0.5) * ARC, lat = north - (r + 0.5) * ARC
      const tc = Math.floor((lng - ox) / rx) - c0, tr = Math.floor((oy - lat) / ry) - r0
      if (tc >= 0 && tc < tw && tr >= 0 && tr < r1 - r0) z[r * w + c] = d[tr * tw + tc]
    }
  }
  let any = false
  for (let i = 0; i < z.length; i++) { if (Number.isFinite(z[i])) any = true; else z[i] = 0 }
  if (!any) throw new Error('no-heights')
  return { w, h, west, north, dLng: ARC, dLat: ARC, z }
}

interface MacroFeature { geometry: Polygon | MultiPolygon; properties: { map_id?: number; name?: string; strat_name?: string; lith?: string; descrip?: string; color?: string } }

/** Rock units (national geology maps via Macrostrat) under a 4 × 4 grid of points across the box. Empty if not found. */
export async function loadRocks(box: ReturnType<typeof studyBox>, base = ''): Promise<RockUnit[]> {
  const ask = async (lat: number, lng: number, scale: string) => {
    const r = await fetch(`${base}/api/geology?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}&scale=${scale}`)
    if (!r.ok) return [] as MacroFeature[]
    const j = await r.json() as { features?: MacroFeature[]; success?: { data?: { features?: MacroFeature[] } } }
    return j.features ?? j.success?.data?.features ?? []
  }
  const midLat = (box.north + box.south) / 2, midLng = (box.east + box.west) / 2
  let scale = ''
  for (const s of ['large', 'medium', 'small']) { if ((await ask(midLat, midLng, s)).length) { scale = s; break } }
  if (!scale) return []
  const seen = new Map<string, RockUnit>()
  const pts: [number, number][] = []
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) pts.push([box.south + ((a + 0.5) / 4) * (box.north - box.south), box.west + ((b + 0.5) / 4) * (box.east - box.west)])
  const results = await Promise.all(pts.map(([la, lo]) => ask(la, lo, scale).catch(() => [] as MacroFeature[])))
  for (const f of results.flat()) {
    if (!f?.geometry || !/Polygon/.test(f.geometry.type)) continue
    const p = f.properties ?? {}
    const id = String(p.map_id ?? JSON.stringify(f.geometry).slice(0, 80))
    if (seen.has(id)) continue
    seen.set(id, { name: p.strat_name || p.name || 'Rock unit', lith: p.lith, descrip: p.descrip, colour: p.color, geometry: f.geometry })
  }
  return [...seen.values()]
}

export type Progress = 'heights' | 'rocks' | 'working' | 'saving'

const META: Record<keyof Study, { name: string; name_af: string; style: string; sort: number; note: string }> = {
  targets: { name: 'Groundwater targets (desk study)', name_af: 'Grondwaterteikens (lessenaarstudie)', style: 'targets', sort: 1, note: 'Five places most likely to have groundwater, ranked, with the reason. A desk study for discussion with a geohydrologist, not a site survey.' },
  geology: { name: 'Geology', name_af: 'Geologie', style: 'geology', sort: 2, note: 'Rock types from the national geology map. Boundaries are accurate to roughly 0.5–1 km at this scale.' },
  drainage: { name: 'Drainage lines', name_af: 'Dreineringslyne', style: 'drainage', sort: 3, note: 'Where water runs, worked out from 30 m elevation data. Thick lines drain more than 60 ha.' },
  wet: { name: 'Wet valley floors', name_af: 'Nat valleibodems', style: 'wet', sort: 4, note: 'Flat ground where runoff gathers: likely wet in winter, shallow water or seeps.' },
  ridges: { name: 'Ridges (harder rock)', name_af: 'Riwwe (harder rots)', style: 'ridges', sort: 5, note: 'Ground standing 8 m or more above its surroundings: harder rock near the surface, often a sandstone bed.' },
  contours: { name: 'Contours (10 m)', name_af: 'Kontoere (10 m)', style: 'contours', sort: 6, note: 'Height lines every 10 m (thicker every 50 m), from 30 m satellite elevation data.' },
  heights: { name: 'High and low points', name_af: 'Hoë en lae punte', style: 'heights', sort: 7, note: 'Highest hills and the lowest point where the main stream leaves the farm.' },
  fields: { name: 'Field numbers', name_af: 'Landnommers', style: 'field_labels', sort: 8, note: 'Field numbers at the centre of each drawn field outline.' },
}

/** Works out all layers for the farm and saves them (the previous version is kept hidden as prev_<key>). */
export async function makeFarmLayers(farmId: string, areas: StudyArea[], onProgress: (p: Progress) => void): Promise<Study> {
  if (!areas.length) throw new Error('no-fields')
  const box = studyBox(areas)
  onProgress('heights')
  const grid = await loadHeights(box)
  onProgress('rocks')
  const rocks = await loadRocks(box).catch(() => [])
  onProgress('working')
  await new Promise((r) => setTimeout(r, 30)) // let the screen show the message first
  const study = runStudy(grid, areas, rocks)
  onProgress('saving')
  const today = new Date().toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
  const source = `Desk study made in the app on ${today}: Copernicus GLO-30 elevation (30 m)${rocks.length ? ', national geology map via Macrostrat (CC-BY 4.0)' : ''}.`
  const { data: old } = await supabase.from('map_layers').select('*').eq('farm_id', farmId).is('deleted_at', null)
  for (const key of Object.keys(META) as (keyof Study)[]) {
    const data = study[key]
    const prev = (old ?? []).find((r) => r.key === key)
    if (prev) {
      const { error } = await supabase.from('map_layers').upsert({
        farm_id: farmId, key: `prev_${key}`, name: `${prev.name} (previous)`, name_af: prev.name_af, style: prev.style, sort: prev.sort + 100,
        source: prev.source, note: prev.note, geojson: prev.geojson, deleted_at: new Date().toISOString(),
      }, { onConflict: 'farm_id,key' })
      if (error) throw error
    }
    if (!data || !(data.features as Feature[]).length) continue // nothing found (e.g. no rock map here): keep what was there
    const m = META[key]
    const { error } = await supabase.from('map_layers').upsert({
      farm_id: farmId, key, name: m.name, name_af: m.name_af, style: m.style, sort: m.sort, note: m.note, source,
      geojson: data as never, deleted_at: null,
    }, { onConflict: 'farm_id,key' })
    if (error) throw error
  }
  return study
}
