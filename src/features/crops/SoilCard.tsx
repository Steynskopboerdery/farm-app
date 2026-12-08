import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { DateInput } from '../../components/DateInput'
import { ErrorText, numOrNull, Section, textOrNull } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { todayIso } from '../../lib/calc/dates'
import { ADVICE_CROPS, DEFAULT_YIELD, soilAdvice, type AdviceCrop, type Before } from '../../lib/calc/soilAdvice'
import { formatDateShort, formatNumber } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { supabase, type Tables } from '../../lib/supabase'

type SoilTest = Tables<'soil_tests'>
const NUM_FIELDS = ['ph_kcl', 'ph_water', 'p_mg_kg', 'k_mg_kg', 'ca_mg_kg', 'mg_mg_kg', 'na_mg_kg', 's_mg_kg', 'zn_mg_kg', 'cu_mg_kg', 'b_mg_kg', 'organic_c_pct', 'clay_pct', 'acid_sat_pct', 'resistance_ohm', 'depth_cm'] as const
const MAIN = ['ph_kcl', 'p_mg_kg', 'k_mg_kg', 'organic_c_pct', 'clay_pct'] as const
const MORE = ['ph_water', 'ca_mg_kg', 'mg_mg_kg', 'na_mg_kg', 's_mg_kg', 'zn_mg_kg', 'cu_mg_kg', 'b_mg_kg', 'acid_sat_pct', 'resistance_ohm', 'depth_cm'] as const

