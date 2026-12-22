import { describe, expect, it } from 'vitest'
import {
  achievedShare, fanFactors, rainAtChances, tercileOdds, autumnBreak, ensoAnalogs, ensoPhase, ensoTilt, gaugeFactor, inRand, marginGrid, monthNormals, potentialYield,
  priceOutlook, widenRain, cropShare, restOfSeason, trackRecord, quantile, rainByYear, rainStats, seasonSoFar, slope, yieldScenarios, type YearClimate,
} from './outlook'

const year = (growingMonthMm: number, breakDate: string | null = '04-10', frostJuly = 0): YearClimate => ({
  rain: Array.from({ length: 12 }, (_, m) => (m >= 3 && m <= 9 ? growingMonthMm : 10)),
  tmin: Array(12).fill(8), tmax: Array(12).fill(22),
  frost: Array.from({ length: 12 }, (_, m) => (m === 6 ? frostJuly : 0)), breakDate,
})

describe('basics', () => {
  it('quantile and slope', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3)
    expect(quantile([0, 10], 0.2)).toBe(2)
    expect(slope([0, 1, 2, 3], [1, 3, 5, 7])).toBe(2)
  })
})

describe('rain history', () => {
  const years = { 2001: year(30), 2002: year(40), 2003: year(50), 2004: year(60), 2005: year(70) }
  it('growing-season rain per year (April–October = 7 months)', () => {
    expect(rainByYear(years).map((r) => r.mm)).toEqual([210, 280, 350, 420, 490])
  })
  it('incomplete years are left out', () => {
    const y = year(50)
    y.rain[8] = null
    expect(rainByYear({ ...years, 2006: y })).toHaveLength(5)
  })
  it('dry / normal / wet, and the trend per decade', () => {
    const s = rainStats(rainByYear(years))
    expect([s.dry, s.normal, s.wet]).toEqual([266, 350, 434])
    expect(s.perDecade).toBe(700)   // +70 mm a year in this made-up series
    expect(s.driest[0]).toEqual({ year: 2001, mm: 210 })
  })
  it('month normals and frost chance', () => {
    const n = monthNormals({ 2001: year(30, null, 2), 2002: year(50, null, 0) })
    expect(n[6]).toMatchObject({ rain: 40, tmin: 8, tmax: 22, frostChance: 50 })
  })
  it('autumn break: early, usual and late dates', () => {
    const b = autumnBreak({ 1: year(1, '03-10'), 2: year(1, '04-01'), 3: year(1, '04-20'), 4: year(1, '05-15'), 5: year(1, null) })
    expect(b).toMatchObject({ usual: '04-11', years: 4 })  // midway between 1 and 20 April
  })
  it('scales satellite rain to the farm gauge where both have readings', () => {
    expect(gaugeFactor([{ month: '2026-06', gauge: 80, satellite: 100 }, { month: '2026-07', gauge: 70, satellite: 100 }])).toEqual({ factor: 0.75, months: 2 })
    expect(gaugeFactor([{ month: '2026-06', gauge: 80, satellite: 100 }])).toEqual({ factor: 1, months: 1 })
  })
})

describe('El Niño / La Niña', () => {
  it('phase from the index', () => {
    expect([ensoPhase(1.2), ensoPhase(0.2), ensoPhase(-0.7)]).toEqual(['elNino', 'neutral', 'laNina'])
  })
  it('compares rain in each phase with the overall median, and weights by the forecast', () => {
    const rows = [{ year: 1, mm: 200 }, { year: 2, mm: 300 }, { year: 3, mm: 300 }, { year: 4, mm: 400 }]
    const oni = [{ season: 'MJJ', year: 1, anom: 1 }, { season: 'MJJ', year: 2, anom: 0 }, { season: 'MJJ', year: 3, anom: 0.1 }, { season: 'MJJ', year: 4, anom: -1 }]
    const a = ensoAnalogs(rows, oni)
    expect(a).toEqual({ elNino: { years: 1, percentOfNormal: 67 }, neutral: { years: 2, percentOfNormal: 100 }, laNina: { years: 1, percentOfNormal: 133 } })
    expect(ensoTilt(a, { elNino: 17, neutral: 70, laNina: 13 })).toBe(99)
  })
})

