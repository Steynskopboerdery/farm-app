import { describe, expect, it } from 'vitest'
import { soilAdvice } from './soilAdvice'

describe('soil advice', () => {
  const soil = { ph_kcl: 4.6, p_mg_kg: 18, k_mg_kg: 70, organic_c_pct: 1.0, clay_pct: 15 }
  it('wheat on an acid, low-P soil', () => {
    const a = soilAdvice(soil, 'wheat', 3)
    expect(a.n).toBe(75)
    expect(a.p).toBe(16) // 10.5 removal + 5.6 build-up
    expect(a.k).toBe(20)
    expect(a.limeT).toBe(1.5) // (5.0 - 4.6) × 3.5 = 1.4 → 1.5
    expect(a.notes).toContain('pLow')
  })
  it('gives less nitrogen after lucerne', () => {
    expect(soilAdvice(soil, 'wheat', 3, 'lucerne').n).toBe(40)
    expect(soilAdvice(soil, 'wheat', 3, 'lucerne').notes).toContain('afterLucerne')
  })
  it('caps malting barley nitrogen', () => {
    const a = soilAdvice(soil, 'barley', 4)
    expect(a.n).toBe(70)
    expect(a.notes).toContain('maltingCap')
  })
  it('canola wants a higher pH and more lime', () => {
    expect(soilAdvice(soil, 'canola', 2).limeT).toBe(3)
  })
  it('works from pH (water) and says what is missing', () => {
    const a = soilAdvice({ ph_water: 6.5 }, 'wheat')
    expect(a.phKcl).toBe(5.7)
    expect(a.limeT).toBe(0)
    expect(a.p).toBeNull()
    expect(a.notes).toEqual(expect.arrayContaining(['phFromWater', 'noP', 'noK']))
  })
  it('never goes below a starter dose of N', () => {
    expect(soilAdvice({ organic_c_pct: 2 }, 'wheat', 1, 'lucerne').n).toBe(20)
  })
})
