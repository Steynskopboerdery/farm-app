import { describe, expect, it } from 'vitest'
import { defaultUnits, monthsIn, nextPeriod, payLine, runTotals, worked } from './payroll'

describe('payLine', () => {
  it('pays a daily worker for days worked, with UIF 1% each side', () => {
    const r = payLine({ basis: 'daily', rate: 250, units: 21, overtime: 300, uif: true, periodMonths: 1 })
    expect(r).toMatchObject({ basic: 5250, gross: 5550, uifEmployee: 55.5, uifEmployer: 55.5, net: 5494.5, payeHint: false })
  })
  it('caps UIF at the monthly ceiling', () => {
    expect(payLine({ basis: 'monthly', rate: 30000, units: 1, uif: true, periodMonths: 1 }).uifEmployee).toBe(177.12)
  })
  it('warns about PAYE above the yearly tax threshold when none is entered', () => {
    expect(payLine({ basis: 'monthly', rate: 9000, units: 1, uif: true, periodMonths: 1 }).payeHint).toBe(true)
    expect(payLine({ basis: 'monthly', rate: 9000, units: 1, uif: true, periodMonths: 1, paye: 120 }).payeHint).toBe(false)
  })
  it('takes off PAYE and other deductions', () => {
    expect(payLine({ basis: 'hourly', rate: 30, units: 100, uif: false, periodMonths: 1, paye: 0, deductions: 500 }).net).toBe(2500)
  })
})

describe('periods and units', () => {
  it('counts diary days and hours in the period', () => {
    const d = [{ staff_id: 'a', date: '2026-11-03', hours: 9 }, { staff_id: 'a', date: '2026-11-03', hours: 1 }, { staff_id: 'a', date: '2026-11-04', hours: 8 }, { staff_id: 'a', date: '2026-12-01', hours: 8 }, { staff_id: 'b', date: '2026-11-04', hours: 8 }]
    expect(worked(d, 'a', '2026-11-01', '2026-11-30')).toEqual({ days: 2, hours: 18 })
  })
  it('a calendar month is one month; a week is part of one', () => {
    expect(defaultUnits('monthly', '2026-11-01', '2026-11-30', { days: 0, hours: 0 })).toBe(1)
    expect(monthsIn('2026-11-02', '2026-11-08')).toBeCloseTo(0.23, 2)
  })
  it('suggests the next period', () => {
    expect(nextPeriod(null, '2026-12-03')).toEqual({ start: '2026-11-01', end: '2026-11-30' })
    expect(nextPeriod(null, '2027-01-05')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(nextPeriod(null, '2026-12-20')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(nextPeriod({ period_start: '2026-11-01', period_end: '2026-11-30' }, '2026-12-03')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(nextPeriod({ period_start: '2026-11-23', period_end: '2026-11-29' }, '2026-12-03')).toEqual({ start: '2026-11-30', end: '2026-12-06' })
  })
  it('adds up a run, including the farm\'s UIF share in the cost', () => {
    expect(runTotals([{ gross: 5550, net: 5494.5, uif_employee: 55.5, uif_employer: 55.5, paye: 0 }, { gross: 1000, net: 990, uif_employee: 10, uif_employer: 10, paye: 0 }]))
      .toEqual({ gross: 6550, net: 6484.5, uifEmployee: 65.5, uifEmployer: 65.5, paye: 0, cost: 6615.5 })
  })
})
