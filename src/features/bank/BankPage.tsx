import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ErrorText, Loading, Section, numOrNull } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { ALL_BRANCHES, BANKS, DEFAULT_LAYOUTS, VERIFIED, checkPayment, layoutFor, paymentCsv, type BankKey, type Column, type Layout } from '../../lib/calc/bankFiles'
import { bestMatch, parseStatement, type Candidate } from '../../lib/calc/statement'
import { useCosts } from '../../lib/inventory'
import { formatDateShort, formatZar } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { downloadText, useBankLines, usePayees, usePayLines, usePayRuns, type BankLine } from '../../lib/payroll'
import { useFarmSettings } from '../../lib/queries'
import { useReceipts } from '../../lib/receipts'
import type { Division } from '../../lib/receiptCategories'
import { supabase } from '../../lib/supabase'
import { useStaff } from '../../lib/team'
import { CategoryPicker } from '../receipts/CategoryPicker'

type Tab = 'statement' | 'suppliers' | 'layout'

export function BankPage() {
  const { t } = useI18n()
  const { isOwner } = useFarm()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'statement'
  if (!isOwner) return <Navigate to="/" replace />
  return (
    <div className="page stack">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>🏦 {t('bank_title')}</h1>
      <p className="muted small">{t('bank_intro')}</p>
      <div className="segmented">
        {(['statement', 'suppliers', 'layout'] as Tab[]).map((k) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setParams({ tab: k })}>{t(`bank_tab${k[0].toUpperCase()}${k.slice(1)}` as DictKey)}</button>
        ))}
      </div>
      {tab === 'statement' ? <Statement /> : tab === 'suppliers' ? <Suppliers /> : <LayoutEditor />}
    </div>
  )
}