describe('yields', () => {
  it('canola: (300 − 110 mm) × 15 kg/mm = 2.85 t/ha potential', () => {
    expect(potentialYield('canola', 300)).toBeCloseTo(2.85)
    expect(potentialYield('canola', 90)).toBe(0)
    expect(potentialYield('rooibos', 300)).toBeNull()
  })
  it('uses the farm’s own results when there are harvests, else 60%', () => {
    expect(achievedShare([])).toEqual({ share: 0.6, from: 0 })
    // 1.8 t/ha in a 300 mm year = 63% of 2.85
    expect(achievedShare([{ crop: 'canola', tPerHa: 1.8, seasonRainMm: 300 }])).toEqual({ share: 0.63, from: 1 })
  })
  it('dry / normal / wet yields', () => {
    expect(yieldScenarios('canola', { dry: 230, normal: 330, wet: 450 }, 0.6)).toEqual({ dry: 1.08, normal: 1.98, wet: 3.06 })
  })
  it('each crop gets its own share, leaning on the farm while there are few seasons', () => {
    const rec = [
      { crop: 'wheat', tPerHa: 3.42, seasonRainMm: 300, year: 2025 },   // 90% of 3.8
      { crop: 'canola', tPerHa: 1.425, seasonRainMm: 300, year: 2025 }, // 50% of 2.85
    ]
    // farm middle = 70%; one season counts a third
    expect(cropShare(rec, 'wheat')).toEqual({ share: 0.77, seasons: 1 })
    expect(cropShare(rec, 'canola')).toEqual({ share: 0.63, seasons: 1 })
    expect(cropShare(rec, 'barley')).toEqual({ share: 0.7, seasons: 0 })
    expect(cropShare([], 'wheat')).toEqual({ share: 0.6, seasons: 0 })
    // two fields in one season still count as one season
    expect(cropShare([...rec, { ...rec[0] }], 'wheat').seasons).toBe(1)
  })
})

describe('this season', () => {
  const fifty = Array(12).fill(0).map((_, m) => (m >= 3 && m <= 6 ? 50 : 0))
  it('rain so far plus whole past blocks for the rest', () => {
    // End of July: April–July fell (200 mm), August–October brought 120 and 180 mm in the two past years.
    const c = seasonSoFar(fifty, '2026-07-31', { 1: year(40), 2: year(60) })
    expect(c).toMatchObject({ soFar: 200, dry: 328, normal: 350, wet: 373, finished: false })
  })
  it('one dry and one wet month cancel out instead of adding up to a dry year', () => {
    const swap = (a: number, b: number): YearClimate => ({ ...year(0), rain: Array(12).fill(0).map((_, m) => (m === 8 ? a : m === 9 ? b : 0)) })
    const c = seasonSoFar(Array(12).fill(0), '2026-08-31', { 1: swap(100, 0), 2: swap(0, 100), 3: swap(50, 50) })
    expect([c.dry, c.normal, c.wet]).toEqual([100, 100, 100])
  })
  it('counts the rest of a part month', () => {
    // 15 of 30 June days gone: half of June is still to come, plus July–October at 60 mm.
    expect(restOfSeason({ 1: year(60) }, '2026-06-15')).toEqual([{ year: 1, mm: 270 }])
  })
  it('before April the whole season is still to come; after October nothing is', () => {
    expect(restOfSeason({ 1: year(60) }, '2026-02-10')[0].mm).toBe(420)
    expect(seasonSoFar(Array(12).fill(10), '2026-12-18', { 1: year(60) })).toMatchObject({ soFar: 70, dry: 70, normal: 70, wet: 70, finished: true })
  })
  it('never uses the current year itself, or years with gaps, as a past year', () => {
    const gap = year(60); gap.rain[8] = null
    expect(restOfSeason({ 2026: year(99), 2: gap, 3: year(60) }, '2026-07-31').map((r) => r.year)).toEqual([3])
  })
  it('track record: needs enough years, and the miss shrinks to nothing as a steady season fills up', () => {
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [1990 + i, year(30 + ((i * 7) % 20))]))
    const r = trackRecord(many)
    expect(r).toHaveLength(7)
    expect(r[0]).toMatchObject({ after: null, seasons: 15 })
    expect(r[6].miss).toBeLessThan(r[0].miss)
    expect(r[6].width).toBeLessThan(r[0].width)
    expect(trackRecord({ 2001: year(30) })).toEqual([])
  })
})

