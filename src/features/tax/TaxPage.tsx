import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { DateInput } from '../../components/DateInput'
import { ErrorText, Loading, Section, numOrNull } from '../../components/ui'
import { VoiceTextarea } from '../../components/VoiceTextarea'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { todayIso } from '../../lib/calc/dates'
import { taxYear } from '../../lib/calc/exportData'
import { dayBefore, emp201Months, livestockLines, livestockTotal, SDL_THRESHOLD_YEAR, standardValue, TAX_LINKS, wearAndTear, withinTwentyPercent, type WearMethod } from '../../lib/calc/tax'
import type { TaxFileData } from './taxFiles'
import { useVehicles } from '../../lib/farmRecords'
import { formatDate, formatDateShort, formatZar } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { CLASSES } from '../../lib/livestock'
import { usePayLines, usePayRuns } from '../../lib/payroll'
import { useFarmSettings, useGroups } from '../../lib/queries'
import { supabase, type Tables } from '../../lib/supabase'

type Asset = Tables<'farm_assets'>
type CountRow = Tables<'tax_livestock'>

async function rows<T>(p: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data ?? []
}

function useTaxLivestock() {
  const farmId = useFarmId()
  return useQuery({ queryKey: ['tax_livestock', farmId], queryFn: () => rows(supabase.from('tax_livestock').select('*').eq('farm_id', farmId)) })
}
function useAssets() {
  const farmId = useFarmId()
  return useQuery({ queryKey: ['farm_assets', farmId], queryFn: () => rows(supabase.from('farm_assets').select('*').eq('farm_id', farmId).is('deleted_at', null).order('bought_on')) })
}

/** The last few tax years to choose from (newest first). */
function yearChoices(today: string) {
  const start = Number(taxYear(today).from.slice(0, 4))
  return [0, 1, 2].map((n) => taxYear(`${start - n}-06-01`))
}

export function TaxPage() {
  const { t, lang } = useI18n()
  const { isOwner, farm } = useFarm()
  const groups = useGroups()
  const today = todayIso()
  const years = yearChoices(today)
  const [yi, setYi] = useState(0)
  const year = years[yi]
  const start = Number(year.from.slice(0, 4))
  const counts = useTaxLivestock()
  const assets = useAssets()
  const runs = usePayRuns()
  const lines = usePayLines()
  const settings = useFarmSettings()

  if (!isOwner) return <Navigate to="/" replace />
  if (counts.isLoading || assets.isLoading || runs.isLoading || lines.isLoading || settings.isLoading || groups.isLoading) return <Loading />

  const opening = (counts.data ?? []).filter((r) => r.as_at === dayBefore(year.from))
  const closing = (counts.data ?? []).filter((r) => r.as_at === year.to)
  const lsChange = closing.length ? livestockTotal(closing) - livestockTotal(opening) : null
  const wear = (assets.data ?? []).reduce((s, a) => s + wearAndTear(a, start).allowance, 0)
  const emp = emp201Months(runs.data ?? [], lines.data ?? [], year.from, year.to, !!settings.data?.pays_sdl)
  const empTotal = emp.reduce((s, m) => s + m.total, 0)
  const fileData: TaxFileData = {
    farmName: farm?.name ?? '', year, openDate: dayBefore(year.from),
    livestock: livestockLines(counts.data ?? [], groups.data ?? [], dayBefore(year.from), year.to, yi === 0, CLASSES),
    assets: (assets.data ?? []).map((a) => ({ name: a.name, kind: a.kind, bought_on: a.bought_on, cost: Number(a.cost), method: a.method, years: a.years, r: wearAndTear(a, start) })),
    emp, paysSdl: !!settings.data?.pays_sdl,
  }

  return (
    <div className="page stack">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>🧮 {t('tax_title')}</h1>
      <p className="muted">{t('tax_intro')}</p>
      <div className="chips" role="group" aria-label={t('tax_year')}>
        {years.map((y, i) => (
          <button key={y.label} className={`chip ${i === yi ? 'on' : ''}`} aria-pressed={i === yi} onClick={() => setYi(i)}>{t('tax_year')} {y.label}</button>
        ))}
      </div>
      <p className="small muted">{formatDate(year.from, lang)} – {formatDate(year.to, lang)}</p>

      <Section title={t('tax_summary')}>
        <dl className="tax-sum">
          <dt>{t('tax_sumLivestock')}</dt><dd>{lsChange == null ? t('tax_lsNotSaved') : formatZar(lsChange, lang)}</dd>
          <dt>{t('tax_sumWear')}</dt><dd>{formatZar(wear, lang)}</dd>
          <dt>{t('tax_sumPaye')}</dt><dd>{formatZar(empTotal, lang)}</dd>
        </dl>
        <p className="small muted">{t('tax_sumHint')} <Link to="/export">{t('tax_toExport')} ›</Link></p>
      </Section>

      <DownloadSection data={fileData} />
      <LivestockSection key={`ls-${year.label}`} year={year} isCurrent={yi === 0} saved={counts.data ?? []} />
      <EquipmentSection start={start} assets={assets.data ?? []} />
      <EmpSection year={year} months={emp} paysSdl={!!settings.data?.pays_sdl} />
      <LinksSection />
    </div>
  )
}

