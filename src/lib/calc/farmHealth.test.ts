import { describe, expect, it } from 'vitest'
import { farmHealth, healthClass } from './farmHealth'
import { cardFits, cardName } from '../../features/map/labels'

describe('farm crop health bar', () => {
  it('sorts greenness into weak, watch, good and bare', () => {
    expect(healthClass(0.1)).toBe('bare')
    expect(healthClass(0.3)).toBe('weak')
    expect(healthClass(0.45)).toBe('watch')
    expect(healthClass(0.7)).toBe('good')
  })
  it('weighs fields by hectares and skips fields without a reading', () => {
    const h = farmHealth([{ hectares: 30, ndvi: 0.7 }, { hectares: 10, ndvi: 0.3 }, { hectares: 50, ndvi: null }])
    expect(h.good).toBeCloseTo(0.75)
    expect(h.weak).toBeCloseTo(0.25)
    expect(h.ha).toBe(40)
  })
  it('is empty when nothing has a reading', () => {
    expect(farmHealth([{ hectares: 10, ndvi: null }]).ha).toBe(0)
  })
})

describe('label cards', () => {
  it('shortens the name for the card', () => {
    expect(cardName('Land 1 – Windmill')).toBe('1 Windmill')
    expect(cardName('OUD')).toBe('OUD')
  })
  it('shows the full card only when the field is big enough on screen', () => {
    expect(cardFits('Land 1 – Windmill', 'Wheat · 41,2 ha', 150, 60)).toBe('full')
    expect(cardFits('Land 1 – Windmill', 'Wheat · 41,2 ha', 60, 30)).toBe('short')
    expect(cardFits('Land 1 – Windmill', 'Wheat · 41,2 ha', 20, 10)).toBe('none')
  })
})
