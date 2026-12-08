import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MultiPolygon, Polygon } from 'geojson'
import { Section } from '../../components/ui'
import { addDays, todayIso } from '../../lib/calc/dates'
import { daysUntil } from '../../lib/calc/livestock'
import { ndviColour, nitrogenPlan, vigourWord, ZONE_COLOURS, zoneLimits, zoneOf } from '../../lib/calc/cropHealth'
import { formatDate, formatNumber } from '../../lib/format'
import { useI18n, type DictKey, type Lang } from '../../lib/i18n'
import { useFarmId } from '../../farm/FarmProvider'
import { greennessHistory, saveGreenness, useAreaGreenness, withoutOddReadings, type SavedGreen } from '../../lib/greenness'
import { latestFieldPicture, listPictures, tileOfBoundary, type FieldPicture } from '../../lib/sentinel'

/**
 * Crop health of one field from free Sentinel-2 satellite pictures, read on the phone (only the field's few kilobytes
 * are downloaded). Shows greenness, three zones within the field and a starting point for nitrogen per zone.
 */
export function CropHealthCard({ boundary, areaId, areaKind = 'field' }: { boundary: Polygon | MultiPolygon | null; areaId?: string; areaKind?: 'field' | 'camp' }) {
  const { t, lang } = useI18n()
  const [pic, setPic] = useState<FieldPicture | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'none' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  const [view, setView] = useState<'vigour' | 'zones'>('vigour')
  const [dates, setDates] = useState<{ id: string; date: string }[]>([])
  const [base, setBase] = useState('')
  const [change, setChange] = useState(0.2)
  const today = todayIso()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const history = useAreaGreenness(areaId)
  const [fill, setFill] = useState<{ done: number; total: number } | null>(null)
  const [fillMsg, setFillMsg] = useState('')

  // Season history: the field's greenness on every clear picture of the last 8 months, saved as small numbers.
  async function fillHistory() {
    if (!boundary || !areaId) return
    setFill({ done: 0, total: 0 }); setFillMsg('')
    try {
      const have = new Set((history.data ?? []).map((r) => `${areaId}|${r.date}`))
      const rows = await greennessHistory([{ id: areaId, kind: areaKind, boundary }], addDays(today, -240), { have, onProgress: (done, total) => setFill({ done, total }) })
      await saveGreenness(farmId, rows)
      await qc.invalidateQueries({ queryKey: ['crop_health'] })
      setFillMsg(t('chh_added', { n: rows.length }))
    } catch (e) {
      setFillMsg(t('ch_failed', { msg: String((e as Error).message ?? e) }))
    } finally {
      setFill(null)
    }
  }

  // The newest clear picture, or the clearest one on or just before a chosen date.
  async function load(until?: string) {
    if (!boundary) return
    setState('loading')
    try {
      const from = addDays(until ?? today, -45)
      const p = await latestFieldPicture(boundary, { from, until, tries: 8, maxCloud: 0.1 })
      setPic(p)
      setState(p ? 'idle' : 'none')
      if (!dates.length) {
        const tile = tileOfBoundary(boundary)
        if (tile) setDates(await listPictures(tile, addDays(today, -200)))
      }
    } catch (e) {
      setMsg(String((e as Error).message ?? e)); setState('error')
    }
  }

  const stats = useMemo(() => {
    if (!pic) return null
    const v = [...pic.ndvi].filter(Number.isFinite)
    const r = [...pic.ndre].filter(Number.isFinite)
    const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
    // Zones from the nitrogen sign (NDRE) when there is crop, else from greenness.
    const useNdre = r.length > v.length * 0.8
    const lim = zoneLimits(useNdre ? r : v)
    const zoneHa: [number, number, number] = [0, 0, 0]
    const pxHa = (pic.res * pic.res) / 10000
    const zones = new Int8Array(pic.cols * pic.rows).fill(-1)
    const src = useNdre ? pic.ndre : pic.ndvi
    for (let i = 0; i < src.length; i++) if (Number.isFinite(src[i])) { const z = zoneOf(src[i], lim); zones[i] = z; zoneHa[z] += pxHa }
    return { ndvi: mean(v), ndre: mean(r), zones, zoneHa }
  }, [pic])

  // Every picture someone looks at is added to the field's history.
  useEffect(() => {
    if (!pic || !stats || !areaId || !Number.isFinite(stats.ndvi) || pic.cloudFraction > 0.2) return
    void saveGreenness(farmId, [{ area_id: areaId, area_kind: areaKind, date: pic.date, ndvi: Math.round(stats.ndvi * 1000) / 1000, cloud: Math.round(pic.cloudFraction * 100) / 100, scene_id: pic.sceneId }])
      .then(() => qc.invalidateQueries({ queryKey: ['crop_health'] })).catch(() => {})
  }, [pic, stats, areaId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!boundary) return <Section title={t('ch_title')}><p className="muted">{t('ch_noOutline')}</p></Section>

  const growing = !!stats && stats.ndvi >= 0.3
  const plan = stats && Number(base) > 0 ? nitrogenPlan(stats.zoneHa.map((h) => Math.round(h * 10) / 10) as [number, number, number], Number(base), change) : null

  return (
    <Section title={t('ch_title')}>
      <p className="small muted">{t('ch_intro')}</p>
      {!pic && state !== 'loading' && <button className="btn primary" onClick={() => void load()}>{t('ch_check')}</button>}
      {state === 'loading' && <p className="muted">{t('ch_loading')}</p>}
      {state === 'none' && <p className="warn-text">{t('ch_none')}</p>}
      {state === 'error' && <p className="error">{t('ch_failed', { msg })}</p>}

      {pic && stats && (
        <>
          <p><strong>{t('ch_picture', { date: formatDate(pic.date, lang), ago: agoWords(t, lang, daysUntil(today, pic.date)) })}</strong></p>
          <p>{t('ch_vigour')}: <strong>{t(`ch_v_${vigourWord(stats.ndvi)}` as DictKey)}</strong> <span className="muted small">(NDVI {formatNumber(stats.ndvi, 2, lang)} · {t('ch_ndre')} {formatNumber(stats.ndre, 2, lang)})</span></p>
          {pic.cloudFraction > 0.005 && <p className="small muted">{t('ch_cloud', { n: Math.round(pic.cloudFraction * 100) })}</p>}
          <div className="segmented" role="group">
            <button type="button" className={view === 'vigour' ? 'on' : ''} onClick={() => setView('vigour')}>{t('ch_viewVigour')}</button>
            <button type="button" className={view === 'zones' ? 'on' : ''} onClick={() => setView('zones')}>{t('ch_viewZones')}</button>
          </div>
          <FieldCanvas pic={pic} zones={view === 'zones' ? stats.zones : null} />
          {view === 'vigour'
            ? <p className="small muted">{t('ch_legendVigour')}</p>
            : (
              <>
                <ul className="ch-legend">
                  {([0, 1, 2] as const).map((z) => (
                    <li key={z}><span className="ch-swatch" style={{ background: `rgb(${ZONE_COLOURS[z].join(',')})` }} />{t(`ch_zone${z}` as DictKey)} · {formatNumber(stats.zoneHa[z], 1, lang)} ha</li>
                  ))}
                </ul>
                <p className="small muted">{t('ch_zonesNote')}</p>
              </>
            )}
          {!growing && <p className="pill-info">{t('ch_noCrop')}</p>}

          {growing && (
            <div className="stack ch-n">
              <h3>{t('ch_nTitle')}</h3>
              <div className="grid2">
                <label>{t('ch_nBase')}<input inputMode="decimal" value={base} placeholder="150" onChange={(e) => setBase(e.target.value)} /></label>
                <label>{t('ch_nChange')}
                  <select value={change} onChange={(e) => setChange(Number(e.target.value))}>
                    {[0.1, 0.2, 0.3].map((c) => <option key={c} value={c}>{c * 100}%</option>)}
                  </select>
                </label>
              </div>
              {plan && (
                <>
                  <table className="ch-table">
                    <thead><tr><th>{t('ch_nZone')}</th><th>{t('ch_nHa')}</th><th>{t('ch_nRate')}</th><th>{t('ch_nKg')}</th></tr></thead>
                    <tbody>{plan.map((z) => (
                      <tr key={z.zone}><td><span className="ch-swatch" style={{ background: `rgb(${ZONE_COLOURS[z.zone].join(',')})` }} />{t(`ch_zone${z.zone}` as DictKey)}</td>
                        <td>{formatNumber(z.hectares, 1, lang)}</td><td>{z.rate}</td><td>{formatNumber(z.kg, 0, lang)}</td></tr>
                    ))}</tbody>
                  </table>
                  <p className="small">{t('ch_nTotal', { kg: formatNumber(plan.reduce((a, z) => a + z.kg, 0), 0, lang), flat: formatNumber(Math.round(Number(base) * plan.reduce((a, z) => a + z.hectares, 0)), 0, lang) })}</p>
                </>
              )}
              <p className="small warn-text">{t('ch_nWarn')}</p>
            </div>
          )}
        </>
      )}

      {areaId && (
        <div className="stack chh">
          <h3>{t('chh_title')}</h3>
          {(history.data?.length ?? 0) >= 2
            ? <GreennessChart rows={history.data!} lang={lang} t={t} />
            : <p className="small muted">{t('chh_empty')}</p>}
          {fill
            ? <p className="muted small">{fill.total ? t('chh_busy', { done: fill.done, total: fill.total }) : t('chh_looking')}</p>
            : <button type="button" className="btn small" onClick={() => void fillHistory()}>🛰 {t('chh_fill')}</button>}
          {fillMsg && <p className="small">{fillMsg}</p>}
        </div>
      )}

      {dates.length > 0 && (
        <label>{t('ch_older')}
          <select value={pic?.date ?? ''} onChange={(e) => void load(e.target.value || undefined)}>
            <option value="">{t('ch_newest')}</option>
            {dates.map((d) => <option key={d.id} value={d.date}>{formatDate(d.date, lang)}</option>)}
          </select>
        </label>
      )}
    </Section>
  )
}

function agoWords(t: (k: DictKey, v?: Record<string, string | number>) => string, lang: string, days: number) {
  const n = -days
  return n <= 0 ? t('isToday') : n === 1 ? (lang === 'af' ? 'gister' : 'yesterday') : t('daysAgo', { n })
}

/** The field's picture, drawn pixel by pixel (white = outside the field or under cloud). */
function FieldCanvas({ pic, zones }: { pic: FieldPicture; zones: Int8Array | null }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    c.width = pic.cols; c.height = pic.rows
    const ctx = c.getContext('2d')!
    const img = ctx.createImageData(pic.cols, pic.rows)
    for (let i = 0; i < pic.ndvi.length; i++) {
      const inside = pic.inside[i] === 1
      const rgb = !inside ? null : zones ? (zones[i] >= 0 ? ZONE_COLOURS[zones[i]] : [230, 230, 230]) : Number.isFinite(pic.ndvi[i]) ? ndviColour(pic.ndvi[i]) : [230, 230, 230]
      img.data.set(rgb ? [...rgb, 255] : [0, 0, 0, 0], i * 4)
    }
    ctx.putImageData(img, 0, 0)
  }, [pic, zones])
  return <canvas ref={ref} className="ch-canvas" style={{ aspectRatio: `${pic.cols} / ${pic.rows}` }} />
}

