import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ErrorText, Loading, Section, numOrNull } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { ALL_BRANCHES } from '../../lib/calc/bankFiles'
import { todayIso } from '../../lib/calc/dates'
import { defaultUnits, monthsIn, nextPeriod, payLine, worked, type PayBasis } from '../../lib/calc/payroll'
import { formatDateShort, formatZar } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { usePayLines, usePayRuns, useStaffPay, type StaffPay } from '../../lib/payroll'
import { supabase, type Tables } from '../../lib/supabase'
import { useStaff } from '../../lib/team'

export function PayrollPage() {
  const { t, lang } = useI18n()
  const { isOwner } = useFarm()
  const farmId = useFarmId()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const staff = useStaff()
  const pay = useStaffPay()
  const runs = usePayRuns()
  const lines = usePayLines()

  const create = useMutation({
    mutationFn: async () => {
      const last = runs.data?.[0] ?? null
      const { start, end } = nextPeriod(last, todayIso())
      const { data: run, error } = await supabase.from('pay_runs').insert({ farm_id: farmId, period_start: start, period_end: end, pay_date: end }).select('*').single()
      if (error) throw error
      const { data: diary, error: e2 } = await supabase.from('work_diary').select('staff_id, date, hours').eq('farm_id', farmId).is('deleted_at', null).gte('date', start).lte('date', end)
      if (e2) throw e2
      const months = monthsIn(start, end)
      const people = (staff.data ?? []).filter((s) => s.active)
      const rows = people.map((s) => {
        const p = pay.data?.find((x) => x.staff_id === s.id)
        if (!p || !Number(p.rate)) return null
        const basis = p.pay_basis as PayBasis
        const units = defaultUnits(basis, start, end, worked(diary ?? [], s.id, start, end))
        const paye = basis === 'monthly' ? Number(p.paye) * months : 0
        const r = payLine({ basis, rate: Number(p.rate), units, uif: p.uif, periodMonths: months, paye })
        return { farm_id: farmId, pay_run_id: run.id, staff_id: s.id, pay_basis: basis, rate: Number(p.rate), units, basic: r.basic, gross: r.gross, uif_employee: r.uifEmployee, uif_employer: r.uifEmployer, paye: r.paye, net: r.net }
      }).filter((x): x is NonNullable<typeof x> => !!x)
      if (rows.length) { const { error: e3 } = await supabase.from('pay_lines').insert(rows); if (e3) throw e3 }
      return run.id
    },
    onSuccess: (id) => { qc.invalidateQueries({ queryKey: ['pay_runs'] }); qc.invalidateQueries({ queryKey: ['pay_lines'] }); navigate(`/payroll/${id}`) },
  })

  if (!isOwner) return <Navigate to="/" replace />
  if (staff.isLoading || pay.isLoading || runs.isLoading) return <Loading />
  const active = (staff.data ?? []).filter((s) => s.active)

  return (
    <div className="page stack">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>💵 {t('pay_title')}</h1>
      <p className="muted">{t('pay_intro')}</p>

      <Section title={t('pay_runs')}>
        <button className="btn primary" disabled={create.isPending || !active.length} onClick={() => create.mutate()}>{create.isPending ? t('saving') : t('pay_newRun')}</button>
        <ErrorText error={create.error} />
        {(runs.data ?? []).length === 0 ? <p className="muted small">{t('pay_noRuns')}</p> : (
          <ul className="list">
            {runs.data!.map((r) => {
              const net = (lines.data ?? []).filter((l) => l.pay_run_id === r.id).reduce((s, l) => s + Number(l.net), 0)
              return (
                <li key={r.id}>
                  <Link className="row link-row" to={`/payroll/${r.id}`}>
                    <div className="grow">
                      <div><strong>{formatDateShort(r.period_start, lang)} – {formatDateShort(r.period_end, lang)}</strong></div>
                      <div className="small muted">{t('pay_date')}: {formatDateShort(r.pay_date, lang)}</div>
                    </div>
                    <span className={`badge ${r.status === 'final' ? 'st-ok' : ''}`}>{t(r.status === 'final' ? 'pay_final' : 'pay_draft')}</span>
                    <strong>{formatZar(net, lang)}</strong>
                    <span className="chev">›</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      <Section title={t('pay_settings')}>
        <p className="small muted">{t('pay_settingsHelp')}</p>
        {active.length === 0 ? <p className="muted">{t('pay_noStaff')} <Link to="/team">→</Link></p>
          : active.map((s) => <PersonPay key={s.id} person={s} current={pay.data?.find((x) => x.staff_id === s.id) ?? null} />)}
      </Section>
    </div>
  )
}

function PersonPay({ person, current }: { person: Tables<'staff'>; current: StaffPay | null }) {
  const { t, lang } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(() => ({
    pay_basis: (current?.pay_basis ?? 'daily') as PayBasis, rate: current ? String(current.rate) : '', uif: current?.uif ?? true, paye: current && Number(current.paye) ? String(current.paye) : '',
    bank_name: current?.bank_name ?? '', account_holder: current?.account_holder ?? person.full_name, account_number: current?.account_number ?? '', branch_code: current?.branch_code ?? '', account_type: current?.account_type ?? 'savings',
  }))
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('staff_pay').upsert({
        staff_id: person.id, farm_id: farmId, pay_basis: f.pay_basis, rate: numOrNull(f.rate) ?? 0, uif: f.uif, paye: numOrNull(f.paye) ?? 0,
        bank_name: f.bank_name || null, account_holder: f.account_holder.trim() || null,
        account_number: f.account_number.replace(/\D/g, '') || null, branch_code: f.branch_code.replace(/\D/g, '') || null, account_type: f.account_type || null,
      })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff_pay'] }); setOpen(false) },
  })
  const summary = current && Number(current.rate)
    ? `${formatZar(Number(current.rate), lang)} / ${t(`pay_basis_${current.pay_basis}` as DictKey).toLowerCase()}${current.account_number ? '' : ` · ⚠ ${t('pay_bankMissing')}`}`
    : `⚠ ${t('pay_notSet')}`

  return (
    <div className="subcard stack-tight">
      <button className="row plain-btn" onClick={() => setOpen(!open)}>
        <div className="grow"><strong>{person.full_name}</strong><div className="small muted">{summary}</div></div>
        <span className="chev">{open ? '▾' : '›'}</span>
      </button>
      {open && (
        <form className="stack-tight" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
          <div className="grid2">
            <label>{t('pay_basis')}
              <select value={f.pay_basis} onChange={(e) => setF({ ...f, pay_basis: e.target.value as PayBasis })}>
                {(['daily', 'hourly', 'monthly'] as PayBasis[]).map((b) => <option key={b} value={b}>{t(`pay_basis_${b}` as DictKey)}</option>)}
              </select>
            </label>
            <label>{t('pay_rate')}<input inputMode="decimal" required value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></label>
          </div>
          <label className="check"><input type="checkbox" checked={f.uif} onChange={(e) => setF({ ...f, uif: e.target.checked })} />{t('pay_uif')}</label>
          {f.pay_basis === 'monthly' && (
            <label>{t('pay_payeMonthly')}<input inputMode="decimal" value={f.paye} onChange={(e) => setF({ ...f, paye: e.target.value })} /><span className="hint">{t('pay_payeHelp')}</span></label>
          )}
          <div className="grid2">
            <label>{t('pay_bank')}
              <select value={f.bank_name} onChange={(e) => setF({ ...f, bank_name: e.target.value, branch_code: ALL_BRANCHES[e.target.value] ?? f.branch_code })}>
                <option value="">–</option>{Object.keys(ALL_BRANCHES).map((b) => <option key={b} value={b}>{b}</option>)}<option value="Other">Other</option>
              </select>
            </label>
            <label>{t('pay_branch')}<input inputMode="numeric" maxLength={6} value={f.branch_code} onChange={(e) => setF({ ...f, branch_code: e.target.value })} /></label>
          </div>
          <label>{t('pay_account')}<input inputMode="numeric" maxLength={16} value={f.account_number} onChange={(e) => setF({ ...f, account_number: e.target.value })} /></label>
          <div className="grid2">
            <label>{t('pay_holder')}<input value={f.account_holder} onChange={(e) => setF({ ...f, account_holder: e.target.value })} /></label>
            <label>{t('pay_type')}
              <select value={f.account_type} onChange={(e) => setF({ ...f, account_type: e.target.value })}>
                {['savings', 'cheque', 'transmission'].map((a) => <option key={a} value={a}>{t(`pay_type_${a}` as DictKey)}</option>)}
              </select>
            </label>
          </div>
          <button className="btn primary" disabled={save.isPending}>{save.isPending ? t('saving') : t('save')}</button>
          <ErrorText error={save.error} />
        </form>
      )}
    </div>
  )
}
