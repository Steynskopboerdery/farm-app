import L from '../map/leafletGlobal'
import 'leaflet/dist/leaflet.css'
import { useQueryClient } from '@tanstack/react-query'
import type { MultiPolygon, Polygon } from 'geojson'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorText, Loading } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { hectaresFromBoundary } from '../../lib/calc/area'
import { formatDateShort } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useCamps, useFields } from '../../lib/queries'
import { loadStack, type SatStack } from '../../lib/satelliteStack'
import { supabase } from '../../lib/supabase'
import { logUsage } from '../../lib/usage'
import { pointsOf, traceFields, traceFromPoint, type TraceInput, type Traced } from './traceRun'

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const ESRI_ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community'
const SURE_COLOUR = { high: '#2ecc40', medium: '#ffcc00', low: '#ff6bd6' } as const

type Step = { k: 'pick' } | { k: 'loading'; found: number; tried: number } | { k: 'working'; name: string } | { k: 'results' }
type Boundary = Polygon | MultiPolygon

/** Trace field outlines from free satellite pictures: one field (?field=id) or many. Owners only. Route: /land/trace */
export function TracePage() {
  const { t, lang } = useI18n()
  const { isOwner } = useFarm()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const fields = useFields()
  const camps = useCamps()
  const [params] = useSearchParams()
  const only = params.get('field')
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const groupRef = useRef<L.FeatureGroup | null>(null)
  const [step, setStep] = useState<Step>({ k: 'pick' })
  const [chosen, setChosen] = useState<Set<string> | null>(null)
  const [tap, setTap] = useState<{ lat: number; lng: number } | null>(null)
  const tapAllowed = useRef(false)
  const [results, setResults] = useState<Traced[]>([])
  const [keep, setKeep] = useState<Set<string>>(new Set())
  const [focus, setFocus] = useState<string | null>(null)
  const [dates, setDates] = useState<string[]>([])
  const [alsoSize, setAlsoSize] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [undo, setUndo] = useState<{ id: string; boundary: unknown; source: string; hectares: number | null }[] | null>(null)
  const [busy, setBusy] = useState(false)

  const all = useMemo(() => fields.data ?? [], [fields.data])
  const list = only ? all.filter((f) => f.id === only) : all.filter((f) => f.boundary_geojson)
  const single = only ? list[0] : null
  const needTap = !!single && !single.boundary_geojson
  tapAllowed.current = needTap && step.k === 'pick'
  const picked = chosen ?? new Set(list.filter((f) => f.boundary_source !== 'manual' || only).map((f) => f.id))

  const ready = !fields.isLoading && !camps.isLoading
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return
    const map = L.map(mapEl.current, { maxZoom: 20 }).setView([-30.5, 24], 5)
    L.tileLayer(ESRI_IMAGERY, { maxNativeZoom: 18, maxZoom: 20, attribution: ESRI_ATTRIBUTION }).addTo(map)
    groupRef.current = L.featureGroup().addTo(map)
    map.on('click', (e: L.LeafletMouseEvent) => { if (tapAllowed.current) setTap({ lat: e.latlng.lat, lng: e.latlng.lng }) })
    mapRef.current = map
    return () => { map.remove(); mapRef.current = null; groupRef.current = null }
  }, [ready])

  // draw outlines, traced lines and the tapped point
  useEffect(() => {
    const g = groupRef.current, map = mapRef.current
    if (!g || !map) return
    g.clearLayers()
    const shown = new Set(results.map((r) => r.id))
    for (const f of all) {
      if (!f.boundary_geojson) continue
      const target = shown.has(f.id) || picked.has(f.id)
      L.geoJSON(f.boundary_geojson as never, { interactive: false, style: { color: '#ffffff', weight: target ? 2 : 1, opacity: target ? 0.95 : 0.5, dashArray: shown.has(f.id) ? '5 5' : undefined, fill: false } }).addTo(g)
    }
    for (const r of results) {
      L.geoJSON(r.polygon as never, { style: { color: SURE_COLOUR[r.sure], weight: focus === r.id ? 4 : 2.5, opacity: keep.has(r.id) ? 1 : 0.45, fillOpacity: focus === r.id ? 0.15 : 0.05 } })
        .on('click', () => setFocus(r.id)).addTo(g)
    }
    if (tap) L.circleMarker([tap.lat, tap.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#29b6f6', fillOpacity: 1 }).addTo(g)
    const target = focus ? results.find((r) => r.id === focus) : null
    const b = target ? L.geoJSON(target.polygon as never).getBounds() : single?.boundary_geojson ? L.geoJSON(single.boundary_geojson as never).getBounds() : g.getBounds()
    if (b.isValid() && !tap) map.fitBounds(b, { padding: [24, 24], maxZoom: 17 })
  }, [ready, all, results, keep, focus, tap, chosen]) // eslint-disable-line react-hooks/exhaustive-deps

  async function run() {
    setError(''); setMsg(''); setResults([]); setUndo(null); setFocus(null)
    const others: TraceInput[] = [
      ...all.map((f) => ({ id: f.id, name: f.name, boundary: f.boundary_geojson as unknown as Boundary | null })),
      ...(camps.data ?? []).map((c) => ({ id: `camp-${c.id}`, name: c.name, boundary: c.boundary_geojson as unknown as Boundary | null })),
    ]
    const targets = needTap ? [] : others.filter((o) => picked.has(o.id))
    if (!targets.length && !(needTap && tap)) return
    try {
      setStep({ k: 'loading', found: 0, tried: 0 })
      const s: SatStack = await loadStack(needTap ? [tap!] : pointsOf(targets.map((x) => x.boundary)), {
        marginM: needTap ? 650 : 100,
        onProgress: (p) => setStep({ k: 'loading', ...p }),
      })
      setDates(s.dates)
      let out: Traced[] = []
      if (needTap && single) {
        const one = traceFromPoint(s, tap!, single, others)
        out = one ? [one] : []
      } else {
        // let the screen show each field's name while working
        for (const x of targets) {
          setStep({ k: 'working', name: x.name })
          await new Promise((r) => setTimeout(r, 0))
          out.push(...traceFields(s, [x], others))
        }
      }
      logUsage(farmId, '/land/trace', 'trace')
      if (!out.length) { setError(t('tr_nothing')); setStep({ k: 'pick' }); return }
      setResults(out)
      setKeep(new Set(out.filter((r) => r.sure !== 'low' && (r.same == null || r.same < 0.97)).map((r) => r.id)))
      setStep({ k: 'results' })
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      setError(m === 'too-big' ? t('tr_tooBig') : m === 'no-clear-pictures' ? t('tr_noPictures') : m)
      setStep({ k: 'pick' })
    }
  }

  async function save() {
    setBusy(true); setError('')
    const chosenResults = results.filter((r) => keep.has(r.id))
    const before = chosenResults.map((r) => { const f = all.find((x) => x.id === r.id)!; return { id: r.id, boundary: f.boundary_geojson, source: f.boundary_source, hectares: f.hectares } })
    try {
      for (const r of chosenResults) {
        const patch: { boundary_geojson: never; boundary_source: string; hectares?: number } = { boundary_geojson: r.polygon as never, boundary_source: 'auto' }
        if (alsoSize || needTap) patch.hectares = hectaresFromBoundary(r.polygon)
        const { error } = await supabase.from('fields').update(patch).eq('id', r.id)
        if (error) throw error
      }
      setUndo(before)
      setMsg(t('tr_saved').replace('{n}', String(chosenResults.length)))
      setResults([]); setStep({ k: 'pick' }); setChosen(new Set())
      await qc.invalidateQueries({ queryKey: ['fields'] })
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }

  async function putBack() {
    if (!undo) return
    setBusy(true)
    try {
      for (const u of undo) {
        const { error } = await supabase.from('fields').update({ boundary_geojson: u.boundary as never, boundary_source: u.source, hectares: u.hectares }).eq('id', u.id)
        if (error) throw error
      }
      setUndo(null); setMsg(t('tr_undone'))
      await qc.invalidateQueries({ queryKey: ['fields'] })
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }

  if (!ready) return <Loading />
  if (!isOwner) return <div className="page"><p className="muted">{t('tr_ownersOnly')}</p></div>
  const toggle = (set: Set<string>, id: string) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); return n }
  const working = step.k === 'loading' || step.k === 'working'
  const fmtHa = (v: number | null) => (v == null ? '–' : v.toLocaleString(lang === 'af' ? 'af-ZA' : 'en-ZA', { maximumFractionDigits: 1 }))

  return (
    <div className="page stack">
      <Link to={single ? `/land/field/${single.id}` : '/land'} className="back">‹ {single ? single.name : t('navLand' as DictKey)}</Link>
      <h1>🛰 {t('tr_title')}</h1>
      <p className="muted">{t('tr_intro')}</p>

      <div ref={mapEl} className="trace-map" />
      {needTap && step.k === 'pick' && <p className="tiny" role="status">{tap ? t('tr_tapped') : t('tr_tapHint')}</p>}

      {step.k === 'pick' && !single && (
        <section className="card">
          <div className="row-between">
            <h2>{t('tr_pickFields')}</h2>
            <span className="chip-row">
              <button type="button" className="chip plain" onClick={() => setChosen(new Set(list.map((f) => f.id)))}>{t('tr_all')}</button>
              <button type="button" className="chip plain" onClick={() => setChosen(new Set())}>{t('tr_none')}</button>
            </span>
          </div>
          <p className="tiny muted">{t('tr_handNote')}</p>
          <ul className="trace-list">
            {list.map((f) => (
              <li key={f.id}>
                <label className="check">
                  <input type="checkbox" checked={picked.has(f.id)} onChange={() => setChosen(toggle(picked, f.id))} />
                  <span>{f.name}{f.boundary_source === 'manual' && <span className="tiny muted"> · {t('tr_hand')}</span>}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step.k === 'pick' && (
        <>
          <button className="btn primary" disabled={needTap ? !tap : !picked.size} onClick={() => void run()}>
            🛰 {single ? t('tr_goOne') : t('tr_go').replace('{n}', String(picked.size))}
          </button>
          <p className="tiny muted">{t('tr_data')}</p>
        </>
      )}

      {working && (
        <p role="status" className="card">
          ⏳ {step.k === 'loading' ? t('tr_loading').replace('{found}', String(step.found)).replace('{tried}', String(step.tried)) : t('tr_working').replace('{name}', step.name)}
        </p>
      )}

      {step.k === 'results' && (
        <section className="card">
          <h2>{t('tr_results')}</h2>
          <p className="tiny muted">{t('tr_resultsHelp')}</p>
          {dates.length > 0 && <p className="tiny muted">{t('tr_dates').replace('{dates}', dates.map((d) => formatDateShort(d, lang)).join(', '))}</p>}
          <ul className="trace-list">
            {results.map((r) => (
              <li key={r.id} className={focus === r.id ? 'on' : ''}>
                <label className="check">
                  <input type="checkbox" checked={keep.has(r.id)} onChange={() => setKeep(toggle(keep, r.id))} />
                  <span>
                    <button type="button" className="link-btn" onClick={() => { setFocus(r.id); mapEl.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>{r.name}</button>{' '}
                    <span className={`pill sure-${r.sure}`}>{t(`tr_sure_${r.sure}` as DictKey)}</span>
                    <br />
                    <span className="tiny muted">
                      {t('tr_seen').replace('{pct}', String(Math.round(r.seen * 100)))} ·{' '}
                      {r.same != null && r.same >= 0.97 ? t('tr_same') : r.oldHa != null ? t('tr_size').replace('{old}', fmtHa(r.oldHa)).replace('{new}', fmtHa(r.newHa)) : t('tr_sizeNew').replace('{new}', fmtHa(r.newHa))}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {!needTap && <label className="check"><input type="checkbox" checked={alsoSize} onChange={(e) => setAlsoSize(e.target.checked)} /> {t('tr_alsoSize')}</label>}
          <div className="row">
            <button className="btn primary" disabled={busy || !keep.size} onClick={() => void save()}>{t('tr_save').replace('{n}', String(keep.size))}</button>
            <button className="btn" disabled={busy} onClick={() => { setResults([]); setStep({ k: 'pick' }) }}>{t('tr_again')}</button>
          </div>
        </section>
      )}

      {msg && (
        <p role="status" className="card">
          ✅ {msg} {undo && <button className="btn small" disabled={busy} onClick={() => void putBack()}>↩ {t('tr_undo')}</button>}
        </p>
      )}
      {error && <ErrorText error={error} />}
    </div>
  )
}
