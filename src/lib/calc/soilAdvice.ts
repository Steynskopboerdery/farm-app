// Fertiliser and lime starting points from a soil test, for winter grain in the Western Cape.
// ROUGH guide numbers to discuss with the agronomist (e.g. SSK), not a recommendation:
//   N  = target yield × N per ton, less what lucerne / lupins / organic matter leave behind
//   P  = what the crop takes off (kg P per ton) plus some build-up when Bray-1 P is low
//   K  = by soil K band
//   lime = how far pH (KCl) is below the crop's target, more on heavier (clay) soil, max 4 t/ha a year

export type AdviceCrop = 'wheat' | 'barley' | 'canola' | 'oats' | 'lupins'
export const ADVICE_CROPS: AdviceCrop[] = ['wheat', 'barley', 'canola', 'oats', 'lupins']

/** Default target yields (t/ha), from the farm's own averages. */
export const DEFAULT_YIELD: Record<AdviceCrop, number> = { wheat: 3, barley: 3, canola: 2, oats: 3, lupins: 1.8 }
const N_PER_T: Record<AdviceCrop, number> = { wheat: 25, barley: 20, canola: 45, oats: 22, lupins: 0 }
const P_PER_T: Record<AdviceCrop, number> = { wheat: 3.5, barley: 3.5, canola: 6, oats: 3.5, lupins: 4 }
const PH_TARGET: Record<AdviceCrop, number> = { wheat: 5.0, barley: 5.5, canola: 5.5, oats: 5.0, lupins: 4.8 }
const N_MAX: Partial<Record<AdviceCrop, number>> = { barley: 70 } // malting barley: too much N pushes protein over 11.5 %

export interface SoilValues { ph_kcl?: number | null; ph_water?: number | null; p_mg_kg?: number | null; k_mg_kg?: number | null; organic_c_pct?: number | null; clay_pct?: number | null; acid_sat_pct?: number | null }
export type Before = 'lucerne' | 'lupins' | 'other'
export type AdviceNote = 'afterLucerne' | 'afterLupins' | 'organicC' | 'maltingCap' | 'pLow' | 'pHigh' | 'kLow' | 'phFromWater' | 'acidSat' | 'noPh' | 'noP' | 'noK' | 'legume'

export interface Advice { n: number; p: number | null; k: number | null; limeT: number | null; phKcl: number | null; phTarget: number; notes: AdviceNote[] }

const r5 = (x: number) => Math.round(x / 5) * 5

export function soilAdvice(s: SoilValues, crop: AdviceCrop, yieldT = DEFAULT_YIELD[crop], before: Before = 'other'): Advice {
  const notes: AdviceNote[] = []
  // N
  let n = yieldT * N_PER_T[crop]
  if (crop === 'lupins') { notes.push('legume'); n = 10 }
  else {
    if (before === 'lucerne') { n -= 35; notes.push('afterLucerne') }
    if (before === 'lupins') { n -= 20; notes.push('afterLupins') }
    if ((s.organic_c_pct ?? 0) >= 1.5) { n -= 10; notes.push('organicC') }
    const max = N_MAX[crop]
    if (max && n > max) { n = max; notes.push('maltingCap') }
    n = Math.max(20, n)
  }
  // P (Bray-1, mg/kg)
  let p: number | null = null
  if (s.p_mg_kg == null) notes.push('noP')
  else {
    p = P_PER_T[crop] * yieldT
    if (s.p_mg_kg < 25) { p += Math.min(20, (25 - s.p_mg_kg) * 0.8); notes.push('pLow') }
    else if (s.p_mg_kg > 40) { p *= 0.5; notes.push('pHigh') }
    p = Math.round(p)
  }
  // K (mg/kg)
  let k: number | null = null
  if (s.k_mg_kg == null) notes.push('noK')
  else {
    k = s.k_mg_kg < 60 ? 30 : s.k_mg_kg < 80 ? 20 : s.k_mg_kg < 100 ? 10 : 0
    if (k >= 20) notes.push('kLow')
  }
  // lime
  let ph = s.ph_kcl ?? null
  if (ph == null && s.ph_water != null) { ph = Math.round((s.ph_water - 0.8) * 100) / 100; notes.push('phFromWater') }
  const target = PH_TARGET[crop]
  let limeT: number | null = null
  if (ph == null) notes.push('noPh')
  else {
    const clay = s.clay_pct ?? 15
    limeT = ph < target ? Math.min(4, Math.round((target - ph) * (2 + clay / 10) * 2) / 2) : 0
  }
  if ((s.acid_sat_pct ?? 0) > 8) notes.push('acidSat')
  return { n: r5(n), p, k, limeT, phKcl: ph, phTarget: target, notes }
}
