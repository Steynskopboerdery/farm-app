// Crop health from Sentinel-2 satellite pictures (free, about every 5 days, 10 m pixels).
//   NDVI  = how green and leafy the crop is (vigour): (NIR - red) / (NIR + red)
//   NDRE  = uses the "red edge" band, follows the leaf's nitrogen better once the crop is thick: (NIR - red edge) / (NIR + red edge)
// Satellites cannot see phosphate or potassium: only a soil test shows those.

export const ndvi = (red: number, nir: number) => (nir + red > 0 ? (nir - red) / (nir + red) : NaN)
export const ndre = (redEdge: number, nir: number) => (nir + redEdge > 0 ? (nir - redEdge) / (nir + redEdge) : NaN)

/** Sentinel-2 scene classes that are not ground: no data, saturated, cloud shadow, cloud (3 kinds), snow. */
const NOT_GROUND = new Set([0, 1, 3, 8, 9, 10, 11])
export const isCloudy = (scl: number) => NOT_GROUND.has(scl)

export type Zone = 0 | 1 | 2 // 0 weaker, 1 average, 2 stronger (compared with the rest of the same field)

/** Splits a field's pixels into three equal-sized groups: the weakest third, the middle and the strongest third. */
export function zoneLimits(values: number[]): [number, number] {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b)
  if (!v.length) return [NaN, NaN]
  const at = (q: number) => v[Math.min(v.length - 1, Math.floor(q * v.length))]
  return [at(1 / 3), at(2 / 3)]
}
export const zoneOf = (value: number, [lo, hi]: [number, number]): Zone => (value < lo ? 0 : value < hi ? 1 : 2)

export interface ZonePlan { zone: Zone; hectares: number; rate: number; kg: number }

/**
 * A starting point for nitrogen per zone, for the agronomist to check: weaker parts get more, stronger parts less.
 * base: the planned rate for the field (kg product/ha); change: how much to move it up or down (0.2 = 20%).
 * Weak patches can also be weak for other reasons (wet soil, weeds, disease): look before spreading more there.
 */
export function nitrogenPlan(zoneHectares: [number, number, number], base: number, change = 0.2): ZonePlan[] {
  const factor = [1 + change, 1, 1 - change]
  return zoneHectares.map((ha, z) => {
    const rate = Math.round(base * factor[z])
    return { zone: z as Zone, hectares: ha, rate, kg: Math.round(rate * ha) }
  })
}

/** Colour for an NDVI value: brown (bare) → yellow → light green → dark green (thick, healthy). */
export function ndviColour(v: number): [number, number, number] {
  const stops: [number, [number, number, number]][] = [
    [0.1, [140, 90, 50]], [0.3, [220, 190, 80]], [0.5, [170, 210, 90]], [0.7, [60, 160, 60]], [0.9, [10, 90, 30]],
  ]
  if (!Number.isFinite(v)) return [0, 0, 0]
  if (v <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i++) {
    const [x1, c1] = stops[i], [x0, c0] = stops[i - 1]
    if (v <= x1) {
      const t = (v - x0) / (x1 - x0)
      return [0, 1, 2].map((k) => Math.round(c0[k] + t * (c1[k] - c0[k]))) as [number, number, number]
    }
  }
  return stops[stops.length - 1][1]
}

export const ZONE_COLOURS: [number, number, number][] = [[230, 120, 40], [240, 210, 90], [40, 140, 60]]

/** In words, for the farmer. */
export function vigourWord(meanNdvi: number): 'bare' | 'low' | 'medium' | 'good' | 'high' {
  if (!Number.isFinite(meanNdvi) || meanNdvi < 0.2) return 'bare'
  if (meanNdvi < 0.35) return 'low'
  if (meanNdvi < 0.55) return 'medium'
  if (meanNdvi < 0.75) return 'good'
  return 'high'
}

/** The picture folders of a month listed by the image store, newest first, one per day (latest processing). */
export function scenesFromListing(xml: string): { id: string; date: string }[] {
  const ids = [...xml.matchAll(/<Prefix>[^<]*\/(S2[ABC]_\w+?_(\d{8})_(\d+)_L2A)\/<\/Prefix>/g)].map((m) => ({ id: m[1], date: m[2], v: Number(m[3]) }))
  const byDay = new Map<string, { id: string; date: string; v: number }>()
  for (const s of ids) {
    const old = byDay.get(s.date)
    if (!old || s.v > old.v) byDay.set(s.date, s)
  }
  return [...byDay.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((s) => ({ id: s.id, date: `${s.date.slice(0, 4)}-${s.date.slice(4, 6)}-${s.date.slice(6, 8)}` }))
}
