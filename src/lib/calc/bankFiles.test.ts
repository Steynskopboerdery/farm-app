import { describe, expect, it } from 'vitest'
import { checkPayment, cleanText, layoutFor, paymentCsv } from './bankFiles'

const p = [{ name: 'Jan Arendse', account: '1234567890', branch: '470010', amount: 5494.5, reference: 'Wages Nov 2026' }]

describe('payment files', () => {
  it('ABSA: no header; account, name, branch, amount, reference', () => {
    expect(paymentCsv(p, layoutFor('absa', null))).toBe('1234567890,Jan Arendse,470010,5494.50,Wages Nov 2026\r\n')
  })
  it('uses the layout saved for the farm', () => {
    expect(paymentCsv(p, layoutFor('fnb', { header: true, columns: ['amount', 'account', 'branch', 'name'], plainText: false })))
      .toBe('Amount,Account number,Branch code,Beneficiary name\r\n5494.50,1234567890,470010,Jan Arendse\r\n')
  })
  it('keeps names and references plain (Capitec rejects / - .)', () => {
    expect(cleanText('Wages 11/2026 - J.Arendse', 20, true)).toBe('Wages 11 2026 J Aren')
    expect(cleanText('Sëlina Dörflinger', 30, true)).toBe('Selina Dorflinger')
  })
  it('checks payments before making a file', () => {
    expect(checkPayment({ ...p[0], branch: '47001' })).toBe('branch')
    expect(checkPayment({ ...p[0], amount: 0 })).toBe('amount')
    expect(checkPayment(p[0])).toBe(null)
  })
})
