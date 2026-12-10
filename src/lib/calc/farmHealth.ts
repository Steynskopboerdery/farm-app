import { vigourWord } from './cropHealth'

export type HealthClass = 'weak' | 'watch' | 'good' | 'bare'

/** Weak = thin crop, watch = medium, good = good or thick; bare = no green crop (stubble, bare soil). */
export function healthClass(ndvi: number): HealthClass {
  const v = vigourWord(ndvi)
  if (v === 'bare') return 'bare'
  if (v === 'low') return 'weak'
  if (v === 'medium') return 'watch'
  return 'good'
}

/** Share of the hectares in each class, from each field's newest greenness reading. Fields without a reading or size are left out. */
export function farmHealth(fields: { hectares: number | null; ndvi: number | null }[]): { weak: number; watch: number; good: number; bare: number; ha: number } {
  const ha = { weak: 0, watch: 0, good: 0, bare: 0 }
  for (const f of fields) {
    if (f.ndvi == null || !f.hectares || f.hectares <= 0) continue
    ha[healthClass(f.ndvi)] += f.hectares
  }
  const total = ha.weak + ha.watch + ha.good + ha.bare
  if (!total) return { weak: 0, watch: 0, good: 0, bare: 0, ha: 0 }
  return { weak: ha.weak / total, watch: ha.watch / total, good: ha.good / total, bare: ha.bare / total, ha: total }
}