// ---------- Livestock ----------

type LsRow = { species: string; cls: string; open: string; close: string; value: string }

function LivestockSection({ year, isCurrent, saved }: { year: { from: string; to: string }; isCurrent: boolean; saved: CountRow[] }) {
  const { t, w, lang } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const groups = useGroups()
  const openDate = dayBefore(year.from)
  const openSaved = saved.filter((r) => r.as_at === openDate)
  const closeSaved = saved.filter((r) => r.as_at === year.to)
  const fromGroups = !closeSaved.length && isCurrent

  const initial = useMemo<LsRow[]>(() =>
    livestockLines(saved, groups.data ?? [], openDate, year.to, isCurrent, CLASSES).map((l) => ({
      species: l.species, cls: l.cls, open: l.open == null ? '' : String(l.open), close: l.close == null ? '' : String(l.close), value: String(l.value),
    })), [groups.data, saved, openDate, year.to, isCurrent])
  const [rowsState, setRows] = useState<LsRow[]>(initial)
  useEffect(() => setRows(initial), [initial])
  const [done, setDone] = useState(false)

  const save = useMutation({
    mutationFn: async () => {
      const up: Omit<CountRow, 'created_at' | 'updated_at'>[] = []
      for (const r of rowsState) {
        const value = numOrNull(r.value) ?? 0
        const o = numOrNull(r.open), c = numOrNull(r.close)
        if (o != null) up.push({ farm_id: farmId, as_at: openDate, species: r.species, class: r.cls, quantity: Math.round(o), value_each: value })
        if (c != null) up.push({ farm_id: farmId, as_at: year.to, species: r.species, class: r.cls, quantity: Math.round(c), value_each: value })
      }
      if (!up.length) return
      const { error } = await supabase.from('tax_livestock').upsert(up, { onConflict: 'farm_id,as_at,species,class' })
      if (error) throw error
    },
    onSuccess: () => { setDone(true); qc.invalidateQueries({ queryKey: ['tax_livestock'] }) },
  })

  if (groups.isLoading) return <Loading />
  const total = (k: 'open' | 'close') => rowsState.reduce((s, r) => s + (numOrNull(r[k]) ?? 0) * (numOrNull(r.value) ?? 0), 0)
  const set = (i: number, patch: Partial<LsRow>) => { setDone(false); setRows(rowsState.map((r, j) => (j === i ? { ...r, ...patch } : r))) }
  const offBand = rowsState.find((r) => !withinTwentyPercent(r.species, r.cls, numOrNull(r.value) ?? 0))

  return (
    <Section title={`🐑 ${t('tax_lsTitle')}`}>
      <p className="small muted">{t('tax_lsHelp')}</p>
      {fromGroups && <p className="small notice">{t('tax_lsFromNow', { date: formatDate(year.to, lang) })}</p>}
      <div className="table-wrap">
        <table className="table tax-table">
          <thead><tr><th>{t('tax_lsClass')}</th><th className="num">{t('tax_lsOpening')}<span className="block tiny">{formatDateShort(openDate, lang)}</span></th><th className="num">{t('tax_lsClosing')}<span className="block tiny">{formatDateShort(year.to, lang)}</span></th><th className="num">{t('tax_lsValue')}</th></tr></thead>
          <tbody>
            {rowsState.map((r, i) => (
              <tr key={`${r.species}-${r.cls}`}>
                <td>{w(r.cls)}<span className="block tiny muted">{w(r.species)}</span></td>
                <td className="num"><input aria-label={`${w(r.cls)} ${t('tax_lsOpening')}`} inputMode="numeric" value={r.open} onChange={(e) => set(i, { open: e.target.value })} /></td>
                <td className="num"><input aria-label={`${w(r.cls)} ${t('tax_lsClosing')}`} inputMode="numeric" value={r.close} onChange={(e) => set(i, { close: e.target.value })} /></td>
                <td className="num"><input aria-label={`${w(r.cls)} ${t('tax_lsValue')}`} inputMode="decimal" value={r.value} onChange={(e) => set(i, { value: e.target.value })} className={withinTwentyPercent(r.species, r.cls, numOrNull(r.value) ?? 0) ? '' : 'warn-input'} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th>{t('tax_lsTotal')}</th><th className="num">{formatZar(total('open'), lang)}</th><th className="num">{formatZar(total('close'), lang)}</th><th /></tr>
            <tr><th colSpan={2}>{t('tax_lsChange')}</th><th className="num">{formatZar(total('close') - total('open'), lang)}</th><th /></tr>
          </tfoot>
        </table>
      </div>
      {offBand && <p className="small warn-text">⚠ {w(offBand.cls)}: {t('tax_lsOwnValue', { v: formatZar(standardValue(offBand.species, offBand.cls), lang) })}</p>}
      {!openSaved.length && <p className="tiny muted">{t('tax_lsStartFrom')}</p>}
      <button className="btn primary" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? t('saving') : t('tax_lsSave')}</button>
      {done && <p className="small ok-text">✓ {t('tax_lsSaved')}</p>}
      <ErrorText error={save.error} />
      <p className="tiny muted">{t('tax_lsStdNote')}</p>
    </Section>
  )
}

// ---------- Equipment ----------

const KINDS = ['tractor', 'implement', 'vehicle', 'building', 'other'] as const
const METHODS: WearMethod[] = ['12b', 'straight', 'small']

function EquipmentSection({ start, assets }: { start: number; assets: Asset[] }) {
  const { t, lang } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const vehicles = useVehicles()
  const [editing, setEditing] = useState<Asset | 'new' | null>(null)
  const missing = (vehicles.data?.vehicles ?? []).filter((v) => !assets.some((a) => a.vehicle_id === v.id))
  const addVehicles = useMutation({
    mutationFn: async () => {
      // Placeholders: price and date still to be filled in (cost 0 shows "add the price").
      const { error } = await supabase.from('farm_assets').insert(missing.map((v) => ({
        farm_id: farmId, name: v.name, vehicle_id: v.id, kind: v.kind === 'tractor' || v.kind === 'harvester' ? 'tractor' : v.kind === 'other' ? 'other' : 'vehicle', bought_on: todayIso(), cost: 0, method: v.kind === 'tractor' || v.kind === 'harvester' ? '12b' : 'straight', years: v.kind === 'tractor' || v.kind === 'harvester' ? null : 5,
      })))
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farm_assets'] }),
  })
  const total = assets.reduce((s, a) => s + wearAndTear(a, start).allowance, 0)

  return (
    <Section title={`🚜 ${t('tax_eqTitle')}`}>
      <p className="small muted">{t('tax_eqHelp')}</p>
      {assets.length === 0 ? <p className="muted small">{t('tax_eqNone')}</p> : (
        <ul className="list">
          {assets.map((a) => {
            const r = wearAndTear(a, start)
            const needs = !Number(a.cost)
            return (
              <li key={a.id}>
                <button className="row plain-btn link-row" onClick={() => setEditing(a)}>
                  <div className="grow">
                    <strong>{a.name}</strong>
                    <div className="small muted">
                      {needs ? `⚠ ${t('tax_eqNeedsPrice')}` : `${formatZar(Number(a.cost), lang)} · ${formatDateShort(a.bought_on, lang)} · ${t(`tax_m_${a.method}` as DictKey).split(':')[0]}`}
                    </div>
                    {r.sold && r.soldFor != null && <div className="small muted">{t('tax_eqSoldNote', { price: formatZar(r.soldFor, lang), diff: formatZar(r.recoupment, lang) })}</div>}
                  </div>
                  {!needs && <div className="num-col"><strong>{formatZar(r.allowance, lang)}</strong><span className="tiny muted block">{t('tax_eqLeft')} {formatZar(r.closing, lang)}</span></div>}
                  <span className="chev">›</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {assets.length > 0 && <p className="row"><span className="grow">{t('tax_eqTotal')}</span><strong>{formatZar(total, lang)}</strong></p>}
      <div className="btn-row">
        <button className="btn primary" onClick={() => setEditing('new')}>{t('tax_eqAdd')}</button>
        {missing.length > 0 && <button className="btn" disabled={addVehicles.isPending} onClick={() => addVehicles.mutate()}>{addVehicles.isPending ? t('saving') : `${t('tax_eqFromVehicles')} (${missing.length})`}</button>}
      </div>
      <ErrorText error={addVehicles.error} />
      <p className="tiny muted">{t('tax_eqMethodHelp')}</p>
      {editing && <AssetForm asset={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
    </Section>
  )
}

function AssetForm({ asset, onDone }: { asset: Asset | null; onDone: () => void }) {
  const { t } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const [f, setF] = useState(() => ({
    name: asset?.name ?? '', kind: asset?.kind ?? 'implement', bought_on: asset && Number(asset.cost) ? asset.bought_on : asset?.bought_on ?? todayIso(),
    cost: asset && Number(asset.cost) ? String(asset.cost) : '', method: (asset?.method ?? '12b') as WearMethod, years: asset?.years ? String(asset.years) : '5',
    sold_on: asset?.sold_on ?? '', sold_for: asset?.sold_for != null ? String(asset.sold_for) : '', notes: asset?.notes ?? '',
  }))
  const save = useMutation({
    mutationFn: async () => {
      const row = {
        name: f.name.trim(), kind: f.kind, bought_on: f.bought_on, cost: numOrNull(f.cost) ?? 0, method: f.method,
        years: f.method === 'straight' ? Math.max(1, Math.round(numOrNull(f.years) ?? 5)) : null,
        sold_on: f.sold_on || null, sold_for: f.sold_on ? numOrNull(f.sold_for) : null, notes: f.notes.trim() || null,
      }
      const { error } = asset ? await supabase.from('farm_assets').update(row).eq('id', asset.id) : await supabase.from('farm_assets').insert({ ...row, farm_id: farmId })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['farm_assets'] }); onDone() },
  })
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('farm_assets').update({ deleted_at: new Date().toISOString() }).eq('id', asset!.id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['farm_assets'] }); onDone() },
  })

  return (
    <form className="subcard stack-tight" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <label>{t('tax_eqName')}<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>{t('tax_eqKind')}
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value, method: e.target.value === 'building' || e.target.value === 'vehicle' ? 'straight' : f.method })}>
          {KINDS.map((k) => <option key={k} value={k}>{t(`tax_kind_${k}` as DictKey)}</option>)}
        </select>
      </label>
      <div className="grid2">
        <label>{t('tax_eqBought')}<DateInput required value={f.bought_on} onChange={(e) => setF({ ...f, bought_on: e.target.value })} /></label>
        <label>{t('tax_eqCost')}<input required inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></label>
      </div>
      <label>{t('tax_eqMethod')}
        <select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as WearMethod })}>
          {METHODS.map((m) => <option key={m} value={m}>{t(`tax_m_${m}` as DictKey)}</option>)}
        </select>
      </label>
      {f.method === 'straight' && <label>{t('tax_eqYears')}<input inputMode="numeric" value={f.years} onChange={(e) => setF({ ...f, years: e.target.value })} /></label>}
      <div className="grid2">
        <label>{t('tax_eqSold')}<DateInput value={f.sold_on} onChange={(e) => setF({ ...f, sold_on: e.target.value })} /></label>
        {f.sold_on && <label>{t('tax_eqSoldFor')}<input inputMode="decimal" value={f.sold_for} onChange={(e) => setF({ ...f, sold_for: e.target.value })} /></label>}
      </div>
      <label>{t('tax_eqNotes')}<VoiceTextarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      <div className="btn-row">
        <button className="btn primary" disabled={save.isPending}>{save.isPending ? t('saving') : t('save')}</button>
        <button type="button" className="btn" onClick={onDone}>{t('cancel')}</button>
        {asset && <button type="button" className="btn danger" disabled={remove.isPending} onClick={() => remove.mutate()}>{t('tax_eqDelete')}</button>}
      </div>
      <ErrorText error={save.error ?? remove.error} />
    </form>
  )
}