describe('prices', () => {
  const months = (n: number, f: (i: number) => number): [string, number][] =>
    Array.from({ length: n }, (_, i) => [`${2016 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, f(i)])
  it('spreads dry and wet amounts around the normal', () => {
    expect(widenRain({ dry: 200, normal: 250, wet: 320 })).toEqual({ dry: 188, normal: 250, wet: 338 })
  })
  it('converts to Rand month by month', () => {
    expect(inRand([['2026-08', 100], ['2026-09', 200]], [['2026-09', 16.5]])).toEqual([['2026-09', 3300]])
  })
  it('a steady 10% a year rise: last year +10%, trend +10%, likely today’s price (trend left out: tested on past prices)', () => {
    const o = priceOutlook(months(72, (i) => 1000 * Math.pow(1.1, i / 12)))!
    expect(o.changeLastYear).toBe(10)
    expect(o.trendPerYear).toBe(10)
    expect(o.likely).toBe(1)
    expect(o.low).toBeLessThanOrEqual(o.likely)
    expect(o.high).toBeGreaterThanOrEqual(o.likely)
  })
  it('needs two years of prices', () => {
    expect(priceOutlook(months(12, () => 5))).toBeNull()
  })
  it('profit grid: 100 ha, 1.8 t/ha, R9 000/t, R6 500/ha costs = R970 000', () => {
    const g = marginGrid(100, { dry: 1.2, normal: 1.8, wet: 2.4 }, { low: 8000, likely: 9000, high: 10000 }, 6500)
    expect(g.normal.likely).toBe(970_000)
    expect(g.dry.low).toBe(310_000)
  })
})

describe('chances', () => {
  const rows = Array.from({ length: 11 }, (_, i) => ({ year: 2000 + i, mm: 300 + i * 10 }))
  it('gives the rain reached in 9, 7, 5, 3 and 1 years in 10', () => {
    expect(rainAtChances(rows)).toEqual([
      { chance: 90, mm: 300 }, { chance: 70, mm: 325 }, { chance: 50, mm: 350 }, { chance: 30, mm: 375 }, { chance: 10, mm: 400 },
    ])
    expect(rainAtChances(rows, 0.5)[2].mm).toBe(175)
    expect(rainAtChances(rows, 1, 1)[0].mm).toBe(310)
    expect(rainAtChances([])).toEqual([])
  })
  it('turns the El Niño outlook into dry / normal / wet odds that add to 100', () => {
    // El Niño winters were the dry years, La Niña the wet ones.
    const oni = rows.map((r) => ({ season: 'MJJ', year: r.year, anom: r.mm < 335 ? 1 : r.mm > 365 ? -1 : 0 }))
    const allEl = tercileOdds(rows, oni, { elNino: 100, neutral: 0, laNina: 0 })!
    expect(allEl.drier).toBe(100)
    const even = tercileOdds(rows, oni, { elNino: 34, neutral: 33, laNina: 33 })!
    expect(even.drier + even.normal + even.wetter).toBe(100)
    expect(Math.abs(even.drier - 33)).toBeLessThan(3)
    expect(tercileOdds(rows, oni, null)).toBeNull()
    expect(tercileOdds(rows.slice(0, 4), oni, { elNino: 1, neutral: 1, laNina: 1 })).toBeNull()
  })
  it('falls back to even odds for a phase with too few past years', () => {
    const oni = rows.map((r) => ({ season: 'MJJ', year: r.year, anom: 0 }))
    expect(tercileOdds(rows, oni, { elNino: 100, neutral: 0, laNina: 0 })).toEqual({ drier: 33, normal: 34, wetter: 33 })
  })
  it('widens the price fan to about 9 years in 10', () => {
    const f = fanFactors({ low: 0.9, likely: 1, high: 1.1 })
    expect(f.outerHigh).toBeGreaterThan(1.1)
    expect(f.outerLow).toBeLessThan(0.9)
  })
})
