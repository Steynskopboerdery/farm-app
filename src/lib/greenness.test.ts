import { describe, expect, it } from 'vitest'
import { withoutOddReadings } from './greenness'
import { realOffset } from './sentinel'

describe('realOffset', () => {
  it('keeps the shift when no value is under it', () => {
    expect(realOffset(1000, [[1200, 0, 1500], [3000, 4000]])).toBe(1000)
  })
  it('drops the shift when the numbers show it is not there', () => {
    expect(realOffset(1000, [[1200, 186, 1500], [3000]])).toBe(0)
  })
  it('older pictures have no shift', () => {
    expect(realOffset(0, [[50]])).toBe(0)
  })
})

describe('withoutOddReadings', () => {
  const r = (date: string, ndvi: number) => ({ date, ndvi })
  it('leaves out a single dip between two close readings', () => {
    const { kept, odd } = withoutOddReadings([r('2026-07-01', 0.8), r('2026-07-07', 0.3), r('2026-07-13', 0.82), r('2026-07-20', 0.8)])
    expect(odd.map((x) => x.date)).toEqual(['2026-07-07'])
    expect(kept).toHaveLength(3)
  })
  it('keeps a real change (harvest) that stays', () => {
    const { odd } = withoutOddReadings([r('2026-10-01', 0.7), r('2026-10-08', 0.3), r('2026-10-15', 0.28)])
    expect(odd).toHaveLength(0)
  })
})
