import { describe, expect, it, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { screenName } from './usage'

describe('screen names', () => {
  it('drops ids so no record can be identified', () => {
    expect(screenName('/land/field/0b1c2d3e-1111-2222-3333-444455556666/record/spray')).toBe('land/field/record/spray')
    expect(screenName('/')).toBe('home')
    expect(screenName('/invoices/42')).toBe('invoices')
  })
})
