import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ErrorText, numOrNull } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { todayIso } from '../../lib/calc/dates'
import type { PaymentMethod } from '../../lib/calc/receiptParse'
import { CROP_OPTIONS } from '../../lib/crops'
import { defaultSeasonId } from '../../lib/fieldRecords'
import { formatZar } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useFields, useGroups, useSeasons } from '../../lib/queries'
import { draftLines, readReceipt, saveReceipt, takePendingReceipt, useCategoryRules, useCustomCategories, type DraftLine, type Reading } from '../../lib/receipts'
import { categoriesIn, type Division } from '../../lib/receiptCategories'
import { CategoryPicker } from './CategoryPicker'
import { ReceiptPicker } from './ReceiptButton'
import { DateInput } from '../../components/DateInput'

const PAYMENTS: PaymentMethod[] = ['cash', 'card', 'eft', 'account', 'other']
const money = (s: string) => numOrNull(s.replace(/\s/g, '').replace(/^R/i, ''))

/** Photo → review → save. Reading happens on the phone; the farmer checks the lines (unsure ones are marked) and saves. */
export function QuickReceiptPage() {
  const { isOwner } = useFarm()
  const [file, setFile] = useState<File | null>(() => takePendingReceipt())
  const [round, setRound] = useState(0)
  if (!isOwner) return <Navigate to="/" replace />
  return file
    ? <Review key={round} file={file} onAnother={(f) => { setFile(f); setRound(round + 1) }} />
    : <Start onFile={setFile} />
}

function Start({ onFile }: { onFile: (f: File) => void }) {
  const { t } = useI18n()
  return (
    <div className="page stack">
      <Link to="/" className="back">‹ {t('back')}</Link>
      <h1>🧾 {t('rcTitle')}</h1>
      <ReceiptPicker onFile={onFile} />
    </div>
  )
}