// ---------- EMP201 ----------

function EmpSection({ year, months, paysSdl }: { year: { from: string; to: string }; months: ReturnType<typeof emp201Months>; paysSdl: boolean }) {
  const { t, lang } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const setSdl = useMutation({
    mutationFn: async (v: boolean) => {
      const { error } = await supabase.from('farm_settings').upsert({ farm_id: farmId, pays_sdl: v })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farm_settings'] }),
  })
  const sum = (k: 'paye' | 'uif' | 'sdl' | 'total' | 'gross') => months.reduce((s, m) => s + m[k], 0)
  // Wages on course for the year: average per month so far × 12.
  const yearly = months.length ? (sum('gross') / months.length) * 12 : 0
  const monthName = (m: string) => new Intl.DateTimeFormat(lang === 'af' ? 'af-ZA' : 'en-ZA', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`))

  return (
    <Section title={`💵 ${t('tax_empTitle')}`}>
      <p className="small muted">{t('tax_empHelp')}</p>
      {months.length === 0 ? <p className="muted small">{t('tax_empNone')}</p> : (
        <div className="table-wrap">
          <table className="table tax-table">
            <thead><tr><th>{t('tax_empMonth')}</th><th className="num">{t('tax_empPaye')}</th><th className="num">{t('tax_empUif')}</th>{paysSdl && <th className="num">{t('tax_empSdl')}</th>}<th className="num">{t('tax_empTotal')}</th></tr></thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <td>{monthName(m.month)}<span className="block tiny muted">{t('tax_empDue')} {formatDateShort(m.due, lang)}</span></td>
                  <td className="num">{formatZar(m.paye, lang)}</td>
                  <td className="num">{formatZar(m.uif, lang)}</td>
                  {paysSdl && <td className="num">{formatZar(m.sdl, lang)}</td>}
                  <td className="num"><strong>{formatZar(m.total, lang)}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th>{t('tax_empYear')}</th><th className="num">{formatZar(sum('paye'), lang)}</th><th className="num">{formatZar(sum('uif'), lang)}</th>{paysSdl && <th className="num">{formatZar(sum('sdl'), lang)}</th>}<th className="num">{formatZar(sum('total'), lang)}</th></tr>
            </tfoot>
          </table>
        </div>
      )}
      <label className="check"><input type="checkbox" checked={paysSdl} disabled={setSdl.isPending} onChange={(e) => setSdl.mutate(e.target.checked)} />{t('tax_empSdlCheck')}</label>
      {!paysSdl && yearly > SDL_THRESHOLD_YEAR && <p className="small warn-text">⚠ {t('tax_empSdlHint', { v: formatZar(yearly, lang) })}</p>}
      <ErrorText error={setSdl.error} />
      <p className="tiny muted">{t('tax_empPayeNote')} ({formatDate(year.from, lang)} – {formatDate(year.to, lang)})</p>
    </Section>
  )
}

// ---------- Download and links ----------

async function share(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return } catch { /* cancelled: fall back to download */ }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function DownloadSection({ data }: { data: TaxFileData }) {
  const { t, w, lang } = useI18n()
  const [busy, setBusy] = useState<'xlsx' | 'pdf' | null>(null)
  const [error, setError] = useState<unknown>(null)
  async function run(kind: 'xlsx' | 'pdf') {
    setBusy(kind); setError(null)
    try {
      const files = await import('./taxFiles')
      const base = `${data.farmName || 'farm'} tax ${data.year.label.replace('/', '-')}`.replace(/[^\w\- ]+/g, '').trim()
      if (kind === 'xlsx') await share(await files.taxExcelBlob(data, t, w), `${base}.xlsx`)
      else await share(await files.taxPdfBlob(data, t, w, lang), `${base}.pdf`)
    } catch (e) { setError(e) } finally { setBusy(null) }
  }
  return (
    <Section title={`📤 ${t('tax_dlTitle')}`}>
      <p className="small muted">{t('tax_dlHelp')}</p>
      <div className="btn-row">
        <button className="btn primary" disabled={!!busy} onClick={() => run('xlsx')}>{busy === 'xlsx' ? t('tax_dlMaking') : `📗 ${t('tax_dlExcel')}`}</button>
        <button className="btn" disabled={!!busy} onClick={() => run('pdf')}>{busy === 'pdf' ? t('tax_dlMaking') : `📄 ${t('tax_dlPdf')}`}</button>
      </div>
      <ErrorText error={error} />
    </Section>
  )
}

function LinksSection() {
  const { t } = useI18n()
  return (
    <Section title={`🔗 ${t('tax_linksTitle')}`}>
      <p className="small muted">{t('tax_linksHelp')}</p>
      <ul className="list">
        {TAX_LINKS.map((l) => (
          <li key={l.id}>
            <a className="row link-row" href={l.url} target="_blank" rel="noopener noreferrer">
              <span className="grow">{t(`tax_link_${l.id}` as DictKey)}<span className="block tiny muted">{l.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]}</span></span>
              <span className="chev">↗</span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}
