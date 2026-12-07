import { describe, expect, it } from 'vitest'
import { labelFits, shortName } from './labels'

describe('map labels', () => {
  it('shortens names to the field number', () => {
    expect(shortName('Land 12b – Walle B')).toBe('12b')
    expect(shortName('Land 7 – Sem')).toBe('7')
    expect(shortName('Land 19')).toBe('19')
    expect(shortName('OUD – Ou Skool')).toBe('OUD')
    expect(shortName('Kamp 3')).toBe('3')
  })
  it('shows the full name, the number or nothing depending on size on screen', () => {
    expect(labelFits('Land 7 – Sem', 200, 150)).toBe('full')
    expect(labelFits('Land 7 – Sem', 40, 40)).toBe('short')
    expect(labelFits('Land 7 – Sem', 10, 8)).toBe('none')
  })
})
