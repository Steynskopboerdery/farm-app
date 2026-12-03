// Reading a bank statement downloaded as CSV (Capitec, FNB, ABSA, Nedbank and others all offer this), and matching
// each line to what is already in the app: receipts, costs, wages paid and money received.
// Banks lay their CSV out differently, so the columns are found by their names (Date, Description, Amount, or
// Money in / Money out, Debit / Credit, Balance), after any lines above the header.

export interface StatementLine { date: string; description: string; amount: number; balance: number | null; key: string }

/** Splits CSV text into rows (handles quotes, commas or semicolons). */
export function csvRows(text: string): string[][] {
  const t = text.replace(/^﻿/, '')
  const first = t.split(/\r?\n/).find((l) => l.trim()) ?? ''
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false; else cell += c
    } else if (c === '"') q = true
    else if (c === sep) { row.push(cell.trim()); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      row.push(cell.trim()); if (row.some((x) => x !== '')) rows.push(row); row = []; cell = ''
    } else cell += c
  }
  row.push(cell.trim()); if (row.some((x) => x !== '')) rows.push(row)
  return rows
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, mei: 5, okt: 10, des: 12, mrt: 3, maa: 3 }
const pad = (n: number) => String(n).padStart(2, '0')

export function statementDate(s: string): string | null {
  const t = s.trim()
  let m = t.match(/^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/)
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`
  m = t.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{2,4})/)
  if (m && MONTHS[m[2].toLowerCase()]) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(+m[1])}`
  return null
}

/** "-1 234.56", "1,234.56", "1234,56", "R 50.00 Cr" → number (Dr/Cr suffix sets the sign). */
export function statementAmount(s: string): number | null {
  let t = s.replace(/[R\s ]/g, '')
  if (!t) return null
  let sign = 1
  if (/dr$/i.test(t)) { sign = -1; t = t.slice(0, -2) } else if (/cr$/i.test(t)) t = t.slice(0, -2)
  if (/^\(.*\)$/.test(t)) { sign = -1; t = t.slice(1, -1) }
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '')
  else if (/^-?\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) ? sign * n : null
}

const has = (h: string, ...words: string[]) => words.some((w) => h.includes(w))

/** Finds the header row and the columns, then reads every line. Lines without a date and an amount are skipped. */
export function parseStatement(text: string): { lines: StatementLine[]; columns: string[] } {
  const rows = csvRows(text)
  const hi = rows.findIndex((r) => {
    const h = r.map((c) => c.toLowerCase())
    return h.some((c) => has(c, 'date', 'datum')) && h.some((c) => has(c, 'amount', 'bedrag', 'debit', 'credit', 'money in', 'money out', 'debiet', 'krediet'))
  })
  const head = hi >= 0 ? rows[hi].map((c) => c.toLowerCase()) : []
  const find = (pred: (h: string) => boolean) => head.findIndex(pred)
  // Capitec has "Posting Date" and "Transaction Date": the transaction date is the one people recognise.
  let date = find((h) => has(h, 'transaction date'))
  if (date < 0) date = find((h) => has(h, 'date', 'datum'))
  let desc = find((h) => has(h, 'description', 'beskrywing', 'narrative', 'details'))
  if (desc < 0) desc = find((h) => has(h, 'reference', 'verwysing'))
  const amount = find((h) => (h === 'amount' || h === 'bedrag' || h.startsWith('amount') || h.includes('transaction amount')) && !h.includes('balance'))
  const moneyIn = find((h) => has(h, 'money in', 'credit', 'krediet', 'deposit'))
  const moneyOut = find((h) => has(h, 'money out', 'debit', 'debiet', 'withdrawal'))
  const fee = find((h) => h === 'fee' || h === 'fees' || h === 'fooi')
  const balance = find((h) => has(h, 'balance', 'saldo'))
  const body = hi >= 0 ? rows.slice(hi + 1) : rows
  const lines: StatementLine[] = []
  const seen = new Map<string, number>()
  for (const r of body) {
    // Without a header (some FNB/Nedbank downloads): date, description/amount guessed from the shape of the row.
    let d: string | null, a: number | null, text: string, bal: number | null = null
    if (hi >= 0) {
      d = statementDate(r[date] ?? '')
      text = desc >= 0 ? r[desc] ?? '' : ''
      if (amount >= 0) a = statementAmount(r[amount] ?? '')
      else {
        const i = statementAmount(r[moneyIn] ?? '') ?? 0, o = statementAmount(r[moneyOut] ?? '') ?? 0
        a = i || o ? Math.abs(i) - Math.abs(o) : null
      }
      if (a != null && fee >= 0) a -= Math.abs(statementAmount(r[fee] ?? '') ?? 0)
      if (balance >= 0) bal = statementAmount(r[balance] ?? '')
    } else {
      d = statementDate(r[0] ?? '')
      const nums = r.slice(1).map(statementAmount)
      const firstNum = nums.findIndex((n) => n != null)
      a = firstNum >= 0 ? nums[firstNum] : null
      bal = nums.slice(firstNum + 1).find((n) => n != null) ?? null
      text = r.slice(1).filter((_, i) => nums[i] == null).join(' ')
    }
    if (!d || a == null || a === 0) continue
    const base = `${d}|${a.toFixed(2)}|${text.toLowerCase().replace(/\s+/g, ' ').trim()}`
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    lines.push({ date: d, description: text.replace(/\s+/g, ' ').trim(), amount: Math.round(a * 100) / 100, balance: bal, key: `${base}|${n}` })
  }
  return { lines, columns: head }
}

export interface Candidate { kind: 'receipt' | 'cost' | 'pay'; id: string; date: string; amount: number; label: string }

/** The best match for a statement line: same amount (to the cent), closest date within 10 days, money in vs out. */
export function bestMatch(line: { date: string; amount: number }, candidates: Candidate[], taken: Set<string>) {
  const day = (s: string) => Date.parse(`${s}T12:00:00Z`) / 86400e3
  let best: { c: Candidate; gap: number } | null = null
  for (const c of candidates) {
    if (taken.has(`${c.kind}:${c.id}`)) continue
    if (Math.abs(Math.abs(c.amount) - Math.abs(line.amount)) > 0.005) continue
    if (Math.sign(c.amount) !== Math.sign(line.amount)) continue
    const gap = Math.abs(day(c.date) - day(line.date))
    if (gap > 10) continue
    if (!best || gap < best.gap) best = { c, gap }
  }
  return best?.c ?? null
}
