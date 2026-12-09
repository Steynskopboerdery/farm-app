import { okToAsk } from '../../lib/askPermission'
import L from '../map/leafletGlobal'
import '@geoman-io/leaflet-geoman-free'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import 'leaflet/dist/leaflet.css'
import { useQueryClient } from '@tanstack/react-query'
import type { LineString } from 'geojson'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorText, Loading, numOrNull, textOrNull } from '../../components/ui'
import { VoiceTextarea } from '../../components/VoiceTextarea'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { formatDateShort } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useCamps, useFields } from '../../lib/queries'
import { saveRow, updateRow } from '../../lib/outbox'
import {
  FITTINGS, lineLength, PIPE_COLOUR, PIPE_KINDS, POINT_EMOJI, POINT_KINDS, SENSOR_KINDS, SOURCES, STORAGE, litresAt,
  useLatestChecks, useWaterPipes, useWaterPoints, type PointKind, type WaterPipe, type WaterPoint,
} from '../../lib/water'
import { SensorKey } from './SensorKey'
import { HeightCheck } from './HeightCheck'

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const ESRI_ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community'

type Mode = { k: 'view' } | { k: 'place' } | { k: 'draw'; purpose: 'pipe' | 'check' }
type Sheet =
  | { k: 'none' }
  | { k: 'pointForm'; at: { lat: number; lng: number }; point?: WaterPoint }
  | { k: 'pipeForm'; line: LineString; pipe?: WaterPipe }
  | { k: 'point'; id: string }
  | { k: 'pipe'; id: string }
  | { k: 'check'; line: LineString }

const fmt = (n: number) => Math.round(n).toLocaleString('en-ZA').replace(/,/g, ' ')

