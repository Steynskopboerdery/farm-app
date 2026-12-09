import { describe, expect, it } from 'vitest'
import { dayBefore, emp201Due, emp201Months, livestockLines, livestockTotal, standardValue, taxYearStart, wearAndTear, withinTwentyPercent } from './tax'

describe('livestock standard values', () => {
  it('knows the SARS values and the 20% band', () => {
    expect(standardValue('cattle', 'bulls')).toBe(50)
    expect(standardValue('sheep', 'ewes')).toBe(6)
    expect(withinTwentyPercent('cattle', 'cows', 48)).toBe(true)
    expect(withinTwentyPercent('cattle', 'cows', 49)).toBe(false)
    expect(livestockTotal([{ species: 'sheep', class: 'ewes', quantity: 500, value_each: 6 }, { species: 'cattle', class: 'bulls', quantity: 2, value_each: 50 }])).toBe(3100)
  })
  it('opening date is the day before the tax year', () => {
    expect(dayBefore('2026-03-01')).toBe('2026-02-28')
    expect(dayBefore('2028-03-01')).toBe('2028-02-29')
  })
})

describe('wear and tear', () => {
  const tractor = { bought_on: '2025-06-10', cost: 1_000_000, method: '12b', years: null, sold_on: null, sold_for: null }
  it('12B gives 50/30/20 from the year it is bought', () => {
    expect(taxYearStart('2026-02-10')).toBe(2025)
    expect(wearAndTear(tractor, 2024).allowance).toBe(0)
    expect(wearAndTear(tractor, 2025)).toMatchObject({ opening: 0, allowance: 500_000, closing: 500_000 })
    expect(wearAndTear(tractor, 2026)).toMatchObject({ opening: 500_000, allowance: 300_000, closing: 200_000 })
    expect(wearAndTear(tractor, 2027)).toMatchObject({ allowance: 200_000, closing: 0 })
    expect(wearAndTear(tractor, 2028)).toMatchObject({ opening: 0, allowance: 0, closing: 0 })
  })
  it('small items are written off at once', () => {
    expect(wearAndTear({ ...tractor, cost: 5000, method: 'small' }, 2025).allowance).toBe(5000)
    expect(wearAndTear({ ...tractor, cost: 5000, method: 'small' }, 2026).allowance).toBe(0)
  })
  it('straight line counts the first year by days', () => {
    const shed = { bought_on: '2025-09-01', cost: 100_000, method: 'straight', years: 10, sold_on: null, sold_for: null }
    const first = wearAndTear(shed, 2025).allowance
    expect(first).toBeGreaterThan(4900); expect(first).toBeLessThan(5000)
    expect(wearAndTear(shed, 2026).allowance).toBe(10_000)
  })
  it('a sale shows the difference against the tax value left', () => {
    const sold = { ...tractor, sold_on: '2026-11-01', sold_for: 600_000 }
    expect(wearAndTear(sold, 2026)).toMatchObject({ allowance: 0, sold: true, recoupment: 100_000 })
    expect(wearAndTear(sold, 2027)).toMatchObject({ allowance: 0, closing: 0, sold: true })
  })
})

describe('EMP201 months', () => {
  const runs = [
    { id: 'a', pay_date: '2026-03-31', status: 'final' },
    { id: 'b', pay_date: '2026-04-30', status: 'draft' },
    { id: 'c', pay_date: '2026-12-31', status: 'final' },
  ]
  const lines = [
    { pay_run_id: 'a', gross: 6000, paye: 0, uif_employee: 60, uif_employer: 60 },
    { pay_run_id: 'a', gross: 12000, paye: 300, uif_employee: 120, uif_employer: 120 },
    { pay_run_id: 'b', gross: 9999, paye: 99, uif_employee: 1, uif_employer: 1 },
    { pay_run_id: 'c', gross: 1000, paye: 0, uif_employee: 10, uif_employer: 10 },
  ]
  it('adds PAYE and both UIF shares per month, final runs only', () => {
    const m = emp201Months(runs, lines, '2026-03-01', '2027-02-28', false)
    expect(m.map((x) => x.month)).toEqual(['2026-03', '2026-12'])
    expect(m[0]).toMatchObject({ paye: 300, uif: 360, sdl: 0, total: 660, due: '2026-04-07' })
    expect(m[1].due).toBe('2027-01-07')
    expect(emp201Months(runs, lines, '2026-03-01', '2027-02-28', true)[0]).toMatchObject({ sdl: 180, total: 840 })
    expect(emp201Due('2026-12')).toBe('2027-01-07')
  })
})

describe('livestock lines', () => {
  const classes = { sheep: ['ewes', 'rams'], cattle: ['cows'] }
  it('uses saved counts, or the groups for an unsaved current year', () => {
    const groups = [{ species: 'sheep', class: 'ewes', quantity: 300 }, { species: 'sheep', class: 'ewes', quantity: 200 }]
    const saved = [{ as_at: '2026-02-28', species: 'sheep', class: 'ewes', quantity: 450, value_each: 6 }]
    const l = livestockLines(saved, groups, '2026-02-28', '2027-02-28', true, classes)
    expect(l.map((x) => x.cls)).toEqual(['ewes', 'rams'])
    expect(l[0]).toMatchObject({ open: 450, close: 500, value: 6, closeFromGroups: true })
    expect(l[1]).toMatchObject({ open: null, close: null, value: 6 })
    const saved2 = [...saved, { as_at: '2027-02-28', species: 'sheep', class: 'ewes', quantity: 480, value_each: 7 }]
    expect(livestockLines(saved2, groups, '2026-02-28', '2027-02-28', true, classes)[0]).toMatchObject({ close: 480, value: 7, closeFromGroups: false })
    expect(livestockLines(saved, groups, '2026-02-28', '2027-02-28', false, classes)[0].close).toBeNull()
  })
})