/** The field's greenness through the season: one line, a dot per clear picture; tap or hover a dot for its date and value. */
function GreennessChart({ rows: all, lang, t }: { rows: SavedGreen[]; lang: Lang; t: (k: DictKey, v?: Record<string, string | number>) => string }) {
  const [hover, setHover] = useState<number | null>(null)
  const { kept: rows, odd } = withoutOddReadings(all)
  const W = 320, H = 150, L = 30, R = 10, T = 10, B = 24
  const days = rows.map((r) => Date.parse(`${r.date}T00:00:00Z`) / 86400000)
  const d0 = days[0], d1 = Math.max(days[days.length - 1], d0 + 30)
  const x = (d: number) => L + ((d - d0) / (d1 - d0)) * (W - L - R)
  const y = (v: number) => T + (1 - Math.max(0, Math.min(1, v))) * (H - T - B)
  const path = rows.map((r, i) => `${i ? 'L' : 'M'}${x(days[i]).toFixed(1)},${y(r.ndvi).toFixed(1)}`).join('')
  // a few month labels along the bottom
  const ticks: { d: number; label: string }[] = []
  const start = new Date(d0 * 86400000)
  for (let m = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)); m.getTime() / 86400000 <= d1; m.setUTCMonth(m.getUTCMonth() + 1)) {
    ticks.push({ d: m.getTime() / 86400000, label: m.toLocaleDateString(lang === 'af' ? 'af-ZA' : 'en-ZA', { month: 'short', timeZone: 'UTC' }) })
  }
  const step = Math.ceil(ticks.length / 6)
  const pick = (clientX: number, el: SVGSVGElement) => {
    const box = el.getBoundingClientRect()
    const px = ((clientX - box.left) / box.width) * W
    let best = 0
    rows.forEach((_, i) => { if (Math.abs(x(days[i]) - px) < Math.abs(x(days[best]) - px)) best = i })
    setHover(best)
  }
  const h = hover != null ? rows[hover] : rows[rows.length - 1]
  return (
    <div className="chh-chart">
      <p className="small"><strong>{formatDate(h.date, lang)}</strong>: {t(`ch_v_${vigourWord(h.ndvi)}` as DictKey)} <span className="muted">(NDVI {formatNumber(h.ndvi, 2, lang)})</span></p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('chh_title')}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)} onPointerLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="chh-grid" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="chh-axis">{v === 0.5 ? formatNumber(0.5, 1, lang) : v}</text>
          </g>
        ))}
        {ticks.filter((_, i) => i % step === 0).map((tk) => <text key={tk.d} x={x(tk.d)} y={H - 6} textAnchor="middle" className="chh-axis">{tk.label}</text>)}
        <path d={path} className="chh-line" />
        {rows.map((r, i) => <circle key={r.date} cx={x(days[i])} cy={y(r.ndvi)} r={hover === i ? 5.5 : 4} className="chh-dot" />)}
        {hover != null && <line x1={x(days[hover])} x2={x(days[hover])} y1={T} y2={H - B} className="chh-cross" />}
      </svg>
      {odd.length > 0 && <p className="tiny muted">{t('chh_odd', { n: odd.length })}</p>}
      <details className="small">
        <summary>{t('chh_table')}</summary>
        <table className="ch-table"><thead><tr><th>{t('date')}</th><th>NDVI</th><th>{t('ch_vigour')}</th></tr></thead>
          <tbody>{[...all].reverse().map((r) => <tr key={r.date} className={odd.includes(r) ? 'muted' : ''}><td>{formatDate(r.date, lang)}</td><td>{formatNumber(r.ndvi, 2, lang)}</td><td>{t(`ch_v_${vigourWord(r.ndvi)}` as DictKey)}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  )
}
