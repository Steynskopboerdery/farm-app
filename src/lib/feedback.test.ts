import { describe, expect, it } from 'vitest'
import { countOpenAndCheck, feedbackCsv, whatsappNumber } from './feedback'

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, clear: () => m.clear() }
}

describe('countOpenAndCheck', () => {
  it('is due on every 5th open, counting each app open once', () => {
    const local = mem()
    const results: boolean[] = []
    for (let i = 0; i < 10; i++) {
      const session = mem()  // a new app open each time
      results.push(countOpenAndCheck('u1', { local, session }))
      expect(countOpenAndCheck('u1', { local, session })).toBe(false)  // moving around the same open doesn't count
    }
    expect(results).toEqual([false, false, false, false, true, false, false, false, false, true])
  })
  it('counts each person separately', () => {
    const local = mem()
    for (let i = 0; i < 4; i++) countOpenAndCheck('a', { local, session: mem() })
    expect(countOpenAndCheck('b', { local, session: mem() })).toBe(false)
    expect(countOpenAndCheck('a', { local, session: mem() })).toBe(true)
  })
})

describe('whatsappNumber', () => {
  it('turns South African numbers into international ones', () => {
    expect(whatsappNumber('082 123 4567')).toBe('27821234567')
    expect(whatsappNumber('+27 82 123 4567')).toBe('27821234567')
    expect(whatsappNumber('0027821234567')).toBe('27821234567')
    expect(whatsappNumber('123')).toBeNull()
  })
})

describe('feedbackCsv', () => {
  it('quotes commas and quotes', () => {
    const csv = feedbackCsv([{ created_at: '2026-12-07T10:15:00Z', name: 'Wessel', phone: '082', email: null, role: 'owner', rating: 4, hardest: 'map', comment: 'Good, but "slow"', farm: { name: 'Spitskop' } }])
    expect(csv.split('\n')[1]).toBe('2026-12-07 10:15,Wessel,082,,Spitskop,owner,4,map,"Good, but ""slow"""')
  })
})
