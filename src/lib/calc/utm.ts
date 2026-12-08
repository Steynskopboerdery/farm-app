// Map positions <-> UTM metres (the grid the Sentinel-2 satellite pictures use), and which picture tile covers a farm.
// Standard WGS84 Transverse Mercator formulas; accurate to well under a metre at farm scale.

const A = 6378137.0
const F = 1 / 298.257223563
const E2 = F * (2 - F)
const EP2 = E2 / (1 - E2)
const K0 = 0.9996
const rad = (d: number) => (d * Math.PI) / 180

export interface Utm { zone: number; south: boolean; e: number; n: number }

export function utmZone(lon: number): number {
  return Math.floor((lon + 180) / 6) + 1
}

/** lat/lng (degrees) → UTM easting/northing in metres, in the given zone (default: the zone of the point). */
export function toUtm(lat: number, lon: number, zone = utmZone(lon)): Utm {
  const phi = rad(lat)
  const lam0 = rad((zone - 1) * 6 - 180 + 3)
  const N = A / Math.sqrt(1 - E2 * Math.sin(phi) ** 2)
  const T = Math.tan(phi) ** 2
  const C = EP2 * Math.cos(phi) ** 2
  const Aa = Math.cos(phi) * (rad(lon) - lam0)
  const M = A * ((1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * phi
    - ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * phi)
    + ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * phi)
    - ((35 * E2 ** 3) / 3072) * Math.sin(6 * phi))
  const e = K0 * N * (Aa + ((1 - T + C) * Aa ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * EP2) * Aa ** 5) / 120) + 500000
  let n = K0 * (M + N * Math.tan(phi) * ((Aa * Aa) / 2 + ((5 - T + 9 * C + 4 * C * C) * Aa ** 4) / 24
    + ((61 - 58 * T + T * T + 600 * C - 330 * EP2) * Aa ** 6) / 720))
  const south = lat < 0
  if (south) n += 10000000
  return { zone, south, e, n }
}

/** UTM metres → lat/lng (degrees). */
export function fromUtm(u: Utm): { lat: number; lng: number } {
  const x = u.e - 500000
  const y = u.south ? u.n - 10000000 : u.n
  const M = y / K0
  const mu = M / (A * (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256))
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2))
  const phi1 = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu)
    + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu)
  const N1 = A / Math.sqrt(1 - E2 * Math.sin(phi1) ** 2)
  const T1 = Math.tan(phi1) ** 2
  const C1 = EP2 * Math.cos(phi1) ** 2
  const R1 = (A * (1 - E2)) / (1 - E2 * Math.sin(phi1) ** 2) ** 1.5
  const D = x / (N1 * K0)
  const lat = phi1 - ((N1 * Math.tan(phi1)) / R1) * ((D * D) / 2 - ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * EP2) * D ** 4) / 24
    + ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * EP2 - 3 * C1 * C1) * D ** 6) / 720)
  const lng = (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * EP2 + 24 * T1 * T1) * D ** 5) / 120) / Math.cos(phi1)
  return { lat: (lat * 180) / Math.PI, lng: (u.zone - 1) * 6 - 180 + 3 + (lng * 180) / Math.PI }
}

const BANDS = 'CDEFGHJKLMNPQRSTUVWX'
const COLS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ']
const ROWS = 'ABCDEFGHJKLMNPQRSTUV'

/** Sentinel-2 tile name (MGRS 100 km square), e.g. "34HDH", for a UTM point. */
export function mgrsSquare(lat: number, u: Utm): { zone: number; band: string; square: string; e0: number; n0: number } {
  const band = BANDS[Math.min(19, Math.max(0, Math.floor((lat + 80) / 8)))]
  const col = COLS[(u.zone - 1) % 3][Math.floor(u.e / 100000) - 1]
  const row = ROWS[(Math.floor(u.n / 100000) + (u.zone % 2 === 0 ? 5 : 0)) % 20]
  return { zone: u.zone, band, square: col + row, e0: Math.floor(u.e / 100000) * 100000, n0: Math.floor(u.n / 100000) * 100000 }
}

/** Sentinel-2 tiles are 109.8 km wide, so neighbouring tiles overlap by 9.8 km. */
const TILE = 109800

/**
 * The picture tile that holds a whole area (given as lat/lng points), e.g. one field or the whole farm.
 * Returns null if the area is too big to fit in one tile.
 */
export function tileFor(points: { lat: number; lng: number }[]): { name: string; zone: number; band: string; square: string } | null {
  if (!points.length) return null
  const lat = points.reduce((a, p) => a + p.lat, 0) / points.length
  const lng = points.reduce((a, p) => a + p.lng, 0) / points.length
  const zone = utmZone(lng)
  const us = points.map((p) => toUtm(p.lat, p.lng, zone))
  const minE = Math.min(...us.map((u) => u.e)), maxE = Math.max(...us.map((u) => u.e))
  const minN = Math.min(...us.map((u) => u.n)), maxN = Math.max(...us.map((u) => u.n))
  // A tile starts at a 100 km line and runs 109.8 km, so try the squares at and just below/left of the area.
  for (const e0 of [Math.floor(minE / 100000) * 100000, Math.floor(minE / 100000) * 100000 - 100000]) {
    for (const n0 of [Math.floor(minN / 100000) * 100000, Math.floor(minN / 100000) * 100000 - 100000]) {
      if (minE >= e0 && maxE <= e0 + TILE && minN >= n0 && maxN <= n0 + TILE) {
        const sq = mgrsSquare(lat, { zone, south: lat < 0, e: e0 + 1, n: n0 + 1 })
        return { name: `${zone}${sq.band}${sq.square}`, zone, band: sq.band, square: sq.square }
      }
    }
  }
  return null
}