function Statement() {
  const { t, lang } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const bankLines = useBankLines()
  const receipts = useReceipts()
  const costs = useCosts()
  const runs = usePayRuns()
  const payLines = usePayLines()
  const staff = useStaff()
  const [account, setAccount] = useState('FNB')
  const [note, setNote] = useState<string | null>(null)
  const [show, setShow] = useState<'open' | 'all'>('open')
  const [adding, setAdding] = useState<{ id: string; division: Division; category: string } | null>(null)

  const doImport = useMutation({
    mutationFn: async (file: File) => {
      const { lines } = parseStatement(await file.text())
      if (!lines.length) throw new Error(t('bank_noneRead'))
      const rows = lines.map((l) => ({ farm_id: farmId, account_label: account, date: l.date, description: l.description, amount: l.amount, balance: l.balance, line_key: `${account}|${l.key}` }))
      const { data, error } = await supabase.from('bank_lines').upsert(rows, { onConflict: 'farm_id,line_key', ignoreDuplicates: true }).select('id')
      if (error) throw error
      return { n: data?.length ?? 0, skipped: lines.length - (data?.length ?? 0) }
    },
    onSuccess: (r) => { setNote(t('bank_imported', r)); qc.invalidateQueries({ queryKey: ['bank_lines'] }) },
  })
  const update = useMutation({
    mutationFn: async (a: { id: string; patch: Partial<BankLine> }) => {
      const { error } = await supabase.from('bank_lines').update(a.patch).eq('id', a.id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bank_lines'] }),
  })
  const addCost = useMutation({
    mutationFn: async (a: { line: BankLine; division: Division; category: string }) => {
      const { data, error } = await supabase.from('costs').insert({ farm_id: farmId, date: a.line.date, amount: Math.abs(Number(a.line.amount)), supplier: a.line.description.slice(0, 80) || null, description: a.line.description.slice(0, 200) || null, division: a.division, category: a.category }).select('id').single()
      if (error) throw error
      const { error: e2 } = await supabase.from('bank_lines').update({ status: 'matched', cost_id: data.id }).eq('id', a.line.id)
      if (e2) throw e2
    },
    onSuccess: () => { setAdding(null); qc.invalidateQueries({ queryKey: ['bank_lines'] }); qc.invalidateQueries({ queryKey: ['costs'] }) },
  })

  if (bankLines.isLoading) return <Loading />
  const all = bankLines.data ?? []
  const finalRuns = new Map((runs.data ?? []).filter((r) => r.status === 'final').map((r) => [r.id, r]))
  const who = new Map((staff.data ?? []).map((s) => [s.id, s.full_name]))
  const candidates: Candidate[] = [
    ...(receipts.data ?? []).filter((r) => r.total_amount).map((r) => ({ kind: 'receipt' as const, id: r.id, date: r.date, amount: r.kind === 'income' ? Number(r.total_amount) : -Number(r.total_amount), label: `🧾 ${r.supplier ?? ''}` })),
    ...(costs.data ?? []).filter((c) => !c.receipt_id && !c.pay_run_id).map((c) => ({ kind: 'cost' as const, id: c.id, date: c.date, amount: -Number(c.amount), label: `💵 ${c.supplier ?? c.description ?? ''}` })),
    ...(payLines.data ?? []).filter((l) => finalRuns.has(l.pay_run_id)).map((l) => ({ kind: 'pay' as const, id: l.id, date: finalRuns.get(l.pay_run_id)!.pay_date, amount: -Number(l.net), label: t('bank_wagesFor', { name: who.get(l.staff_id) ?? '' }) })),
  ]
  const taken = new Set(all.flatMap((l) => [l.receipt_id && `receipt:${l.receipt_id}`, l.cost_id && `cost:${l.cost_id}`, l.pay_line_id && `pay:${l.pay_line_id}`].filter(Boolean) as string[]))
  const open = all.filter((l) => l.status === 'open')
  const list = show === 'open' ? open : all
  const matchPatch = (c: Candidate): Partial<BankLine> => ({ status: 'matched', receipt_id: c.kind === 'receipt' ? c.id : null, cost_id: c.kind === 'cost' ? c.id : null, pay_line_id: c.kind === 'pay' ? c.id : null })

  return (
    <>
      <section className="card stack-tight">
        <div className="grid2">
          <label>{t('bank_account')}
            <select value={account} onChange={(e) => setAccount(e.target.value)}>
              {BANKS.map((b) => <option key={b.key} value={b.name}>{b.name}</option>)}
            </select>
          </label>
        </div>
        <label className="btn primary file-btn">
          {doImport.isPending ? t('saving') : t('bank_import')}
          <input type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport.mutate(f); e.target.value = '' }} />
        </label>
        <p className="tiny muted">{t('bank_importHelp')}</p>
        {note && <p className="pill-info small">✓ {note}</p>}
        <ErrorText error={doImport.error} />
      </section>

      {all.length === 0 ? <p className="muted">{t('bank_nothing')}</p> : (
        <>
          <div className="row">
            <span className="small grow">{t('bank_openN', { n: open.length })} · {t('bank_matchedN', { n: all.filter((l) => l.status === 'matched').length })}</span>
            <div className="segmented small-seg">
              <button className={show === 'open' ? 'on' : ''} onClick={() => setShow('open')}>{t('bank_open')}</button>
              <button className={show === 'all' ? 'on' : ''} onClick={() => setShow('all')}>{t('bank_all')}</button>
            </div>
          </div>
          <ul className="list card">
            {list.slice(0, 300).map((l) => {
              const sugg = l.status === 'open' ? bestMatch({ date: l.date, amount: Number(l.amount) }, candidates, taken) : null
              return (
                <li key={l.id} className="stack-tight bank-line">
                  <div className="row">
                    <div className="grow">
                      <div><strong>{l.description || '–'}</strong></div>
                      <div className="small muted">{formatDateShort(l.date, lang)} · {l.account_label}</div>
                    </div>
                    <strong className={Number(l.amount) > 0 ? 'good-text' : ''}>{formatZar(Number(l.amount), lang)}</strong>
                  </div>
                  {l.status === 'open' ? (
                    <>
                      {sugg ? <p className="small">{t('bank_suggest', { label: sugg.label })}</p> : <p className="small warn-text">{t('bank_noMatch')}</p>}
                      <div className="btn-row">
                        {sugg && <button className="btn small primary" onClick={() => update.mutate({ id: l.id, patch: matchPatch(sugg) })}>{t('bank_confirm')}</button>}
                        {!sugg && Number(l.amount) < 0 && <button className="btn small" onClick={() => setAdding({ id: l.id, division: 'general', category: 'other' })}>{t('bank_addCost')}</button>}
                        <button className="btn small ghost" onClick={() => update.mutate({ id: l.id, patch: { status: 'ignored' } })}>{t('bank_ignore')}</button>
                      </div>
                      {adding?.id === l.id && (
                        <div className="subcard stack-tight">
                          <CategoryPicker kind="expense" division={adding.division} category={adding.category} compact onChange={(division, category) => setAdding({ ...adding, division, category })} />
                          <button className="btn small primary" disabled={addCost.isPending} onClick={() => addCost.mutate({ line: l, division: adding.division, category: adding.category })}>{t('save')}</button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="row small">
                      <span className="grow muted">{l.status === 'matched' ? `✓ ${t('bank_matched')}` : t('bank_ignored')}</span>
                      <button className="link-btn" onClick={() => update.mutate({ id: l.id, patch: { status: 'open', receipt_id: null, cost_id: null, pay_line_id: null } })}>{t('bank_undo')}</button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
      <ErrorText error={update.error ?? addCost.error ?? bankLines.error} />
    </>
  )
}

function Suppliers() {
  const { t } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const payees = usePayees()
  const settings = useFarmSettings()
  const [form, setForm] = useState<{ name: string; bank_name: string; account_number: string; branch_code: string; account_type: string; reference: string } | null>(null)
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [refs, setRefs] = useState<Record<string, string>>({})

  const add = useMutation({
    mutationFn: async () => {
      const f = form!
      const { error } = await supabase.from('payees').insert({ farm_id: farmId, name: f.name.trim(), bank_name: f.bank_name || null, account_number: f.account_number.replace(/\D/g, ''), branch_code: f.branch_code.replace(/\D/g, ''), account_type: f.account_type || null, reference: f.reference.trim() || null })
      if (error) throw error
    },
    onSuccess: () => { setForm(null); qc.invalidateQueries({ queryKey: ['payees'] }) },
  })
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('payees').update({ deleted_at: new Date().toISOString() }).eq('id', id); if (error) throw error },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payees'] }),
  })
  if (payees.isLoading) return <Loading />
  const bank = (settings.data?.payment_bank ?? 'other') as BankKey
  const batch = (payees.data ?? []).map((p) => ({ name: p.name, account: p.account_number, branch: p.branch_code, amount: numOrNull(amounts[p.id] ?? '') ?? 0, reference: refs[p.id] ?? p.reference ?? '', type: p.account_type }))
    .filter((p) => p.amount > 0 && !checkPayment(p))

  return (
    <>
      <Section title={t('bank_payees')}>
        {(payees.data ?? []).length === 0 && <p className="muted small">{t('bank_noPayees')}</p>}
        {(payees.data ?? []).map((p) => (
          <div key={p.id} className="subcard stack-tight">
            <div className="row">
              <div className="grow"><strong>{p.name}</strong><div className="tiny muted">{p.bank_name ?? ''} · {p.account_number} · {p.branch_code}</div></div>
              <button className="btn small ghost" aria-label={t('delete')} onClick={() => confirm(`${t('delete')} ${p.name}?`) && remove.mutate(p.id)}>✕</button>
            </div>
            <div className="grid2">
              <label>{t('bank_amount')}<input inputMode="decimal" value={amounts[p.id] ?? ''} onChange={(e) => setAmounts({ ...amounts, [p.id]: e.target.value })} /></label>
              <label>{t('pay_reference')}<input maxLength={20} value={refs[p.id] ?? p.reference ?? ''} onChange={(e) => setRefs({ ...refs, [p.id]: e.target.value })} /></label>
            </div>
          </div>
        ))}
        {form ? (
          <form className="subcard stack-tight" onSubmit={(e) => { e.preventDefault(); add.mutate() }}>
            <label>{t('bank_payeeName')}<input required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <div className="grid2">
              <label>{t('pay_bank')}
                <select value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value, branch_code: ALL_BRANCHES[e.target.value] ?? form.branch_code })}>
                  <option value="">–</option>{Object.keys(ALL_BRANCHES).map((b) => <option key={b} value={b}>{b}</option>)}<option value="Other">Other</option>
                </select>
              </label>
              <label>{t('pay_branch')}<input required inputMode="numeric" maxLength={6} value={form.branch_code} onChange={(e) => setForm({ ...form, branch_code: e.target.value })} /></label>
            </div>
            <label>{t('pay_account')}<input required inputMode="numeric" maxLength={16} value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} /></label>
            <label>{t('pay_reference')}<input maxLength={20} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></label>
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => setForm(null)}>{t('cancel')}</button>
              <button className="btn primary" disabled={add.isPending}>{t('save')}</button>
            </div>
            <ErrorText error={add.error} />
          </form>
        ) : <button className="btn" onClick={() => setForm({ name: '', bank_name: '', account_number: '', branch_code: '', account_type: 'cheque', reference: '' })}>{t('bank_addPayee')}</button>}
      </Section>
      <button className="btn primary" disabled={!batch.length} onClick={() => downloadText(`suppliers-${new Date().toISOString().slice(0, 10)}-${bank}.csv`, paymentCsv(batch, layoutFor(bank, settings.data?.payment_layout)))}>
        {t('bank_makeFile')} {batch.length ? `(${batch.length})` : ''}
      </button>
      <p className="tiny muted">{t('pay_fileHelp')}</p>
      <ErrorText error={remove.error} />
    </>
  )
}

const COLS: Column[] = ['name', 'account', 'branch', 'amount', 'reference', 'type', 'blank']

function LayoutEditor() {
  const { t } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const settings = useFarmSettings()
  const [bank, setBank] = useState<BankKey | null>(null)
  const [layout, setLayout] = useState<Layout | null>(null)
  const b = bank ?? ((settings.data?.payment_bank as BankKey) || 'fnb')
  const l = layout ?? layoutFor(b, settings.data?.payment_bank === b ? settings.data?.payment_layout : null)
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('farm_settings').update({ payment_bank: b, payment_layout: l as never }).eq('farm_id', farmId)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farm_settings'] }),
  })
  if (settings.isLoading) return <Loading />
  const name = BANKS.find((x) => x.key === b)?.name ?? ''
  const setCol = (i: number, c: Column) => setLayout({ ...l, columns: l.columns.map((x, k) => (k === i ? c : x)) })
  return (
    <section className="card stack-tight">
      <label>{t('bank_layoutBank')}
        <select value={b} onChange={(e) => { setBank(e.target.value as BankKey); setLayout(null) }}>
          {BANKS.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
        </select>
      </label>
      <p className="small muted">{t('bank_layoutHelp')}</p>
      <p className={`small ${VERIFIED[b] ? '' : 'warn-text'}`}>{VERIFIED[b] ? t('bank_layoutVerified', { bank: name }) : `⚠ ${t('bank_layoutUnverified', { bank: name })}`}</p>
      {l.columns.map((c, i) => (
        <div key={i} className="row">
          <label className="grow">{t('bank_column', { n: i + 1 })}
            <select value={c} onChange={(e) => setCol(i, e.target.value as Column)}>
              {COLS.map((x) => <option key={x} value={x}>{t(`bank_col_${x}` as DictKey)}</option>)}
            </select>
          </label>
          <button className="btn small ghost" aria-label={t('delete')} onClick={() => setLayout({ ...l, columns: l.columns.filter((_, k) => k !== i) })}>✕</button>
        </div>
      ))}
      <button className="btn small" onClick={() => setLayout({ ...l, columns: [...l.columns, 'blank'] })}>{t('bank_addColumn')}</button>
      <label className="check"><input type="checkbox" checked={l.header} onChange={(e) => setLayout({ ...l, header: e.target.checked })} />{t('bank_header')}</label>
      <label className="check"><input type="checkbox" checked={l.plainText} onChange={(e) => setLayout({ ...l, plainText: e.target.checked })} />{t('bank_plain')}</label>
      <span className="label-text">{t('bank_preview')}</span>
      <pre className="csv-preview">{paymentCsv([{ name: 'Jan Arendse', account: '1234567890', branch: '470010', amount: 5494.5, reference: 'Wages Nov 2026', type: 'savings' }], l)}</pre>
      <div className="btn-row">
        <button className="btn" onClick={() => setLayout(DEFAULT_LAYOUTS[b])}>{t('bank_reset')}</button>
        <button className="btn primary" disabled={save.isPending} onClick={() => save.mutate()}>{save.isSuccess && !layout && !bank ? `✓ ${t('saved')}` : t('save')}</button>
      </div>
      <ErrorText error={save.error} />
    </section>
  )
}
