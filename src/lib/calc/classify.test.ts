import { describe, expect, it } from 'vitest'
import { classify, itemKey, looksLikeIncome, rulesToLearn, supplierKey, type Rule } from './classify'

const base = { supplier: 'Overberg Agri (Pty) Ltd', kind: 'expense' as const, rules: [] as Rule[], custom: [] }

describe('keys', () => {
  it('matches the same supplier and item across slips', () => {
    expect(supplierKey('OVERBERG AGRI (PTY) LTD')).toBe(supplierKey('Overberg Agri'))
    expect(itemKey('LUCERNE BALES 10 x 25KG')).toBe('lucerne bales')
  })
})

describe('classify', () => {
  it('sorts lines with the farm words list (English and Afrikaans)', () => {
    expect(classify({ description: 'LUCERNE BALES' }, base)).toMatchObject({ division: 'livestock', category: 'feed' })
    expect(classify({ description: 'Glifosaat 20L' }, base)).toMatchObject({ division: 'crops', category: 'herbicide' })
    expect(classify({ description: 'DIESEL 50PPM' }, base)).toMatchObject({ division: 'vehicles', category: 'fuel' })
    expect(classify({ description: 'Jakkalsproef draad' }, base)).toMatchObject({ division: 'infrastructure', category: 'fencing' })
    expect(classify({ description: 'Pulpy kidney entstof' }, base)).toMatchObject({ division: 'livestock', category: 'vaccines' })
    expect(classify({ description: 'Ivomec dose' }, base)).toMatchObject({ category: 'dosing' })
    expect(classify({ description: 'DOHNE EWE LICK 25KG' }, base)).toMatchObject({ category: 'lick' })
    expect(classify({ description: '20 Dohne Merino ewes' }, base)).toMatchObject({ category: 'buy_sheep' })
  })
  it('asks when it cannot tell', () => {
    expect(classify({ description: 'XJ-445 ASSORTED' }, base)).toMatchObject({ division: 'general', category: 'other', confidence: 'low' })
  })
  it('uses what the farmer corrected before, for this supplier first', () => {
    const rules: Rule[] = [{ supplier_key: supplierKey('Agri Co-op'), item_key: 'lucerne', division: 'livestock', category: 'lick', hits: 1 }]
    expect(classify({ description: 'Lucerne' }, { ...base, supplier: 'AGRI CO-OP', rules })).toMatchObject({ category: 'lick', confidence: 'high', source: 'learned' })
  })
  it('uses the farm\'s own categories when their name is on the line', () => {
    const custom = [{ id: '11111111-1111-1111-1111-111111111111', division: 'livestock', name: 'Dog food' }]
    expect(classify({ description: 'Bobtail dog food 20kg' }, { ...base, custom })).toMatchObject({ category: 'custom:11111111-1111-1111-1111-111111111111' })
  })
  it('keeps income on income categories', () => {
    expect(classify({ description: 'Merino wool 21 micron' }, { ...base, kind: 'income' })).toMatchObject({ division: 'income', category: 'wool' })
    expect(looksLikeIncome('BKB ACCOUNT SALE  Nett proceeds to seller')).toBe(true)
    expect(looksLikeIncome('OVERBERG AGRI TAX INVOICE')).toBe(false)
  })
})

describe('rulesToLearn', () => {
  it('remembers corrections per supplier and item, and the supplier when all lines agree', () => {
    const suggested = { division: 'livestock' as const, category: 'feed', confidence: 'high' as const, source: 'words' as const }
    const out = rulesToLearn('Agri Co-op', [{ description: 'Lucerne', suggested, division: 'livestock', category: 'lick' }])
    expect(out).toEqual([
      { supplier_key: 'agri', item_key: 'lucerne', division: 'livestock', category: 'lick' },
      { supplier_key: 'agri', item_key: '', division: 'livestock', category: 'lick' },
    ])
    expect(rulesToLearn('X', [{ description: 'Diesel', suggested: { ...suggested, category: 'fuel' }, division: 'vehicles', category: 'fuel' }])).toEqual([])
  })
})
