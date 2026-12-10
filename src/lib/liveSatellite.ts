// "Live satellite": the newest clear real-colour picture of the farm from the free Sentinel-2 satellite
// (a new picture every few days, 10 m squares). Drawn over the normal sharp photo, around the farm only.
// Runs on the phone; only the part of the picture over the farm is downloaded. No account, key or cost.
import { useQuery } from '@tanstack/react-query'
import type { MultiPolygon, Polygon } from 'geojson'
import { isCloudy } from './calc/cropHealth'
import { tileFor, toUtm } from './calc/utm'
import { listPictures } from './sentinel'

const STORE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
const ROOT = 'sentinel-s2-l2a-cogs'

export interface LivePicture {
  date: string
  /** Map corners [[south, west], [north, east]]. */
  bounds: [[number, number], [number, number]]
  url: string
  /** Share of the fields under cloud (0–1). */
  cloud: number
}

type Area = { boundary: Polygon | MultiPolygon }

/** How far around the fields the picture reaches (degrees, about 600 m). */
const PAD = 0.0055

async function readWindow(url: string, minE: number, maxE: number, minN: number, maxN: number, samples: number[]) {
  const { fromUrl } = await import('geotiff')
  const tiff = await fromUrl(url, { allowFullFile: false })
  const img = await tiff.getImage()
  const [ox, oy] = img.getOrigin()
  const res = img.getResolution()[0]
  const c0 = Math.max(0, Math.floor((minE - ox) / res)), c1 = Math.min(img.getWidth(), Math.ceil((maxE - ox) / res))
  const r0 = Math.max(0, Math.floor((oy - maxN) / res)), r1 = Math.min(img.getHeight(), Math.ceil((oy - minN) / res))
  const data = await img.readRasters({ window: [c0, r0, c1, r1], samples }) as unknown as ArrayLike<number>[]
  const width = c1 - c0, height = r1 - r0
  const at = (b: number, e: number, n: number) => {
    const c = Math.floor((e - ox) / res) - c0, r = Math.floor((oy - n) / res) - r0
    return c < 0 || r < 0 || c >= width || r >= height ? 0 : data[b][r * width + c] ?? 0
  }
  return { at }
}

/** The newest picture with (almost) no cloud over the fields, from the last `days` days. */
export async function latestLivePicture(areas: Area[], opts: { days?: number; maxCloud?: number } = {}): Promise<LivePicture | null> {
  const pts = areas.flatMap((a) => (a.boundary.type === 'Polygon' ? [a.boundary.coordinates] : a.boundary.coordinates).flatMap((p) => p[0]).map(([lng, lat]) => ({ lat, lng })))
  if (!pts.length) return null
  const tile = tileFor(pts)
  if (!tile) throw new Error('too-big')
  const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng)
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2
  const padLng = PAD / Math.cos((midLat * Math.PI) / 180)
  const south = Math.min(...lats) - PAD, north = Math.max(...lats) + PAD
  const west = Math.min(...lngs) - padLng, east = Math.max(...lngs) + padLng
  const corners = [[south, west], [south, east], [north, west], [north, east]].map(([la, lo]) => toUtm(la, lo, tile.zone))
  const minE = Math.min(...corners.map((c) => c.e)) - 20, maxE = Math.max(...corners.map((c) => c.e)) + 20
  const minN = Math.min(...corners.map((c) => c.n)) - 20, maxN = Math.max(...corners.map((c) => c.n)) + 20

  // A map-aligned grid of about 10 m; the picture's own squares are 10 m.
  const dLat = 10 / 111320, dLng = 10 / (111320 * Math.cos((midLat * Math.PI) / 180))
  const cols = Math.ceil((east - west) / dLng), rows = Math.ceil((north - south) / dLat)
  const utmE = new Float64Array(cols * rows), utmN = new Float64Array(cols * rows)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u = toUtm(north - (r + 0.5) * dLat, west + (c + 0.5) * dLng, tile.zone)
    utmE[r * cols + c] = u.e; utmN[r * cols + c] = u.n
  }
  // Cloud is judged over the fields only (a sample of points on their corners and centres is enough).
  const probes = pts.map((p) => toUtm(p.lat, p.lng, tile.zone))

  const from = new Date(Date.now() - (opts.days ?? 60) * 86400000).toISOString().slice(0, 10)
  const pictures = await listPictures(tile, from)
  for (const pic of pictures.slice(0, 12)) {
    const base = `${STORE}/${ROOT}/${tile.zone}/${tile.band}/${tile.square}/${pic.date.slice(0, 4)}/${Number(pic.date.slice(5, 7))}/${pic.id}`
    let scl
    try { scl = await readWindow(`${base}/SCL.tif`, minE, maxE, minN, maxN, [0]) } catch { continue }
    // SCL squares are 20 m; check every picture square over the whole window too, so a cloud next door counts a little.
    let cloudy = 0, n = 0
    for (const p of probes) { n++; if (isCloudy(scl.at(0, p.e, p.n))) cloudy++ }
    for (let i = 0; i < utmE.length; i += 37) { n++; if (isCloudy(scl.at(0, utmE[i], utmN[i]))) cloudy++ }
    const cloud = n ? cloudy / n : 1
    if (cloud > (opts.maxCloud ?? 0.08)) continue
    let tci
    try { tci = await readWindow(`${base}/TCI.tif`, minE, maxE, minN, maxN, [0, 1, 2]) } catch { continue }
    const canvas = document.createElement('canvas'); canvas.width = cols; canvas.height = rows
    const ctx = canvas.getContext('2d')!
    const img = ctx.createImageData(cols, rows)
    let filled = 0
    for (let i = 0; i < cols * rows; i++) {
      const R = tci.at(0, utmE[i], utmN[i]), G = tci.at(1, utmE[i], utmN[i]), B = tci.at(2, utmE[i], utmN[i])
      if (!R && !G && !B) continue // outside the satellite's strip
      img.data[i * 4] = R; img.data[i * 4 + 1] = G; img.data[i * 4 + 2] = B; img.data[i * 4 + 3] = 255
      filled++
    }
    if (filled < cols * rows * 0.5) continue
    ctx.putImageData(img, 0, 0)
    return { date: pic.date, bounds: [[north - rows * dLat, west], [north, west + cols * dLng]], url: canvas.toDataURL('image/png'), cloud }
  }
  return null
}

/** The live picture for the map (kept for a few hours, not stored on the phone). */
export function useLivePicture(farmId: string | undefined, areas: (Area & { id: string })[], enabled: boolean) {
  const key = areas.map((a) => a.id).sort().join(',')
  return useQuery({
    queryKey: ['live-picture', farmId, key],
    enabled: enabled && !!farmId && areas.length > 0,
    staleTime: 6 * 3600_000,
    gcTime: 12 * 3600_000,
    retry: 1,
    queryFn: () => latestLivePicture(areas),
  })
}