function Review({ file, onAnother }: { file: File; onAnother: (f: File) => void }) {
  const { t, w, lang } = useI18n()
  const tt = (k: string) => t(k as DictKey)
  const farmId = useFarmId()
  const qc = useQueryClient()
  const custom = useCustomCategories()
  const rules = useCategoryRules()
  const fields = useFields()
  const groups = useGroups()
  const seasons = useSeasons()
  const preview = useMemo(() => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const [progress, setProgress] = useState(0)
  const [reading, setReading] = useState<Reading | null>(null)
  const [readError, setReadError] = useState<string | null>(null)
  const [head, setHead] = useState({ kind: 'expense' as 'expense' | 'income', supplier: '', date: todayIso(), total: '', vat: '', payment: '' as PaymentMethod | '' })
  const [lines, setLines] = useState<DraftLine[] | null>(null)
  const [openTag, setOpenTag] = useState<string | null>(null)
  const started = useRef(false)
  const ready = !custom.isLoading && !rules.isLoading

  useEffect(() => {
    if (!ready || started.current) return
    started.current = true
    readReceipt(file, farmId, custom.data ?? [], tt, setProgress)
      .then((r) => {
        setReading(r)
        setHead({ kind: r.kind, supplier: r.supplier ?? '', date: r.date ?? todayIso(), total: r.total != null ? String(r.total) : '', vat: r.vat != null ? String(r.vat) : '', payment: r.payment ?? '' })
        setLines(draftLines(r, { rules: rules.data ?? [], custom: custom.data ?? [] }))
      })
      .catch((e) => {
        setReadError(e instanceof Error ? e.message : String(e))
        setLines(draftLines({ supplier: null, date: null, total: null, vat: null, payment: null, kind: 'expense', items: [], confidence: 'low', reader: 'phone', text: '' }, { rules: [], custom: [] }))
      })
    // Read once per photo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const setLine = (key: string, patch: Partial<DraftLine>) => setLines((ls) => ls!.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const ctx = { rules: rules.data ?? [], custom: custom.data ?? [] }

  function switchKind(kind: 'expense' | 'income') {
    if (kind === head.kind || !lines) return
    setHead({ ...head, kind })
    const base: Reading = { ...(reading ?? { supplier: null, date: null, total: null, vat: null, payment: null, confidence: 'low', reader: 'phone', text: '' }), kind, supplier: head.supplier, items: lines.map((l) => ({ description: l.description, quantity: l.quantity, unit: l.unit, amount: money(l.amount) })) }
    setLines(draftLines(base, ctx).map((l, i) => ({ ...l, amount: lines[i]?.amount ?? l.amount })))
  }

  function addLine(description = '', amount = '') {
    const div: Division = head.kind === 'income' ? 'income' : 'general'
    const cat = head.kind === 'income' ? 'other_income' : 'other'
    setLines((ls) => [...(ls ?? []), { key: `n${Date.now()}`, description, quantity: null, unit: null, amount, division: div, category: categoriesIn(div, ctx.custom).includes(cat) ? cat : categoriesIn(div, ctx.custom)[0], suggested: { division: div, category: cat, confidence: 'low', source: 'none' }, fieldId: '', groupId: '', crop: '' }])
  }

  const total = money(head.total)
  const sum = Math.round((lines ?? []).reduce((s, l) => s + (money(l.amount) ?? 0), 0) * 100) / 100
  const diff = total != null ? Math.round((total - sum) * 100) / 100 : 0
  const seasonId = (seasons.data ?? []).find((s) => s.year === Number(head.date.slice(0, 4)))?.id ?? defaultSeasonId(seasons.data)

  const save = useMutation({
    mutationFn: async () => {
      const ls = (lines ?? []).map((l) => ({ ...l, amountNum: money(l.amount) ?? NaN }))
      if (!ls.length || ls.some((l) => !Number.isFinite(l.amountNum) || l.amountNum === 0)) throw new Error(t('rcNeedAmount'))
      return saveReceipt({
        farmId, file, kind: head.kind, supplier: head.supplier.trim(), date: head.date, total: total ?? sum, vat: money(head.vat),
        payment: head.payment || null, seasonId, reader: reading?.reader ?? 'manual', reading, lines: ls, rules: rules.data ?? [],
      })
    },
    onSuccess: () => {
      for (const k of ['costs', 'receipts', 'category_rules', 'invoices', 'customers', 'sale_items', 'budget']) qc.invalidateQueries({ queryKey: [k] })
    },
  })

  if (save.isSuccess) {
    return (
      <div className="page stack">
        <section className="card stack rc-done">
          <h1>✓ {t('saved')}</h1>
          <p>{head.kind === 'expense' ? t('rcSavedCosts', { n: lines!.length }) : t('rcSavedIncome')}</p>
          {save.data.learned > 0 && <p className="small muted">🧠 {t('rcLearnedN', { n: save.data.learned })}</p>}
          <ReceiptPicker onFile={onAnother} compact label={t('rcAnother')} />
          <Link className="btn" to={head.kind === 'expense' ? '/inventory?tab=costs' : '/sales?tab=received'}>{head.kind === 'expense' ? t('rcSeeCosts') : t('rcSeeIncome')}</Link>
          <Link className="btn ghost" to="/">{t('back')}</Link>
        </section>
      </div>
    )
  }

  return (
    <div className="page stack rc-page form-page">
      <Link to="/" className="back">‹ {t('back')}</Link>
      <h1>🧾 {t('rcTitle')}</h1>
      <div className="rc-photo">
        {preview ? <a href={preview} target="_blank" rel="noopener"><img src={preview} alt="" /></a> : <div className="rc-pdf">📄 {file.name}</div>}
      </div>

      {!lines ? (
        <section className="card stack">
          <p><strong>{t('rcReading')}</strong> {progress > 0 ? `${Math.round(progress * 100)}%` : ''}</p>
          <div className="progress"><span style={{ width: `${Math.max(5, progress * 100)}%` }} /></div>
          <p className="small muted">{t('rcReadingNote')}</p>
        </section>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
          {readError ? <p className="warning small">{t('rcReadFailed')}</p>
            : <p className="small muted">{reading?.reader === 'ai' ? t('rcReadAi') : t('rcReadPhone')} · {t(`conf_${reading?.confidence ?? 'low'}` as DictKey)}. {t('rcCheck')}</p>}

          <div className="segmented">
            <button type="button" className={head.kind === 'expense' ? 'on' : ''} onClick={() => switchKind('expense')}>💸 {t('rcExpense')}</button>
            <button type="button" className={head.kind === 'income' ? 'on' : ''} onClick={() => switchKind('income')}>💰 {t('rcIncome')}</button>
          </div>

          <section className="card stack">
            <label>{head.kind === 'income' ? t('rcBuyer') : t('rcSupplier')}<input value={head.supplier} onChange={(e) => setHead({ ...head, supplier: e.target.value })} /></label>
            <div className="grid2">
              <label>{t('date')}<DateInput required value={head.date} onChange={(e) => setHead({ ...head, date: e.target.value })} /></label>
              <label>{t('rcPayment')}
                <select value={head.payment} onChange={(e) => setHead({ ...head, payment: e.target.value as PaymentMethod | '' })}>
                  <option value="">–</option>{PAYMENTS.map((p) => <option key={p} value={p}>{t(`rcPay_${p}` as DictKey)}</option>)}
                </select>
              </label>
            </div>
            <div className="grid2">
              <label>{t('rcTotal')}<input inputMode="decimal" value={head.total} onChange={(e) => setHead({ ...head, total: e.target.value })} /></label>
              <label>{t('rcVat')}<input inputMode="decimal" value={head.vat} onChange={(e) => setHead({ ...head, vat: e.target.value })} /></label>
            </div>
          </section>

          <section className="card stack">
            <h2>{t('rcLines')}</h2>
            {lines.map((l) => {
              const unsure = l.suggested.confidence === 'low' && l.category === l.suggested.category
              return (
                <div key={l.key} className={`subcard stack-tight rc-line ${unsure ? 'unsure' : ''}`}>
                  <div className="rc-line-top">
                    <input className="grow" aria-label={t('rcItem')} placeholder={t('rcItem')} value={l.description} onChange={(e) => setLine(l.key, { description: e.target.value })} />
                    <button type="button" className="btn small ghost" aria-label={t('rcRemoveLine')} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>✕</button>
                  </div>
                  <label className="rc-amount-row"><span>R</span>
                    <input className="rc-amount" inputMode="decimal" aria-label={t('amount')} placeholder="0.00" value={l.amount} onChange={(e) => setLine(l.key, { amount: e.target.value })} />
                  </label>
                  {unsure && <p className="small warn-text">⚠ {t('rcUnsure')}</p>}
                  {!unsure && l.suggested.source === 'learned' && l.category === l.suggested.category && <p className="tiny muted">🧠 {t('rcLearned')}</p>}
                  <CategoryPicker kind={head.kind} division={l.division} category={l.category} unsure={unsure} compact
                    onChange={(division, category) => setLine(l.key, { division, category })} />
                  {openTag === l.key || l.fieldId || l.groupId || l.crop ? (
                    <div className="grid3">
                      <label>{t('linkField')}
                        <select value={l.fieldId} onChange={(e) => setLine(l.key, { fieldId: e.target.value })}>
                          <option value="">–</option>{(fields.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      </label>
                      {head.kind === 'expense' && (
                        <label>{t('rcCrop')}
                          <select value={l.crop} onChange={(e) => setLine(l.key, { crop: e.target.value })}>
                            <option value="">–</option>{CROP_OPTIONS.map((c) => <option key={c} value={c}>{w(c)}</option>)}
                          </select>
                        </label>
                      )}
                      <label>{t('linkGroup')}
                        <select value={l.groupId} onChange={(e) => setLine(l.key, { groupId: e.target.value })}>
                          <option value="">–</option>{(groups.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      </label>
                    </div>
                  ) : (
                    <button type="button" className="link-btn small" onClick={() => setOpenTag(l.key)}>🏷 {t('rcTag')}</button>
                  )}
                </div>
              )
            })}
            <button type="button" className="btn small" onClick={() => addLine()}>{t('rcAddLine')}</button>
            <p className="small">{t('rcLinesAdd', { amount: formatZar(sum, lang) })}</p>
            {total != null && Math.abs(diff) >= 0.01 && (
              <div className="warning small">
                {t('rcDiff', { amount: formatZar(Math.abs(diff), lang) })}{' '}
                {diff > 0 && <button type="button" className="btn small" onClick={() => addLine(t('rcDiffLine'), diff.toFixed(2))}>{t('rcAddDiff')}</button>}
              </div>
            )}
          </section>

          <div className="rc-save">
            <button className="btn primary big" disabled={save.isPending}>{save.isPending ? t('saving') : `✓ ${t('rcSave', { amount: formatZar(total ?? sum, lang) })}`}</button>
            <ErrorText error={save.error} />
          </div>
        </form>
      )}
    </div>
  )
}
