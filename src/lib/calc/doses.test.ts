import { describe, expect, it } from 'vitest'
import { dosesDue } from './doses'

const ev = (id: string, date: string, next_due: string | null, product = 'Ivomec', type = 'dosing', group_id = 'g1') => ({ id, group_id, type, product, date, next_due })

describe('doses due', () => {
  it('shows the newest dose per flock and product, sorted by how soon', () => {
    const r = dosesDue([
      ev('a', '2026-10-01', '2026-11-01'),
      ev('b', '2026-11-02', '2026-12-10'),
      ev('c', '2026-11-20', '2026-12-05', 'Multivax', 'vaccination'),
    ], '2026-12-08')
    expect(r.map((d) => d.event.id)).toEqual(['c', 'b'])
    expect(r[0].days).toBe(-3)
    expect(r[1].days).toBe(2)
  })
  it('a newer dose without a next date clears the reminder', () => {
    expect(dosesDue([ev('a', '2026-10-01', '2026-11-01'), ev('b', '2026-11-02', null)], '2026-12-08')).toEqual([])
  })
  it('leaves out doses far in the future', () => {
    expect(dosesDue([ev('a', '2026-12-01', '2027-03-01')], '2026-12-08')).toEqual([])
  })
})
