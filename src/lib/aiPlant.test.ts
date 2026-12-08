import { describe, expect, it } from 'vitest'
import { cleanPlant, plantPrompt } from './aiPlant'

describe('plant check', () => {
  it('tidies the answer: at most 3, sorted, kinds and percentages fixed', () => {
    const r = cleanPlant({ photoOk: true, causes: [
      { name: 'Septoria', kind: 'Disease', confidence: 0.4, signs: 's', check: 'c', action: 'a' },
      { name: 'Leaf rust', kind: 'disease', confidence: 75 },
      { name: 'Frost', kind: 'cold', confidence: '20' },
      { name: 'Extra', kind: 'pest', confidence: 10 },
      { name: '', kind: 'pest' },
    ] })
    expect(r.causes.map((c) => [c.name, c.kind, c.confidence])).toEqual([['Leaf rust', 'disease', 75], ['Septoria', 'disease', 40], ['Frost', 'other', 20]])
  })
  it('copes with rubbish', () => {
    expect(cleanPlant('nonsense')).toEqual({ photoOk: true, healthy: false, crop: '', causes: [], note: '' })
    expect(cleanPlant({ photoOk: false }).photoOk).toBe(false)
  })
  it('asks about the likely problems for the crop, in the right language', () => {
    const p = plantPrompt('barley', 'tillering', 'July', 'af')
    expect(p).toMatch(/net blotch/)
    expect(p).toMatch(/Afrikaans/)
  })
})
