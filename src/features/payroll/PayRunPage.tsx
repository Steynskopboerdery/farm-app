import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ErrorText, Loading, Section, numOrNull } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { checkPayment, layoutFor, paymentCsv, type BankKey, type Payment } from '../../lib/calc/bankFiles'
import { monthsIn, payLine, runTotals, worked, type PayBasis } from '../../lib/calc/payroll'
import { defaultSeasonId } from '../../lib/fieldRecords'
import { formatNumber, formatZar } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { downloadText, useDiaryBetween, usePayLines, usePayRuns, useStaffPay, type PayLine } from '../../lib/payroll'
import { useFarmSettings, useSeasons } from '../../lib/queries'
import { supabase } from '../../lib/supabase'
import { useStaff } from '../../lib/team'
import { DateInput } from '../../components/DateInput'

type Draft = PayLine & { _new?: boolean }
const n0 = (v: unknown) => Number(v) || 0

export function PayRunPage() {
  const { id } = useParams<{ id: string }>()
  const { t, lang } = useI18n()
  const { isOwner, farm } = useFarm()
  const farmId = useFarmId()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const runs = usePayRuns()
  const saved = usePayLines(id)
  const staff = useStaff()
  const pay = useStaffPay()
  const settings = useFarmSettings()
  const seasons = useSeasons()
  const run = runs.data?.find((r) => r.id === id)
  const [head, setHead] = useState<{ period_start: string; period_end: string; pay_date: string } | null>(null)
  const [lines, setLines] = useState<Draft[] | null>(null)
  useEffect(() => { if (run && !head) setHead({ period_start: run.period_start, period_end: run.period_end, pay_date: run.pay_date }) }, [run, head])
  useEffect(() => { if (saved.data && !lines) setLines(saved.data) }, [saved.data, lines])
  const diary = useDiaryBetween(head?.period_start ?? '2000-01-01', head?.period_end ?? '2000-01-01')
  const final = run?.status === 'final'
  const months = head ? monthsIn(head.period_start, head.period_end) : 1
  const person = useMemo(() => new Map((staff.data ?? []).map((s) => [s.id, s])), [staff.data])

  function recompute(l: Draft, patch: Partial<Draft>): Draft {
    const n = { ...l, ...patch }
    const r = payLine({ basis: n.pay_basis as PayBasis, rate: Number(n.rate), units: Number(n.units), overtime: Number(n.overtime), bonus: Number(n.bonus), deductions: Number(n.deductions), paye: Number(n.paye), uif: Number(n.uif_employee) > 0 || pay.data?.find((p) => p.staff_id === n.staff_id)?.uif !== false, periodMonths: months })
    return { ...n, basic: r.basic, gross: r.gross, uif_employee: r.uifEmployee, uif_employer: r.uifEmployer, net: r.net }
  }
  const setLine = (sid: string, patch: Partial<Draft>) => setLines((ls) => ls!.map((l) => (l.staff_id === sid ? recompute(l, patch) : l)))

  const saveAll = async () => {
    if (!head || !lines) return
    const { error } = await supabase.from('pay_runs').update(head).eq('id', id!)
    if (error) throw error
    const keep = new Set(lines.map((l) => l.staff_id))
    const gone = (saved.data ?? []).filter((l) => !keep.has(l.staff_id)).map((l) => l.id)
    if (gone.length) { const { error: e } = await supabase.from('pay_lines').delete().in('id', gone); if (e) throw e }
    if (lines.length) {
      const { error: e2 } = await supabase.from('pay_lines').upsert(lines.map((l) => ({
        farm_id: farmId, pay_run_id: id!, staff_id: l.staff_id, pay_basis: l.pay_basis, rate: n0(l.rate), units: n0(l.units), basic: n0(l.basic), overtime: n0(l.overtime), bonus: n0(l.bonus),
        deductions: n0(l.deductions), deduction_note: l.deduction_note ?? null, uif_employee: n0(l.uif_employee), uif_employer: n0(l.uif_employer), paye: n0(l.paye), gross: n0(l.gross), net: n0(l.net), notes: l.notes ?? null,
      })), { onConflict: 'pay_run_id,staff_id' })
      if (e2) throw e2
    }
  }
  const refresh = () => { for (const k of ['pay_runs', 'pay_lines', 'costs', 'budget']) qc.invalidateQueries({ queryKey: [k] }); setLines(null) }

  const save = useMutation({ mutationFn: saveAll, onSuccess: refresh })
  const finalise = useMutation({
    mutationFn: async () => {
      await saveAll()
      const season = (seasons.data ?? []).find((s) => s.year === Number(head!.pay_date.slice(0, 4)))?.id ?? defaultSeasonId(seasons.data)
      const label = `${head!.period_start} – ${head!.period_end}`
      const costRows = lines!.filter((l) => Number(l.gross) > 0).map((l) => ({
        farm_id: farmId, date: head!.pay_date, amount: Number(l.gross), division: 'labour', category: person.get(l.staff_id)?.employment_type === 'casual' ? 'casual_labour' : 'wages',
        supplier: person.get(l.staff_id)?.full_name ?? null, description: `${t('pay_title')} ${label}`, pay_run_id: id!, season_id: season,
      }))
      const uifFarm = runTotals(lines!).uifEmployer
      if (uifFarm > 0) costRows.push({ farm_id: farmId, date: head!.pay_date, amount: uifFarm, division: 'labour', category: 'wages', supplier: 'UIF', description: `${t('pay_uifFarm')} ${label}`, pay_run_id: id!, season_id: season })
      const { error: e0 } = await supabase.from('costs').delete().eq('pay_run_id', id!)
      if (e0) throw e0
      if (costRows.length) { const { error } = await supabase.from('costs').insert(costRows); if (error) throw error }
      const { error: e2 } = await supabase.from('pay_runs').update({ status: 'final' }).eq('id', id!)
      if (e2) throw e2
    },
    onSuccess: refresh,
  })
  const reopen = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('costs').delete().eq('pay_run_id', id!)
      if (error) throw error
      const { error: e2 } = await supabase.from('pay_runs').update({ status: 'draft' }).eq('id', id!)
      if (e2) throw e2
    },
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('pay_runs').update({ deleted_at: new Date().toISOString() }).eq('id', id!)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pay_runs'] }); navigate('/payroll') },
  })

  const [busySlips, setBusySlips] = useState(false)
  async function payslips() {
    setBusySlips(true)
    try {
      const { payslipsBlob } = await import('./payslipPdf')
      const blob = await payslipsBlob({
        run: { ...run!, ...head! }, lines: lines!, people: person, t, lang,
        employer: { name: settings.data?.legal_name || farm?.name || '', address: settings.data?.address ?? null, phone: settings.data?.phone ?? null },
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = `payslips-${head!.period_start}.pdf`; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
    } finally { setBusySlips(false) }
  }

  if (!isOwner) return <Navigate to="/" replace />
  if (runs.isLoading || saved.isLoading || staff.isLoading || !lines || !head) return <Loading />
  if (!run) return <div className="page"><Link to="/payroll" className="back">‹ {t('pay_title')}</Link></div>

  const totals = runTotals(lines)
  const notIn = (staff.data ?? []).filter((s) => s.active && !lines.some((l) => l.staff_id === s.id))
  const bank = (settings.data?.payment_bank ?? 'other') as BankKey
  const monthLabel = new Intl.DateTimeFormat(lang === 'af' ? 'af-ZA' : 'en-ZA', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${head.period_end}T12:00:00Z`))
  const payments: { p: Payment; who: string }[] = lines.map((l) => {
    const sp = pay.data?.find((x) => x.staff_id === l.staff_id)
    const who = person.get(l.staff_id)?.full_name ?? '–'
    return { who, p: { name: sp?.account_holder || who, account: sp?.account_number ?? '', branch: sp?.branch_code ?? '', amount: Number(l.net), reference: t('pay_wagesRef', { period: monthLabel }), type: sp?.account_type } }
  })
  const good = payments.filter((x) => !checkPayment(x.p))
  const missing = payments.filter((x) => checkPayment(x.p)).map((x) => x.who)

  function addPerson(sid: string) {
    const sp = pay.data?.find((x) => x.staff_id === sid)
    const basis = (sp?.pay_basis ?? 'daily') as PayBasis
    const w = worked(diary.data ?? [], sid, head!.period_start, head!.period_end)
    const units = basis === 'monthly' ? 1 : basis === 'daily' ? w.days : w.hours
    const base = { id: `new-${sid}`, farm_id: farmId, pay_run_id: id!, staff_id: sid, pay_basis: basis, rate: Number(sp?.rate ?? 0), units, basic: 0, overtime: 0, bonus: 0, deductions: 0, deduction_note: null, uif_employee: sp?.uif === false ? 0 : 1, uif_employer: 0, paye: basis === 'monthly' ? Number(sp?.paye ?? 0) : 0, gross: 0, net: 0, notes: null, created_at: '', updated_at: '', _new: true }
    setLines([...lines!, recompute(base, {})])
  }

  const num = (v: string) => numOrNull(v) ?? 0
  return (
    <div className="page stack">
      <Link to="/payroll" className="back">‹ {t('pay_title')}</Link>
      <div className="card-head"><h1>{t('pay_period')}</h1><span className={`badge ${final ? 'st-ok' : ''}`}>{t(final ? 'pay_final' : 'pay_draft')}</span></div>
      <section className="card stack-tight">
        <div className="grid2">
          <label>{t('pay_from')}<DateInput disabled={final} value={head.period_start} onChange={(e) => setHead({ ...head, period_start: e.target.value })} /></label>
          <label>{t('pay_to')}<DateInput disabled={final} value={head.period_end} onChange={(e) => setHead({ ...head, period_end: e.target.value })} /></label>
        </div>
        <label>{t('pay_date')}<DateInput disabled={final} value={head.pay_date} onChange={(e) => setHead({ ...head, pay_date: e.target.value })} /></label>
      </section>

      {lines.map((l) => {
        const p = person.get(l.staff_id)
        const w = worked(diary.data ?? [], l.staff_id, head.period_start, head.period_end)
        const r = payLine({ basis: l.pay_basis as PayBasis, rate: Number(l.rate), units: Number(l.units), overtime: Number(l.overtime), bonus: Number(l.bonus), deductions: Number(l.deductions), paye: Number(l.paye), uif: Number(l.uif_employee) > 0, periodMonths: months })
        return (
          <section key={l.staff_id} className="card stack-tight">
            <div className="card-head"><h2>{p?.full_name ?? '–'}</h2><strong>{formatZar(Number(l.net), lang)}</strong></div>
            <p className="tiny muted">{t('pay_fromDiary', { days: w.days, hours: formatNumber(w.hours, 1, lang) })}</p>
            <fieldset disabled={final} className="plain-fieldset stack-tight">
              <div className="grid2">
                <label>{t(`pay_units_${l.pay_basis}` as DictKey)}<input inputMode="decimal" defaultValue={String(l.units)} onChange={(e) => setLine(l.staff_id, { units: num(e.target.value) })} /></label>
                <label>{t('pay_rate')}<input inputMode="decimal" defaultValue={String(l.rate)} onChange={(e) => setLine(l.staff_id, { rate: num(e.target.value) })} /></label>
              </div>
              <div className="grid2">
                <label>{t('pay_overtime')}<input inputMode="decimal" defaultValue={Number(l.overtime) || ''} onChange={(e) => setLine(l.staff_id, { overtime: num(e.target.value) })} /></label>
                <label>{t('pay_bonus')}<input inputMode="decimal" defaultValue={Number(l.bonus) || ''} onChange={(e) => setLine(l.staff_id, { bonus: num(e.target.value) })} /></label>
              </div>
              <div className="grid2">
                <label>{t('pay_deductions')}<input inputMode="decimal" defaultValue={Number(l.deductions) || ''} onChange={(e) => setLine(l.staff_id, { deductions: num(e.target.value) })} /></label>
                <label>{t('pay_paye')}<input inputMode="decimal" defaultValue={Number(l.paye) || ''} onChange={(e) => setLine(l.staff_id, { paye: num(e.target.value) })} /></label>
              </div>
              {Number(l.deductions) > 0 && <label>{t('pay_deductionNote')}<input defaultValue={l.deduction_note ?? ''} onChange={(e) => setLines((ls) => ls!.map((x) => (x.staff_id === l.staff_id ? { ...x, deduction_note: e.target.value || null } : x)))} /></label>}
            </fieldset>
            <div className="small pay-sum">
              <span>{t('pay_gross')}: <strong>{formatZar(Number(l.gross), lang)}</strong></span>
              <span>{t('pay_uifWorker')}: {formatZar(Number(l.uif_employee), lang)}</span>
              <span>{t('pay_uifFarm')}: {formatZar(Number(l.uif_employer), lang)}</span>
            </div>
            {r.payeHint && <p className="small warn-text">⚠ {t('pay_payeHint')}</p>}
            {!final && <button className="link-btn small" onClick={() => setLines(lines.filter((x) => x.staff_id !== l.staff_id))}>{t('pay_remove')}</button>}
          </section>
        )
      })}

      {!final && notIn.length > 0 && (
        <label>{t('pay_addPerson')}
          <select value="" onChange={(e) => e.target.value && addPerson(e.target.value)}>
            <option value="">–</option>{notIn.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </label>
      )}

      <Section title={t('pay_totals')}>
        <div className="stats">
          <div className="stat"><span className="stat-n">{formatZar(totals.net, lang)}</span><span className="stat-l">{t('pay_net')}</span></div>
          <div className="stat"><span className="stat-n">{formatZar(totals.cost, lang)}</span><span className="stat-l">{t('pay_costToFarm')}</span></div>
        </div>
        <p className="small muted">{t('pay_gross')} {formatZar(totals.gross, lang)} · UIF {formatZar(totals.uifEmployee + totals.uifEmployer, lang)} · {t('pay_paye').replace(' (R)', '')} {formatZar(totals.paye, lang)}</p>
      </Section>

      {!final ? (
        <div className="stack-tight">
          <button className="btn" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? t('saving') : t('pay_save')}</button>
          <button className="btn primary big" disabled={finalise.isPending || !lines.length} onClick={() => finalise.mutate()}>{finalise.isPending ? t('saving') : t('pay_finalise')}</button>
          <p className="tiny muted">{t('pay_finaliseHelp')}</p>
          <button className="btn ghost danger-text" onClick={() => confirm(`${t('pay_deleteRun')}?`) && remove.mutate()}>{t('pay_deleteRun')}</button>
        </div>
      ) : (
        <div className="stack-tight">
          <button className="btn" disabled={busySlips} onClick={payslips}>{busySlips ? '…' : t('pay_payslips')}</button>
          <button className="btn primary" disabled={!good.length} onClick={() => downloadText(`wages-${head.pay_date}-${bank}.csv`, paymentCsv(good.map((x) => x.p), layoutFor(bank, settings.data?.payment_layout)))}>{t('pay_file')}</button>
          {missing.length > 0 && <p className="small warn-text">⚠ {t('pay_fileMissing', { names: missing.join(', ') })}</p>}
          <p className="tiny muted">{t('pay_fileHelp')} <Link to="/bank?tab=layout">{t('bank_tabLayout')} ›</Link></p>
          <button className="btn ghost" disabled={reopen.isPending} onClick={() => confirm(t('pay_reopenConfirm')) && reopen.mutate()}>{t('pay_reopen')}</button>
        </div>
      )}
      <ErrorText error={save.error ?? finalise.error ?? reopen.error ?? remove.error} />
    </div>
  )
}
