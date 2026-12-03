// Payment files to upload in the bank's own business banking (the farmer checks and approves there with their PIN).
// Banks do not all publish their layouts, so the column order is a setting: each bank shows the order it wants
// on its import screen. ABSA's starting layout follows a published payroll vendor guide; the others start with
// a plain layout to compare against the bank's screen the first time.

export type BankKey = 'absa' | 'capitec' | 'fnb' | 'nedbank' | 'standard' | 'other'
export type Column = 'name' | 'account' | 'branch' | 'amount' | 'reference' | 'type' | 'blank'
export interface Layout { header: boolean; columns: Column[]; plainText: boolean }

export const BANKS: { key: BankKey; name: string; branch: string }[] = [
  { key: 'absa', name: 'ABSA', branch: '632005' },
  { key: 'capitec', name: 'Capitec', branch: '470010' },
  { key: 'fnb', name: 'FNB', branch: '250655' },
  { key: 'nedbank', name: 'Nedbank', branch: '198765' },
  { key: 'standard', name: 'Standard Bank', branch: '051001' },
  { key: 'other', name: 'Other', branch: '' },
]
/** Universal branch codes of the other banks a worker or supplier may use. */
export const OTHER_BRANCHES: Record<string, string> = { 'African Bank': '430000', 'Discovery Bank': '679000', 'Investec': '580105', 'TymeBank': '678910', 'Bank Zero': '888000' }
export const ALL_BRANCHES: Record<string, string> = { ...Object.fromEntries(BANKS.filter((b) => b.branch).map((b) => [b.name, b.branch])), ...OTHER_BRANCHES }

export const DEFAULT_LAYOUTS: Record<BankKey, Layout> = {
  // ABSA Business Integrator Online, per a payroll vendor guide: no header; account, name, branch, amount, reference.
  absa: { header: false, columns: ['account', 'name', 'branch', 'amount', 'reference'], plainText: false },
  // Capitec is reported to reject slashes, dashes and dots in names and references.
  capitec: { header: true, columns: ['name', 'account', 'branch', 'amount', 'reference'], plainText: true },
  fnb: { header: true, columns: ['name', 'account', 'branch', 'amount', 'reference'], plainText: false },
  nedbank: { header: false, columns: ['name', 'account', 'branch', 'amount', 'reference'], plainText: false },
  standard: { header: true, columns: ['name', 'account', 'branch', 'amount', 'reference'], plainText: false },
  other: { header: true, columns: ['name', 'account', 'branch', 'amount', 'reference'], plainText: false },
}
export const VERIFIED: Record<BankKey, boolean> = { absa: true, capitec: false, fnb: false, nedbank: false, standard: false, other: false }

const HEAD: Record<Column, string> = { name: 'Beneficiary name', account: 'Account number', branch: 'Branch code', amount: 'Amount', reference: 'Reference', type: 'Account type', blank: '' }
const TYPE_CODE: Record<string, string> = { cheque: '1', savings: '2', transmission: '3' }

export interface Payment { name: string; account: string; branch: string; amount: number; reference: string; type?: string | null }

/** Letters, numbers and spaces only (banks reject odd characters), within a length. */
export function cleanText(s: string, max: number, strict: boolean) {
  const base = s.normalize('NFD').replace(/[̀-ͯ]/g, '')
  const kept = strict ? base.replace(/[^A-Za-z0-9 ]+/g, ' ') : base.replace(/[^A-Za-z0-9 &'()]+/g, ' ')
  return kept.replace(/\s+/g, ' ').trim().slice(0, max)
}

export function checkPayment(p: Payment): string | null {
  if (!/^\d{5,16}$/.test(p.account)) return 'account'
  if (!/^\d{6}$/.test(p.branch)) return 'branch'
  if (!(p.amount > 0)) return 'amount'
  if (!p.name.trim()) return 'name'
  return null
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** The CSV text for the bank: one row per payment, amounts in rand with two decimals, no thousands separators. */
export function paymentCsv(payments: Payment[], layout: Layout): string {
  const rows: string[] = []
  if (layout.header) rows.push(layout.columns.map((c) => HEAD[c]).join(','))
  for (const p of payments) {
    const cell: Record<Column, string> = {
      name: cleanText(p.name, 30, layout.plainText),
      account: p.account,
      branch: p.branch,
      amount: p.amount.toFixed(2),
      reference: cleanText(p.reference, 20, layout.plainText),
      type: TYPE_CODE[p.type ?? ''] ?? '',
      blank: '',
    }
    rows.push(layout.columns.map((c) => csvCell(cell[c])).join(','))
  }
  return rows.join('\r\n') + '\r\n'
}

export function layoutFor(bank: BankKey | null | undefined, saved: unknown): Layout {
  const s = saved as Partial<Layout> | null
  if (s && Array.isArray(s.columns) && s.columns.length) return { header: !!s.header, columns: s.columns as Column[], plainText: !!s.plainText }
  return DEFAULT_LAYOUTS[bank ?? 'other'] ?? DEFAULT_LAYOUTS.other
}
