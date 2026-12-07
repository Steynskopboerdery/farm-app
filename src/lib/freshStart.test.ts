import { describe, expect, it } from 'vitest'
import { isStaleFileError } from './freshStart'

describe('isStaleFileError', () => {
  it('spots the errors an old copy of the app gives after an update', () => {
    expect(isStaleFileError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/bootstrap-Dp.js'))).toBe(true)
    expect(isStaleFileError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isStaleFileError('error loading dynamically imported module')).toBe(true)
    expect(isStaleFileError(new Error('Cannot read properties of undefined'))).toBe(false)
  })
})