export function WaterPage() {
  const { t, lang } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const points = useWaterPoints()
  const pipes = useWaterPipes()
  const checks = useLatestChecks()
  const fields = useFields()
  const camps = useCamps()
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const groupRef = useRef<L.FeatureGroup | null>(null)
  const fittedRef = useRef(false)
  const [mode, setMode] = useState<Mode>({ k: 'view' })
  const modeRef = useRef(mode); modeRef.current = mode
  const [params] = useSearchParams()
  const [sheet, setSheet] = useState<Sheet>(() => params.get('point') ? { k: 'point', id: params.get('point')! } : { k: 'none' })
  const sheetRef = useRef<HTMLDivElement>(null)

  const refresh = () => { for (const k of ['water_points', 'water_pipes', 'water_checks']) void qc.invalidateQueries({ queryKey: [k, farmId] }) }

  const ready = !points.isLoading && !pipes.isLoading
  // map once, after the first load (the map box is not on the page while loading)
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return
    const map = L.map(mapEl.current, { maxZoom: 20 }).setView([-30.5, 24], 5)
    L.tileLayer(ESRI_IMAGERY, { maxNativeZoom: 18, maxZoom: 20, attribution: ESRI_ATTRIBUTION }).addTo(map)
    map.pm.setGlobalOptions({ snappable: true, snapDistance: 30, tooltips: false })
    groupRef.current = L.featureGroup().addTo(map)
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (modeRef.current.k !== 'place') return
      setMode({ k: 'view' })
      setSheet({ k: 'pointForm', at: { lat: e.latlng.lat, lng: e.latlng.lng } })
    })
    map.on('pm:create', (e: { layer: L.Layer }) => {
      const line = (e.layer as L.Polyline).toGeoJSON().geometry as LineString
      e.layer.remove()
      const m = modeRef.current
      setMode({ k: 'view' })
      if (line.coordinates.length < 2) return
      setSheet(m.k === 'draw' && m.purpose === 'check' ? { k: 'check', line } : { k: 'pipeForm', line })
    })
    mapRef.current = map
    return () => { map.remove(); mapRef.current = null; groupRef.current = null; fittedRef.current = false }
  }, [ready])

  // draw everything
  useEffect(() => {
    const g = groupRef.current
    if (!g) return
    g.clearLayers()
    const outlines = [...(fields.data ?? []), ...(camps.data ?? [])].filter((a) => a.boundary_geojson)
    for (const a of outlines) L.geoJSON(a.boundary_geojson as never, { interactive: false, snapIgnore: true, pmIgnore: true, style: { color: '#ffffff', weight: 1.5, opacity: 0.7, fill: false } }).addTo(g)
    for (const p of pipes.data ?? []) {
      L.geoJSON(p.line as never, { style: { color: PIPE_COLOUR[p.kind] ?? '#1565c0', weight: Math.min(8, 3 + (p.diameter_mm ?? 25) / 25), opacity: 0.95 } })
        .on('click', (e) => { L.DomEvent.stopPropagation(e); if (modeRef.current.k === 'view') setSheet({ k: 'pipe', id: p.id }) })
        .addTo(g)
    }
    for (const p of points.data ?? []) {
      const c = checks.data?.latest.get(p.id)
      const warn = c && (c.status === 'broken' || c.status === 'dry' || c.status === 'low')
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: `water-pin${warn ? ' warn' : ''}`, html: `<span>${POINT_EMOJI[p.kind as PointKind] ?? '📍'}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] }),
        title: p.name,
      }).on('click', (e) => { L.DomEvent.stopPropagation(e); if (modeRef.current.k === 'view') setSheet({ k: 'point', id: p.id }) }).addTo(g)
    }
    const map = mapRef.current
    if (map && !fittedRef.current && (outlines.length || points.data?.length)) {
      const b = g.getBounds()
      if (b.isValid()) { map.fitBounds(b, { padding: [20, 20], maxZoom: 17 }); fittedRef.current = true }
    }
  }, [ready, points.data, pipes.data, checks.data, fields.data, camps.data])

  useEffect(() => { if (sheet.k !== 'none') sheetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [sheet])

  function startDraw(purpose: 'pipe' | 'check') {
    setSheet({ k: 'none' })
    setMode({ k: 'draw', purpose })
    mapRef.current?.pm.enableDraw('Line', { templineStyle: { color: '#29b6f6' }, hintlineStyle: { color: '#29b6f6', dashArray: '5 5' }, pathOptions: { color: '#29b6f6' } } as never)
  }
  function cancelMode() { mapRef.current?.pm.disableDraw(); setMode({ k: 'view' }) }
  function useMyLocation() {
    if (!okToAsk('location', t('perm_location', { why: t('perm_why_point') }))) return
    navigator.geolocation?.getCurrentPosition((p) => { setMode({ k: 'view' }); setSheet({ k: 'pointForm', at: { lat: p.coords.latitude, lng: p.coords.longitude } }) }, () => undefined, { enableHighAccuracy: true, timeout: 20000 })
  }

  const byId = useMemo(() => new Map((points.data ?? []).map((p) => [p.id, p])), [points.data])
  if (!ready) return <Loading />
  const list = points.data ?? []
  const storage = list.filter((p) => STORAGE.includes(p.kind as PointKind))
  const cap = storage.reduce((s, p) => s + (Number(p.capacity_litres) || 0), 0)
  const stored = storage.reduce((s, p) => s + (litresAt(Number(p.capacity_litres) || null, checks.data?.latest.get(p.id)?.level_pct ?? null) ?? 0), 0)
  const groups: [DictKey, WaterPoint[]][] = [
    ['w_storage', storage], ['w_sources', list.filter((p) => SOURCES.includes(p.kind as PointKind))],
    ['w_fittings', list.filter((p) => FITTINGS.includes(p.kind as PointKind))], ['w_others', list.filter((p) => p.kind === 'other')],
  ]
  const selPoint = sheet.k === 'point' ? byId.get(sheet.id) : undefined
  const selPipe = sheet.k === 'pipe' ? (pipes.data ?? []).find((p) => p.id === sheet.id) : undefined

  return (
    <div className="page stack water-page">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>{t('w_title')}</h1>
      <p className="muted">{t('w_intro')}</p>
      {cap > 0 && <p className="water-total"><strong>{t('w_totalStored').replace('{n}', fmt(stored)).replace('{pct}', String(Math.round((stored / cap) * 100))).replace('{cap}', fmt(cap))}</strong></p>}

      <div className={`water-map-wrap ${mode.k === 'draw' ? 'drawing' : ''}`}>
        <div ref={mapEl} className="water-map" />
        {mode.k !== 'view' && (
          <div className="water-hint">
            <span>{mode.k === 'place' ? t('w_tapMap') : t('w_drawHelp')}</span>
            {mode.k === 'place' && <button className="btn small" onClick={useMyLocation}>{t('w_myLocation')}</button>}
            <button className="btn small" onClick={cancelMode}>{t('w_cancel')}</button>
          </div>
        )}
      </div>
      <div className="btn-row wrap">
        <button className="btn primary" onClick={() => { cancelMode(); setSheet({ k: 'none' }); setMode({ k: 'place' }) }}>{t('w_addPoint')}</button>
        <button className="btn" onClick={() => startDraw('pipe')}>{t('w_drawPipe')}</button>
        <button className="btn" onClick={() => startDraw('check')}>{t('w_heightCheck')}</button>
      </div>

      <div ref={sheetRef}>
        {sheet.k === 'pointForm' && <PointForm at={sheet.at} point={sheet.point} onDone={() => { refresh(); setSheet({ k: 'none' }) }} onCancel={() => setSheet({ k: 'none' })} />}
        {sheet.k === 'pipeForm' && <PipeForm line={sheet.line} pipe={sheet.pipe} points={list} onDone={() => { refresh(); setSheet({ k: 'none' }) }} onCancel={() => setSheet({ k: 'none' })} />}
        {selPoint && <PointDetails p={selPoint} onEdit={() => setSheet({ k: 'pointForm', at: { lat: selPoint.lat, lng: selPoint.lng }, point: selPoint })} onClose={() => setSheet({ k: 'none' })} onChanged={refresh} />}
        {selPipe && (
          <div className="card stack">
            <div className="card-head"><h2>{selPipe.name}</h2><button className="btn small" onClick={() => setSheet({ k: 'none' })} aria-label={t('close')}>✕</button></div>
            <p className="small">{t(`w_p_${selPipe.kind}` as DictKey)} · {t('w_length').replace('{m}', fmt(lineLength(selPipe.line as unknown as LineString)))}
              {selPipe.diameter_mm ? ` · ${selPipe.diameter_mm} mm` : ''}{selPipe.material ? ` · ${selPipe.material}` : ''}</p>
            <p className="small">{t('w_from')}: {byId.get(selPipe.from_point_id ?? '')?.name ?? t('w_nothing')} → {t('w_to')}: {byId.get(selPipe.to_point_id ?? '')?.name ?? t('w_nothing')}</p>
            {selPipe.notes && <p>{selPipe.notes}</p>}
            <HeightCheck line={selPipe.line as unknown as LineString} startExtra={Number(byId.get(selPipe.from_point_id ?? '')?.stand_m) || 0} />
            <div className="btn-row">
              <button className="btn" onClick={() => setSheet({ k: 'pipeForm', line: selPipe.line as unknown as LineString, pipe: selPipe })}>{t('w_edit')}</button>
              <button className="btn danger" onClick={async () => { if (!confirm(t('w_deleteAsk'))) return; await updateRow('water_pipes', selPipe.id, { deleted_at: new Date().toISOString() }); refresh(); setSheet({ k: 'none' }) }}>{t('w_delete')}</button>
            </div>
          </div>
        )}
        {sheet.k === 'check' && (
          <div className="card stack">
            <div className="card-head"><h2>{t('w_heightCheck')}</h2><button className="btn small" onClick={() => setSheet({ k: 'none' })} aria-label={t('close')}>✕</button></div>
            <HeightCheck line={sheet.line} editable />
            <button className="btn" onClick={() => setSheet({ k: 'pipeForm', line: sheet.line })}>{t('w_saveAsPipe')}</button>
          </div>
        )}
      </div>

      {list.length === 0 && !(pipes.data ?? []).length && <p className="muted">{t('w_none')}</p>}
      {groups.filter(([, g]) => g.length).map(([title, g]) => (
        <section key={title} className="stack">
          <h2>{t(title)}</h2>
          <ul className="list card">
            {g.map((p) => {
              const c = checks.data?.latest.get(p.id)
              const isStore = STORAGE.includes(p.kind as PointKind)
              const l = litresAt(Number(p.capacity_litres) || null, c?.level_pct ?? null)
              return (
                <li key={p.id}>
                  <button className="row link-row plain-btn" onClick={() => { setSheet({ k: 'point', id: p.id }); mapRef.current?.setView([p.lat, p.lng], Math.max(mapRef.current.getZoom(), 16)) }}>
                    <span className="kind-emoji" aria-hidden="true">{POINT_EMOJI[p.kind as PointKind]}</span>
                    <div className="grow">
                      <strong>{p.name}</strong>
                      <div className="small muted">
                        {t(`w_k_${p.kind}` as DictKey)}
                        {c ? ` · ${t(`w_st_${c.status}` as DictKey)} · ${formatDateShort(c.date, lang)}` : ''}
                        {FITTINGS.includes(p.kind as PointKind) && p.notes ? ` · ${p.notes.slice(0, 60)}${p.notes.length > 60 ? '…' : ''}` : ''}
                      </div>
                      {isStore && c?.level_pct != null && (
                        <div className="level-bar" aria-label={`${c.level_pct}%`}><i style={{ width: `${c.level_pct}%` }} /><span>{c.level_pct}%{l != null ? ` · ${fmt(l)} L` : ''}</span></div>
                      )}
                    </div>
                    <span className="chev">›</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {(pipes.data ?? []).length > 0 && (
        <section className="stack">
          <h2>{t('w_pipes')}</h2>
          <ul className="list card">
            {(pipes.data ?? []).map((p) => (
              <li key={p.id}>
                <button className="row link-row plain-btn" onClick={() => setSheet({ k: 'pipe', id: p.id })}>
                  <span className="pipe-swatch" style={{ background: PIPE_COLOUR[p.kind] }} />
                  <div className="grow"><strong>{p.name}</strong><div className="small muted">{t(`w_p_${p.kind}` as DictKey)} · {t('w_length').replace('{m}', fmt(lineLength(p.line as unknown as LineString)))}{p.diameter_mm ? ` · ${p.diameter_mm} mm` : ''}</div></div>
                  <span className="chev">›</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ErrorText error={points.error ?? pipes.error} />
    </div>
  )
}

/** Add or change a water point. */
function PointForm({ at, point, onDone, onCancel }: { at: { lat: number; lng: number }; point?: WaterPoint; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n()
  const farmId = useFarmId()
  const [f, setF] = useState({
    kind: (point?.kind ?? 'tank') as PointKind, name: point?.name ?? '', notes: point?.notes ?? '',
    capacity: point?.capacity_litres?.toString() ?? '', stand: point?.stand_m?.toString() ?? '', depth: point?.depth_m?.toString() ?? '',
    height: point?.height_m?.toString() ?? '', sensorKind: point?.sensor_kind ?? '', sensorId: point?.sensor_id ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const [msg, setMsg] = useState('')
  const isStore = STORAGE.includes(f.kind), isFitting = FITTINGS.includes(f.kind)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      let height = numOrNull(f.height)
      if (height == null && navigator.onLine) {
        try {
          const { heightAt } = await import('../../lib/water')
          const { loadHeights } = await import('../../lib/terrain/makeLayers')
          const g = await loadHeights({ west: at.lng - 0.001, east: at.lng + 0.001, south: at.lat - 0.001, north: at.lat + 0.001 })
          height = Math.round(heightAt(g, at.lng, at.lat) * 10) / 10
        } catch { /* no heights: leave empty */ }
      }
      const values = {
        kind: f.kind, name: f.name.trim() || t(`w_k_${f.kind}` as DictKey), notes: textOrNull(f.notes), lat: at.lat, lng: at.lng,
        capacity_litres: isStore ? numOrNull(f.capacity) : null, stand_m: numOrNull(f.stand), depth_m: f.kind === 'borehole' || f.kind === 'windpump' ? numOrNull(f.depth) : null,
        height_m: height, sensor_kind: isStore || f.kind === 'borehole' ? textOrNull(f.sensorKind) : null, sensor_id: textOrNull(f.sensorId),
      }
      const r = point ? await updateRow('water_points', point.id, values) : await saveRow('water_points', { farm_id: farmId, ...values })
      if (r.queued) { setMsg(t('w_offline')); setTimeout(onDone, 1200) } else onDone()
    } catch (e2) { setErr(e2) } finally { setBusy(false) }
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{point ? t('w_edit') : t('w_addPoint')}</h2>
      <p className="tiny muted">{t('w_kind')}</p>
      <div className="chips">
        {POINT_KINDS.map((k) => <button type="button" key={k} className={`chip ${f.kind === k ? 'on' : ''}`} onClick={() => setF({ ...f, kind: k })}>{POINT_EMOJI[k]} {t(`w_k_${k}` as DictKey)}</button>)}
      </div>
      <label>{t('w_name')}<input value={f.name} placeholder={t(`w_k_${f.kind}` as DictKey)} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>{isFitting ? t('w_howItWorks') : t('w_notes')}<VoiceTextarea rows={isFitting ? 3 : 2} value={f.notes} placeholder={isFitting ? t('w_howPlaceholder') : undefined} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      {isStore && <label>{t('w_capacity')}<input inputMode="numeric" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} placeholder="5000" /></label>}
      {(isStore || f.kind === 'tap') && <label>{t('w_stand')}<input inputMode="decimal" value={f.stand} onChange={(e) => setF({ ...f, stand: e.target.value })} /></label>}
      {(f.kind === 'borehole' || f.kind === 'windpump') && <label>{t('w_depth')}<input inputMode="decimal" value={f.depth} onChange={(e) => setF({ ...f, depth: e.target.value })} /></label>}
      <label>{t('w_height')}<input inputMode="decimal" value={f.height} onChange={(e) => setF({ ...f, height: e.target.value })} /><span className="tiny muted">{t('w_heightAuto')}</span></label>
      {(isStore || f.kind === 'borehole') && (
        <fieldset className="stack plain-fieldset">
          <legend>{t('w_sensor')}</legend>
          <select value={f.sensorKind} onChange={(e) => setF({ ...f, sensorKind: e.target.value })}>
            <option value="">{t('w_sensorNone')}</option>
            {SENSOR_KINDS.map((k) => <option key={k} value={k}>{t(`w_s_${k}` as DictKey)}</option>)}
          </select>
          {f.sensorKind && <label>{t('w_sensorId')}<input value={f.sensorId} onChange={(e) => setF({ ...f, sensorId: e.target.value })} /></label>}
          <span className="tiny muted">{t('w_sensorHelp')}</span>
        </fieldset>
      )}
      <div className="btn-row">
        <button type="button" className="btn" onClick={onCancel}>{t('w_cancel')}</button>
        <button className="btn primary" disabled={busy}>{busy ? t('saving') : t('w_save')}</button>
      </div>
      {msg && <p className="tiny">{msg}</p>}
      <ErrorText error={err} />
    </form>
  )
}

/** Save or change a pipe. */
function PipeForm({ line, pipe, points, onDone, onCancel }: { line: LineString; pipe?: WaterPipe; points: WaterPoint[]; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n()
  const farmId = useFarmId()
  // the water points nearest the two ends are offered as where the pipe starts and ends
  const nearest = (pt: number[]) => {
    let best: WaterPoint | undefined, bd = 60
    for (const p of points) { const d = Math.hypot((p.lng - pt[0]) * 92000, (p.lat - pt[1]) * 111000); if (d < bd) { bd = d; best = p } }
    return best?.id ?? ''
  }
  const [f, setF] = useState({
    name: pipe?.name ?? '', kind: pipe?.kind ?? 'main', diameter: pipe?.diameter_mm?.toString() ?? '', material: pipe?.material ?? '', notes: pipe?.notes ?? '',
    from: pipe?.from_point_id ?? nearest(line.coordinates[0]), to: pipe?.to_point_id ?? nearest(line.coordinates[line.coordinates.length - 1]),
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      const values = {
        name: f.name.trim() || t(`w_p_${f.kind}` as DictKey), kind: f.kind, diameter_mm: numOrNull(f.diameter), material: textOrNull(f.material), notes: textOrNull(f.notes),
        line: line as never, from_point_id: f.from || null, to_point_id: f.to || null,
      }
      if (pipe) await updateRow('water_pipes', pipe.id, values); else await saveRow('water_pipes', { farm_id: farmId, ...values })
      onDone()
    } catch (e2) { setErr(e2) } finally { setBusy(false) }
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{pipe ? t('w_edit') : t('w_drawPipe')}</h2>
      <p className="small muted">{t('w_length').replace('{m}', fmt(lineLength(line)))}</p>
      <div className="chips">
        {PIPE_KINDS.map((k) => <button type="button" key={k} className={`chip ${f.kind === k ? 'on' : ''}`} onClick={() => setF({ ...f, kind: k })}><i className="pipe-swatch" style={{ background: PIPE_COLOUR[k] }} /> {t(`w_p_${k}` as DictKey)}</button>)}
      </div>
      <label>{t('w_name')}<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <div className="two-col">
        <label>{t('w_diameter')}<input inputMode="numeric" value={f.diameter} onChange={(e) => setF({ ...f, diameter: e.target.value })} placeholder="50" /></label>
        <label>{t('w_material')}<input value={f.material} placeholder={t('w_materialPh')} onChange={(e) => setF({ ...f, material: e.target.value })} /></label>
      </div>
      <div className="two-col">
        <label>{t('w_from')}<select value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })}><option value="">{t('w_nothing')}</option>{points.map((p) => <option key={p.id} value={p.id}>{POINT_EMOJI[p.kind as PointKind]} {p.name}</option>)}</select></label>
        <label>{t('w_to')}<select value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })}><option value="">{t('w_nothing')}</option>{points.map((p) => <option key={p.id} value={p.id}>{POINT_EMOJI[p.kind as PointKind]} {p.name}</option>)}</select></label>
      </div>
      <label>{t('w_notes')}<VoiceTextarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      <div className="btn-row">
        <button type="button" className="btn" onClick={onCancel}>{t('w_cancel')}</button>
        <button className="btn primary" disabled={busy}>{busy ? t('saving') : t('w_save')}</button>
      </div>
      <ErrorText error={err} />
    </form>
  )
}

/** A water point that was tapped: what it is, how it works, how full, and record a check. */
function PointDetails({ p, onEdit, onClose, onChanged }: { p: WaterPoint; onEdit: () => void; onClose: () => void; onChanged: () => void }) {
  const { t, lang } = useI18n()
  const farmId = useFarmId()
  const { isOwner } = useFarm()
  const checks = useLatestChecks()
  const kind = p.kind as PointKind
  const mine = (checks.data?.all ?? []).filter((c) => c.water_point_id === p.id).slice(0, 5)
  const isStore = STORAGE.includes(kind)
  const [c, setC] = useState({ status: 'ok', level: '', reading: '', notes: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  async function addCheck(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      await saveRow('water_checks', { farm_id: farmId, water_point_id: p.id, status: c.status, level_pct: isStore ? numOrNull(c.level) : null, reading: numOrNull(c.reading), notes: textOrNull(c.notes) })
      setC({ status: 'ok', level: '', reading: '', notes: '' })
      onChanged()
    } catch (e2) { setErr(e2) } finally { setBusy(false) }
  }
  const latest = mine[0]
  const l = litresAt(Number(p.capacity_litres) || null, latest?.level_pct ?? null)
  return (
    <div className="card stack">
      <div className="card-head"><h2>{POINT_EMOJI[kind]} {p.name}</h2><button className="btn small" onClick={onClose} aria-label={t('close')}>✕</button></div>
      <p className="small muted">
        {t(`w_k_${kind}` as DictKey)}
        {p.capacity_litres ? ` · ${t('w_litres').replace('{n}', fmt(Number(p.capacity_litres)))}` : ''}
        {p.depth_m ? ` · ${p.depth_m} m` : ''}{p.height_m != null ? ` · ${t('w_height')}: ${p.height_m} m` : ''}{p.stand_m ? ` (+${p.stand_m} m)` : ''}
      </p>
      {p.notes && <div className={FITTINGS.includes(kind) ? 'how-it-works' : ''}>{FITTINGS.includes(kind) && <strong>{t('w_howItWorks')}: </strong>}{p.notes}</div>}
      {isStore && latest?.level_pct != null && (
        <div className="level-bar big"><i style={{ width: `${latest.level_pct}%` }} /><span>{latest.level_pct}%{l != null ? ` · ${fmt(l)} L` : ''}</span></div>
      )}
      <p className="tiny muted">{latest ? `${t('w_lastCheck').replace('{date}', formatDateShort(latest.date, lang))}: ${t(`w_st_${latest.status}` as DictKey)}${latest.source === 'sensor' ? ` (${t('w_sensorReading')})` : ''}` : t('w_noCheck')}
        {p.sensor_kind ? ` · ${t('w_sensor')}: ${t(`w_s_${p.sensor_kind}` as DictKey)}${p.sensor_id ? ` ${p.sensor_id}` : ''}` : ''}</p>
      {!FITTINGS.includes(kind) && (
        <form className="stack check-form" onSubmit={addCheck}>
          <strong>{t('w_addCheck')}</strong>
          <div className="chips">
            {['ok', 'low', 'dry', 'broken'].map((s) => <button type="button" key={s} className={`chip ${c.status === s ? 'on' : ''}`} onClick={() => setC({ ...c, status: s })}>{t(`w_st_${s}` as DictKey)}</button>)}
          </div>
          <div className="two-col">
            {isStore && <label>{t('w_levelPct')}<input type="range" min={0} max={100} step={5} value={c.level || '50'} onChange={(e) => setC({ ...c, level: e.target.value })} /><span className="tiny">{c.level ? `${c.level}%` : '—'}</span></label>}
            {(SOURCES.includes(kind) || kind === 'other') && <label>{t('w_reading')}<input inputMode="decimal" value={c.reading} onChange={(e) => setC({ ...c, reading: e.target.value })} /></label>}
          </div>
          <label>{t('w_notes')}<VoiceTextarea rows={1} value={c.notes} onChange={(e) => setC({ ...c, notes: e.target.value })} /></label>
          <button className="btn primary" disabled={busy}>{busy ? t('saving') : t('w_save')}</button>
          <ErrorText error={err} />
        </form>
      )}
      {mine.length > 1 && (
        <ul className="tiny muted plain-list">
          {mine.slice(1).map((x) => <li key={x.id}>{formatDateShort(x.date, lang)}: {t(`w_st_${x.status}` as DictKey)}{x.level_pct != null ? ` · ${x.level_pct}%` : ''}{x.reading != null ? ` · ${x.reading}` : ''}{x.notes ? ` · ${x.notes}` : ''}</li>)}
        </ul>
      )}
      {isStore && isOwner && <SensorKey point={p} onChanged={onChanged} />}
      <div className="btn-row">
        <button className="btn" onClick={onEdit}>{t('w_edit')}</button>
        <button className="btn danger" onClick={async () => { if (!confirm(t('w_deleteAsk'))) return; await updateRow('water_points', p.id, { deleted_at: new Date().toISOString() }); onChanged(); onClose() }}>{t('w_delete')}</button>
      </div>
    </div>
  )
}
