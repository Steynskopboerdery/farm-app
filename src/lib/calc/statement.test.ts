import { describe, expect, it } from 'vitest'
import { bestMatch, parseStatement, statementAmount, statementDate } from './statement'

describe('statement values', () => {
  it('reads dates and amounts in bank styles', () => {
    expect(statementDate('2026/11/20')).toBe('2026-11-20')
    expect(statementDate('20/11/2026')).toBe('2026-11-20')
    expect(statementDate('20 Nov 2026')).toBe('2026-11-20')
    expect(statementDate('20261120')).toBe('2026-11-20')
    expect(statementAmount('-1 234.56')).toBe(-1234.56)
    expect(statementAmount('1,234.56')).toBe(1234.56)
    expect(statementAmount('1234,56')).toBe(1234.56)
    expect(statementAmount('500.00 Dr')).toBe(-500)
  })
})

describe('parseStatement', () => {
  it('reads a statement with lines above the header and one amount column (FNB-like)', () => {
    const csv = 'ACCOUNT TRANSACTIONS\nAccount,62000000000\n\nDate,Amount,Balance,Description\n2026/11/20,-3917.00,12000.00,"POS PURCHASE OVERBERG AGRI"\n2026/11/21,149405.00,161405.00,BKB WOOL PROCEEDS\n'
    const { lines } = parseStatement(csv)
    expect(lines.map((l) => [l.date, l.amount, l.description])).toEqual([['2026-11-20', -3917, 'POS PURCHASE OVERBERG AGRI'], ['2026-11-21', 149405, 'BKB WOOL PROCEEDS']])
  })
  it('reads money in / money out / fee columns (Capitec-like)', () => {
    const csv = 'Nr,Account,Posting Date,Transaction Date,Description,Original Description,Parent Category,Category,Money In,Money Out,Fee,Balance\n1,123,2026-11-21,2026-11-20,Engen,ENGEN BREDASDORP,Transport,Fuel,,-2340.00,-2.50,9657.50\n'
    const { lines } = parseStatement(csv)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ date: '2026-11-20', amount: -2342.5, description: 'Engen', balance: 9657.5 })
  })
  it('keeps two identical lines on the same day apart', () => {
    const csv = 'Date,Description,Amount\n2026-11-20,Fee,-5.00\n2026-11-20,Fee,-5.00\n'
    const { lines } = parseStatement(csv)
    expect(new Set(lines.map((l) => l.key)).size).toBe(2)
  })
})

describe('bestMatch', () => {
  const c = [{ kind: 'receipt' as const, id: 'r1', date: '2026-11-20', amount: -3917, label: 'Overberg Agri' }, { kind: 'cost' as const, id: 'c1', date: '2026-11-01', amount: -3917, label: 'old' }]
  it('matches the same amount on the nearest date, once', () => {
    expect(bestMatch({ date: '2026-11-21', amount: -3917 }, c, new Set())?.id).toBe('r1')
    expect(bestMatch({ date: '2026-11-21', amount: -3917 }, c, new Set(['receipt:r1']))).toBe(null)
    expect(bestMatch({ date: '2026-11-21', amount: 3917 }, c, new Set())).toBe(null)
  })
})
