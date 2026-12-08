import { describe, expect, it } from 'vitest'
import { cleanReceipt, extractJson, receiptPrompt } from './aiReceipt'

describe('extractJson', () => {
  it('finds JSON wrapped in a code block and a sentence', () => {
    expect(extractJson('Here you go:\n```json\n{"supplier":"Nexus"}\n```')).toEqual({ supplier: 'Nexus' })
  })
  it('passes an object straight through', () => expect(extractJson({ a: 1 })).toEqual({ a: 1 }))
  it('throws when there is no JSON', () => expect(() => extractJson('sorry')).toThrow())
})

describe('cleanReceipt', () => {
  const raw = {
    supplier: ' SSK Koöperasie ', date: '2026-12-01', total_amount: 'R 1 250,50', vat_amount: 163.11, payment_method: 'account',
    kind: 'weird', description: 'Diesel', confidence: 'high',
    items: [
      { description: 'Diesel 50ppm', quantity: '100', unit: 'L', amount: 1250.5, category: 'fuel', confidence: 'high' },
      { description: 'Mystery', quantity: null, unit: null, amount: null, category: 'made_up', confidence: 'sure' },
      { description: '', amount: null },
    ],
  }
  const out = cleanReceipt(raw, ['fuel', 'seed'])
  it('reads Rand amounts written with spaces and a comma', () => expect(out.total_amount).toBe(1250.5))
  it('keeps known categories and drops invented ones', () => {
    expect(out.items[0].category).toBe('fuel')
    expect(out.items[1].category).toBeNull()
  })
  it('drops empty lines and fixes unknown values', () => {
    expect(out.items).toHaveLength(2)
    expect(out.items[1].confidence).toBe('low')
    expect(out.kind).toBe('expense')
    expect(out.supplier).toBe('SSK Koöperasie')
  })
  it('never claims high confidence', () => expect(out.confidence).toBe('medium'))
  it('refuses a badly written date', () => expect(cleanReceipt({ date: '01/12/2026' }, []).date).toBeNull())
  it('survives rubbish', () => expect(cleanReceipt(null, []).items).toEqual([]))
})

it('lists the farm categories in the instructions', () => {
  expect(receiptPrompt([{ key: 'fuel', division: 'crops', name: 'Diesel' }])).toContain('fuel: crops / Diesel')
})
