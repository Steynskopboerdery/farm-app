import { describe, expect, it } from 'vitest'
import { productTotals, stockTakeLines } from './storeTotals'

describe('stock-take', () => {
  it('finds the difference between the count and the app', () => {
    const r = stockTakeLines(new Map([['a', 120], ['b', 40.5], ['c', 3]]), { a: '100', b: '40,5', c: '' })
    expect(r).toEqual([
      { itemId: 'a', inApp: 120, counted: 100, diff: -20 },
      { itemId: 'b', inApp: 40.5, counted: 40.5, diff: 0 },
    ])
  })
  it('counts an item the app has nothing for', () => {
    expect(stockTakeLines(new Map(), { x: '25' })[0].diff).toBe(25)
  })
})

describe('season totals', () => {
  const op = (product: string, field_id: string, total_amount: number, date = '2026-06-01', unit = 'L') =>
    ({ type: 'spray', product, field_id, total_amount, unit, rate: null, rate_unit: null, cost: 100, date })
  it('adds up each product and lists the fields', () => {
    const r = productTotals([op('Roundup', 'f1', 30), op('roundup ', 'f2', 20), op('Roundup', 'f1', 10, '2026-07-01'), op('Lontrel', 'f1', 2)])
    expect(r.map((p) => [p.product, p.total, p.times])).toEqual([['Lontrel', 2, 1], ['Roundup', 60, 3]])
    expect(r[1].fields[0]).toEqual({ fieldId: 'f1', total: 40, times: 2, lastDate: '2026-07-01' })
    expect(r[1].cost).toBe(300)
  })
  it('keeps different units apart', () => {
    expect(productTotals([op('Urea', 'f1', 500, undefined, 'kg'), op('Urea', 'f1', 1, undefined, 't')])).toHaveLength(2)
  })
})
