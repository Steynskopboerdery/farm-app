import { describe, expect, it } from 'vitest'
import { findDate, parseAmount, parseReceipt } from './receiptParse'

const today = new Date('2026-11-25T12:00:00Z')

describe('parseAmount', () => {
  it('reads South African number styles', () => {
    expect(parseAmount('1 234.56')).toBe(1234.56)
    expect(parseAmount('1,234.56')).toBe(1234.56)
    expect(parseAmount('1234,56')).toBe(1234.56)
    expect(parseAmount('R45.00')).toBe(45)
  })
})

describe('findDate', () => {
  it('reads common date styles, English and Afrikaans', () => {
    expect(findDate('Date: 2026/11/20 10:15', today)).toBe('2026-11-20')
    expect(findDate('20/11/2026', today)).toBe('2026-11-20')
    expect(findDate('Datum 3 Okt 2026', today)).toBe('2026-10-03')
    expect(findDate('03-Mrt-26', today)).toBe('2026-03-03')
  })
  it('ignores dates in the future', () => {
    expect(findDate('20/12/2027', today)).toBe(null)
  })
})

describe('parseReceipt', () => {
  it('reads a co-op till slip with several kinds of lines', () => {
    const r = parseReceipt([
      'OVERBERG AGRI (PTY) LTD',
      'SWELLENDAM',
      'TAX INVOICE   VAT NO 4123456789',
      'Date: 2026/11/20  Till 3',
      'LUCERNE BALES 10 x 95.00   950.00',
      'DOHNE EWE LICK 25KG   2 @ 310.00   620.00',
      'IVOMEC 1L DOSE        1 450.00',
      'FENCING WIRE 50KG  1 x 299.00   299.00',
      'SUBTOTAL              3 319.00',
      'VAT 15% INCL            432.91',
      'TOTAL               R 3 319.00',
      'CARD  VISA ****1234   3 319.00',
    ], today)
    expect(r.supplier).toBe('Overberg Agri (PTY) LTD')
    expect(r.date).toBe('2026-11-20')
    expect(r.total).toBe(3319)
    expect(r.vat).toBe(432.91)
    expect(r.payment).toBe('card')
    expect(r.items.map((i) => [i.description, i.amount])).toEqual([
      ['LUCERNE BALES', 950], ['DOHNE EWE LICK 25KG', 620], ['IVOMEC 1L DOSE', 1450], ['FENCING WIRE 50KG', 299],
    ])
    expect(r.items[0].quantity).toBe(10)
    expect(r.items[1].quantity).toBe(2)
    expect(r.confidence).toBe('high')
  })
  it('reads a fuel slip with comma decimals and cash', () => {
    const r = parseReceipt(['ENGEN BREDASDORP', '20-11-2026 07:42', 'DIESEL 50PPM 120,00 L', '2 340,00', 'TOTAAL 2 340,00', 'KONTANT 2 400,00', 'KLEINGELD 60,00'], today)
    expect(r.supplier).toBe('Engen Bredasdorp')
    expect(r.total).toBe(2340)
    expect(r.payment).toBe('cash')
  })
  it('reads a wool account sale: nett proceeds is the total, commission a minus line', () => {
    const r = parseReceipt(['BKB LTD', 'ACCOUNT SALE - WOOL', 'Date 18 Nov 2026', 'Merino wool 19.5 micron  1 240 kg     145 080.00', 'Pieces and bellies  210 kg     8 925.00', 'Commission              -4 600.00', 'NETT PROCEEDS            149 405.00', 'Paid by EFT to seller'], today)
    expect(r.supplier).toBe('BKB LTD')
    expect(r.total).toBe(149405)
    expect(r.items.map((i) => i.amount)).toEqual([145080, 8925, -4600])
    expect(r.payment).toBe('eft')
    expect(r.confidence).toBe('high')
  })
  it('falls back to the biggest amount when no total line is read', () => {
    const r = parseReceipt(['blurry', '12.50', '99.90'], today)
    expect(r.total).toBe(99.9)
    expect(r.confidence).toBe('low')
  })
})
