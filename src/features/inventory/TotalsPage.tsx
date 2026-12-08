import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading } from '../../components/ui'
import { useFarm } from '../../farm/FarmProvider'
import { productTotals } from '../../lib/calc/storeTotals'
import { defaultSeasonId } from '../../lib/fieldRecords'
import { formatDateShort, formatNumber, formatZar } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { useAllCropRecords } from '../../lib/inventory'
import { useFields, useSeasons } from '../../lib/queries'

/** How much of each spray and fertiliser went on in a season, and on which fields. Route: /inventory/totals */
export function TotalsPage() {
  const { t, lang } = useI18n()
  const { isOwner } = useFarm()
  const recs = useAllCropRecords()
  const seasons = useSeasons()
  const fields = useFields()
  const [season, setSeason] = useState('')
  const [kind, setKind] = useState<'spray' | 'fertiliser'>('spray')
  if (recs.isLoading || seasons.isLoading) return <Loading />
  const sid = season || defaultSeasonId(seasons.data) || ''
  const fieldName = new Map((fields.data ?? []).map((f) => [f.id, f.name]))
  const fieldHa = new Map((fields.data ?? []).map((f) => [f.id, Number(f.hectares) || 0]))
  const ops = (recs.data?.operations ?? []).filter((o) => o.type === kind && o.season_id === sid)
  const totals = productTotals(ops.map((o) => ({ ...o, total_amount: o.total_amount == null ? null : Number(o.total_amount), cost: o.cost == null ? null : Number(o.cost), rate: o.rate == null ? null : Number(o.rate) })))
  const ha = new Set(ops.map((o) => o.field_id))
  return (
    <div className="page stack">
      <Link to="/inventory" className="back">‹ {t('inventoryTitle')}</Link>
      <h1>{t('tot_title')}</h1>
      <div className="segmented">
        <button className={kind === 'spray' ? 'on' : ''} onClick={() => setKind('spray')}>🧪 {t('tot_spray')}</button>
        <button className={kind === 'fertiliser' ? 'on' : ''} onClick={() => setKind('fertiliser')}>🌱 {t('tot_fert')}</button>
      </div>
      <label>{t('season')}
        <select value={sid} onChange={(e) => setSeason(e.target.value)}>
          {[...(seasons.data ?? [])].sort((a, b) => b.year - a.year).map((s) => <option key={s.id} value={s.id}>{s.label || s.year}</option>)}
        </select>
      </label>
      <p className="muted small">{t('tot_summary').replace('{n}', String(ops.length)).replace('{f}', String(ha.size)).replace('{ha}', formatNumber([...ha].reduce((s, id) => s + (fieldHa.get(id) ?? 0), 0), 1, lang))}</p>
      {totals.length === 0 ? <p className="muted">{t('tot_none')}</p> : totals.map((p) => (
        <details key={p.product + p.unit} className="card total-card">
          <summary>
            <span className="grow"><strong>{p.product}</strong><span className="small muted"> · {t('tot_times').replace('{n}', String(p.times)).replace('{f}', String(p.fields.length))}</span></span>
            <strong>{formatNumber(p.total, 1, lang)} {p.unit}</strong>
            {isOwner && p.cost > 0 && <span className="small muted"> · {formatZar(p.cost, lang)}</span>}
          </summary>
          <ul className="list">
            {p.fields.map((f) => (
              <li key={f.fieldId} className="row">
                <div className="grow">{fieldName.get(f.fieldId) ?? '–'}<div className="small muted">{t('tot_last').replace('{date}', formatDateShort(f.lastDate, lang))}{f.times > 1 ? ` · ${f.times}×` : ''}</div></div>
                <span>{formatNumber(f.total, 1, lang)} {p.unit}</span>
                {fieldHa.get(f.fieldId) ? <span className="small muted"> ({formatNumber(f.total / fieldHa.get(f.fieldId)!, 1, lang)} {p.unit}/ha)</span> : null}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  )
}
