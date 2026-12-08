import { describe, expect, it } from 'vitest'
import { isCloudy, ndre, ndvi, ndviColour, nitrogenPlan, scenesFromListing, vigourWord, zoneLimits, zoneOf } from './cropHealth'

describe('indexes', () => {
  it('NDVI is high for a green crop and low for bare soil', () => {
    expect(ndvi(400, 3600)).toBeCloseTo(0.8)
    expect(ndvi(1500, 2000)).toBeCloseTo(0.143, 2)
    expect(Number.isNaN(ndvi(0, 0))).toBe(true)
  })
  it('NDRE uses the red edge band', () => expect(ndre(1800, 3600)).toBeCloseTo(0.333, 2))
  it('knows cloud and shadow from ground', () => {
    expect(isCloudy(9)).toBe(true)
    expect(isCloudy(3)).toBe(true)
    expect(isCloudy(4)).toBe(false)
  })
})

describe('zones', () => {
  const values = Array.from({ length: 90 }, (_, i) => i / 100)
  const lim = zoneLimits(values)
  it('splits a field into thirds', () => {
    expect(values.filter((v) => zoneOf(v, lim) === 0)).toHaveLength(30)
    expect(values.filter((v) => zoneOf(v, lim) === 2)).toHaveLength(30)
  })
  it('ignores missing pixels', () => expect(zoneLimits([NaN, NaN])).toEqual([NaN, NaN]))
})

describe('nitrogenPlan', () => {
  it('gives weaker parts more and stronger parts less', () => {
    const p = nitrogenPlan([10, 20, 10], 150, 0.2)
    expect(p.map((z) => z.rate)).toEqual([180, 150, 120])
    expect(p.reduce((a, z) => a + z.kg, 0)).toBe(1800 + 3000 + 1200)
  })
})

it('colours and words', () => {
  expect(ndviColour(0.9)).toEqual([10, 90, 30])
  expect(ndviColour(0)).toEqual([140, 90, 50])
  expect(vigourWord(0.6)).toBe('good')
  expect(vigourWord(0.1)).toBe('bare')
})

it('reads the image store listing, one picture per day, newest first', () => {
  const xml = ['S2A_34HDG_20261202_2_L2A', 'S2B_34HDG_20261202_0_L2A', 'S2B_34HDG_20261205_0_L2A', 'S2C_34HDG_20261207_0_L2A']
    .map((id) => `<CommonPrefixes><Prefix>sentinel-s2-l2a-cogs/34/H/DG/2026/12/${id}/</Prefix></CommonPrefixes>`).join('')
  expect(scenesFromListing(xml)).toEqual([
    { id: 'S2C_34HDG_20261207_0_L2A', date: '2026-12-07' },
    { id: 'S2B_34HDG_20261205_0_L2A', date: '2026-12-05' },
    { id: 'S2A_34HDG_20261202_2_L2A', date: '2026-12-02' },
  ])
})