/** Soil test results for a field, and fertiliser / lime starting points from the newest one. */
export function SoilCard({ fieldId }: { fieldId: string }) {
  const { t, w, lang } = useI18n()
  const { can } = useFarm()
  const canEdit = can('field_records')
  const farmId = useFarmId()
  const qc = useQueryClient()
  const tests = useQuery({
    queryKey: ['soil_tests', farmId, fieldId],
    queryFn: async () => {
      const { data, error } = await supabase.from('soil_tests').select('*').eq('field_id', fieldId).is('deleted_at', null).order('date', { ascending: false })
      if (error) throw new Error(error.message)
      return data ?? []
    },
  })
  const crops = useQuery({
    queryKey: ['plantings', farmId, 'field', fieldId],
    queryFn: async () => {
      const { data, error } = await supabase.from('plantings').select('crop, planting_date').eq('field_id', fieldId).is('deleted_at', null).order('planting_date', { ascending: false }).limit(3)
      if (error) throw new Error(error.message)
      return data ?? []
    },
  })
  const [editing, setEditing] = useState<SoilTest | 'new' | null>(null)
  const latest = tests.data?.[0]
  const now = (crops.data?.[0]?.crop ?? '').toLowerCase()
  const prev = (crops.data?.[1]?.crop ?? '').toLowerCase()
  const isLuc = (c: string) => /lucern|lusern|medic|pasture|weiding/.test(c)
  const [crop, setCrop] = useState<AdviceCrop | ''>('')
  const [yieldT, setYieldT] = useState('')
  const [before, setBefore] = useState<Before | ''>('')
  const c: AdviceCrop = crop || (ADVICE_CROPS.includes(now as AdviceCrop) ? now as AdviceCrop : 'wheat')
  const b: Before = before || (isLuc(now) || isLuc(prev) ? 'lucerne' : prev === 'lupins' ? 'lupins' : 'other')
  const y = numOrNull(yieldT) ?? DEFAULT_YIELD[c]
  const advice = latest ? soilAdvice(latest, c, y, b) : null
  const fmt = (n: number | null, d = 0) => (n == null ? '–' : formatNumber(n, d, lang))

  return (
    <Section title={t('soil_title')}>
      {tests.data?.length === 0 && !editing && <p className="muted small">{t('soil_none')}</p>}
      {latest && advice && !editing && (
        <div className="stack">
          <div className="soil-values">
            {MAIN.map((k) => latest[k] != null && <span key={k} className="soil-val"><small>{t(`soil_${k}` as DictKey)}</small><strong>{fmt(Number(latest[k]), k.startsWith('ph') || k.endsWith('pct') ? 1 : 0)}</strong></span>)}
          </div>
          <p className="tiny muted">{t('soil_latest').replace('{date}', formatDateShort(latest.date, lang))}{latest.lab ? ` · ${latest.lab}` : ''}</p>
          <div className="advice-box stack">
            <strong>{t('soil_adviceTitle')}</strong>
            <div className="grid3">
              <label>{t('crop')}
                <select value={c} onChange={(e) => setCrop(e.target.value as AdviceCrop)}>{ADVICE_CROPS.map((x) => <option key={x} value={x}>{w(x)}</option>)}</select>
              </label>
              <label>{t('soil_yield')}<input inputMode="decimal" value={yieldT} placeholder={String(DEFAULT_YIELD[c]).replace('.', ',')} onChange={(e) => setYieldT(e.target.value)} /></label>
              <label>{t('soil_before')}
                <select value={b} onChange={(e) => setBefore(e.target.value as Before)}>
                  <option value="other">{t('soil_bOther')}</option><option value="lucerne">{t('soil_bLucerne')}</option><option value="lupins">{w('lupins')}</option>
                </select>
              </label>
            </div>
            <div className="soil-values result">
              <span className="soil-val"><small>N</small><strong>{fmt(advice.n)}</strong><small>kg/ha</small></span>
              <span className="soil-val"><small>P</small><strong>{fmt(advice.p)}</strong><small>kg/ha</small></span>
              <span className="soil-val"><small>K</small><strong>{fmt(advice.k)}</strong><small>kg/ha</small></span>
              <span className="soil-val"><small>{t('soil_lime')}</small><strong>{fmt(advice.limeT, 1)}</strong><small>t/ha</small></span>
            </div>
            <ul className="small plain-list">
              {advice.notes.map((n) => <li key={n}>{t(`soil_n_${n}` as DictKey).replace('{ph}', fmt(advice.phKcl, 1)).replace('{target}', fmt(advice.phTarget, 1))}</li>)}
              {advice.limeT != null && advice.limeT > 0 && <li>{t('soil_limeWhy').replace('{ph}', fmt(advice.phKcl, 1)).replace('{target}', fmt(advice.phTarget, 1))}</li>}
            </ul>
            <p className="advice">{t('soil_disclaimer')}</p>
          </div>
        </div>
      )}
      {editing ? <SoilForm key={editing === 'new' ? 'new' : editing.id} fieldId={fieldId} existing={editing === 'new' ? undefined : editing} onDone={() => { setEditing(null); void qc.invalidateQueries({ queryKey: ['soil_tests', farmId, fieldId] }) }} /> : (
        <div className="btn-row wrap">
          {canEdit && <button className="btn" onClick={() => setEditing('new')}>+ {t('soil_add')}</button>}
          {canEdit && latest && <button className="btn" onClick={() => setEditing(latest)}>{t('soil_edit')}</button>}
        </div>
      )}
      {(tests.data?.length ?? 0) > 1 && !editing && (
        <details><summary className="small">{t('soil_history')}</summary>
          <ul className="list">
            {tests.data!.map((x) => (
              <li key={x.id} className="row">
                <div className="grow small"><strong>{formatDateShort(x.date, lang)}</strong> · pH {fmt(x.ph_kcl ?? x.ph_water, 1)} · P {fmt(x.p_mg_kg)} · K {fmt(x.k_mg_kg)}</div>
                {canEdit && <button className="btn small ghost" onClick={() => setEditing(x)}>{t('soil_edit')}</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <ErrorText error={tests.error} />
    </Section>
  )
}

function SoilForm({ fieldId, existing, onDone }: { fieldId: string; existing?: SoilTest; onDone: () => void }) {
  const { t } = useI18n()
  const farmId = useFarmId()
  const [f, setF] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = { date: existing?.date ?? todayIso(), lab: existing?.lab ?? '', notes: existing?.notes ?? '' }
    for (const k of NUM_FIELDS) o[k] = existing?.[k] != null ? String(existing[k]).replace('.', ',') : ''
    return o
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  async function save(remove = false) {
    setBusy(true); setErr(null)
    const row: Record<string, unknown> = { farm_id: farmId, field_id: fieldId, date: f.date, lab: textOrNull(f.lab), notes: textOrNull(f.notes) }
    for (const k of NUM_FIELDS) row[k] = numOrNull(f[k])
    const q = remove ? supabase.from('soil_tests').update({ deleted_at: new Date().toISOString() }).eq('id', existing!.id)
      : existing ? supabase.from('soil_tests').update(row as never).eq('id', existing.id) : supabase.from('soil_tests').insert(row as never)
    const { error } = await q
    setBusy(false)
    if (error) setErr(error); else onDone()
  }
  const box = (k: string) => <label key={k}>{t(`soil_${k}` as DictKey)}<input inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <div className="grid2">
        <label>{t('date')}<DateInput value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
        <label>{t('soil_lab')}<input value={f.lab} onChange={(e) => setF({ ...f, lab: e.target.value })} placeholder="Bemlab, Elsenburg…" /></label>
      </div>
      <div className="grid2">{MAIN.map(box)}</div>
      <details><summary className="small">{t('soil_more')}</summary><div className="grid2">{MORE.map(box)}</div></details>
      <label>{t('notes')}<input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      <p className="tiny muted">{t('soil_formHelp')}</p>
      <div className="btn-row wrap">
        <button type="button" className="btn" onClick={onDone}>{t('cancel')}</button>
        <button className="btn primary" disabled={busy}>{busy ? t('saving') : t('save')}</button>
        {existing && <button type="button" className="btn danger" disabled={busy} onClick={() => confirm(t('removeRecordConfirm')) && void save(true)}>{t('removeRecord')}</button>}
      </div>
      <ErrorText error={err} />
    </form>
  )
}
