import { describe, expect, it } from 'vitest'
import { jsonSafe } from './cacheKey'

describe('jsonSafe', () => {
  it('accepts plain rows and refuses Maps, Sets and Dates', () => {
    expect(jsonSafe([{ id: 'a', n: 1, geo: { type: 'Polygon', coordinates: [[[1, 2]]] } }])).toBe(true)
    expect(jsonSafe(new Map([['a', 1]]))).toBe(false)
    expect(jsonSafe({ list: new Set([1]) })).toBe(false)
    expect(jsonSafe([{ when: new Date() }])).toBe(false)
  })
})
