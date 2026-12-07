import { describe, expect, it } from 'vitest'
import { emptyDate, showDate } from './dateFormat'

describe('showDate', () => {
  it('writes the day first by default', () => expect(showDate('2027-03-31', 'dmy')).toBe('31/03/2027'))
  it('can write the month as a word', () => expect(showDate('2027-03-31', 'dmonthy')).toMatch(/31 Mar\w* 2027/))
  it('can write year first', () => expect(showDate('2027-03-31', 'ymd')).toBe('2027-03-31'))
  it('leaves anything that is not a date alone', () => expect(showDate('', 'dmy')).toBe(''))
  it('shows which way round to read an empty box', () => {
    expect(emptyDate('dmy')).toBe('dd/mm/yyyy')
    expect(emptyDate('dmy', 'af')).toBe('dd/mm/jjjj')
  })
})
