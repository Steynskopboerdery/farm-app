import { okToAsk } from '../../lib/askPermission'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ErrorText } from '../../components/ui'
import { VoiceTextarea } from '../../components/VoiceTextarea'
import { useFarmId } from '../../farm/FarmProvider'
import type { PlantCause, PlantReading } from '../../lib/aiPlant'
import { insideRing } from '../../lib/calc/affine'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useCurrentPlantings, useFields } from '../../lib/queries'
import { readPlantPhoto } from '../../lib/readPhoto'
import { supabase } from '../../lib/supabase'
import type { Json } from '../../lib/database.types'
import { shrink } from '../dashboard/HeroPhoto'

const STAGES = ['emerging', 'tillering', 'stem', 'flowering', 'grainfill', 'ripe'] as const
const CROPS = ['wheat', 'barley', 'oats', 'canola', 'lupins', 'lucerne', 'other'] as const

type Spot = { lat: number; lng: number }
function fieldAt(fields: { id: string; boundary_geojson: unknown }[], at: Spot): string {
  for (const f of fields) {
    const g = f.boundary_geojson as { type: string; coordinates: number[][][] | number[][][][] } | null
    if (!g) continue
    const polys = g.type === 'MultiPolygon' ? (g.coordinates as number[][][][]) : [g.coordinates as number[][][]]
    if (polys.some((p) => insideRing([at.lng, at.lat], p[0] as [number, number][]))) return f.id
  }
  return ''
}

/** Photo of a sick plant → likely causes → the farmer confirms → saved on the field. Route: /plant-check?field=<id> */
export function PlantCheckPage() {
  const { t, w, lang } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fields = useFields()
  const plantings = useCurrentPlantings()
  const [field, setField] = useState(params.get('field') ?? '')
  const [crop, setCrop] = useState('')
  const [stage, setStage] = useState('')
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([])
  const [spot, setSpot] = useState<Spot | null>(null)
  const [reading, setReading] = useState<PlantReading | null>(null)
  const [pick, setPick] = useState<string>('')
  const [own, setOwn] = useState('')
  const [severity, setSeverity] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState<'' | 'reading' | 'saving'>('')
  const [err, setErr] = useState<unknown>(null)
  const fieldCrop = field ? plantings.data?.get(field)?.crop ?? '' : ''
  const cropNow = crop || fieldCrop
  const list = useMemo(() => (fields.data ?? []).filter((f) => !f.is_sample), [fields.data])

  async function addPhotos(files: FileList | null) {
    if (!files) return
    const next = [...photos]
    for (const f of Array.from(files).slice(0, 3 - photos.length)) { const blob = await shrink(f); next.push({ blob, url: URL.createObjectURL(blob) }) }
    setPhotos(next); setReading(null)
    // Where am I? Picks the field the phone is standing in.
    if (!okToAsk('location', t('perm_location', { why: t('perm_why_field') }))) return
    navigator.geolocation?.getCurrentPosition((p) => {
      const at = { lat: p.coords.latitude, lng: p.coords.longitude }
      setSpot(at)
      if (!field) { const id = fieldAt(list, at); if (id) setField(id) }
    }, () => undefined, { enableHighAccuracy: true, timeout: 15000 })
  }

  async function check() {
    if (!photos.length) return
    setBusy('reading'); setErr(null)
    try {
      const month = new Date().toLocaleString('en', { month: 'long' })
      const r = await readPlantPhoto(farmId, photos[0].blob, { crop: cropNow, stage, month, lang })
      setReading(r); setPick(r.causes[0]?.name ?? '')
    } catch (e) { setErr(e) } finally { setBusy('') }
  }

  async function save() {
    setBusy('saving'); setErr(null)
    try {
      const id = crypto.randomUUID()
      const paths: string[] = []
      for (const [i, p] of photos.entries()) {
        const path = `${farmId}/${id}-${i + 1}.jpg`
        const up = await supabase.storage.from('plant-photos').upload(path, p.blob, { contentType: 'image/jpeg', upsert: true })
        if (up.error) throw up.error
        paths.push(path)
      }
      const diagnosis = (own.trim() || (pick === '-' ? '' : pick)) || null
      const { error } = await supabase.from('plant_checks').insert({
        id, farm_id: farmId, field_id: field || null, lat: spot?.lat ?? null, lng: spot?.lng ?? null, crop: cropNow || null,
        growth_stage: stage || null, photo_paths: paths, ai: reading as unknown as Json, diagnosis, confirmed: !!diagnosis,
        severity: severity || null, notes: notes.trim() || null,
      })
      if (error) throw error
      await qc.invalidateQueries({ queryKey: ['plant_checks'] })
      navigate(field ? `/land/field/${field}` : '/plant-check/history')
    } catch (e) { setErr(e); setBusy('') }
  }

  return (
    <div className="page stack form-page">
      <Link to={field ? `/land/field/${field}` : '/menu'} className="back">‹ {t('back')}</Link>
      <h1>{t('pc_title')}</h1>
      <p className="muted">{t('pc_intro')}</p>

      <section className="card stack">
        <label className="photo-pick btn primary big">
          📷 {photos.length ? t('pc_addMore') : t('pc_takePhoto')}
          <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => void addPhotos(e.target.files)} />
        </label>
        <p className="tiny muted">{t('pc_photoTips')}</p>
        {photos.length > 0 && <div className="photo-row">{photos.map((p, i) => <img key={i} src={p.url} alt="" />)}</div>}
        <label>{t('pc_field')}
          <select value={field} onChange={(e) => setField(e.target.value)}>
            <option value="">{t('pc_noField')}</option>
            {list.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          {spot && field && <span className="hint">{t('pc_fieldFound')}</span>}
        </label>
        <label>{t('crop')}
          <select value={cropNow} onChange={(e) => setCrop(e.target.value)}>
            <option value="">–</option>
            {CROPS.map((c) => <option key={c} value={c}>{c === 'other' ? t('otherCrop') : w(c)}</option>)}
            {cropNow && !(CROPS as readonly string[]).includes(cropNow) && <option value={cropNow}>{w(cropNow)}</option>}
          </select>
        </label>
        <fieldset className="chips"><legend className="small">{t('pc_stage')}</legend>
          {STAGES.map((s) => <button type="button" key={s} className={`chip ${stage === s ? 'on' : ''}`} onClick={() => setStage(stage === s ? '' : s)}>{t(`pc_st_${s}` as DictKey)}</button>)}
        </fieldset>
        <button className="btn primary" disabled={!photos.length || !!busy} onClick={() => void check()}>{busy === 'reading' ? t('pc_reading') : t('pc_check')}</button>
        {!navigator.onLine && <p className="tiny warn-text">{t('pc_offline')}</p>}
      </section>

      {reading && (
        <section className="card stack">
          <h2>{t('pc_result')}</h2>
          {!reading.photoOk && <p className="notice">{t('pc_badPhoto')}</p>}
          {reading.causes.length === 0 && reading.photoOk && <p>{reading.healthy ? t('pc_healthy') : t('pc_unsure')}</p>}
          {reading.causes.map((c) => <CauseCard key={c.name} c={c} on={pick === c.name} onPick={() => { setPick(c.name); setOwn('') }} />)}
          {reading.note && <p className="small muted">{reading.note}</p>}
          <label>{t('pc_own')}<input value={own} placeholder={t('pc_ownPh')} onChange={(e) => { setOwn(e.target.value); if (e.target.value) setPick('-') }} /></label>
          <fieldset className="chips"><legend className="small">{t('pc_severity')}</legend>
            {['light', 'medium', 'bad'].map((s) => <button type="button" key={s} className={`chip ${severity === s ? 'on' : ''}`} onClick={() => setSeverity(severity === s ? '' : s)}>{t(`pc_sev_${s}` as DictKey)}</button>)}
          </fieldset>
          <label>{t('notes')}<VoiceTextarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <p className="advice">{t('pc_disclaimer')}</p>
          <button className="btn primary" disabled={!!busy} onClick={() => void save()}>{busy === 'saving' ? t('saving') : t('pc_save')}</button>
        </section>
      )}
      <ErrorText error={err} />
    </div>
  )
}

function CauseCard({ c, on, onPick }: { c: PlantCause; on: boolean; onPick: () => void }) {
  const { t } = useI18n()
  return (
    <button type="button" className={`cause-card ${on ? 'on' : ''}`} onClick={onPick} aria-pressed={on}>
      <span className="cause-head"><strong>{c.name}</strong><span className="pill">{c.confidence}%</span></span>
      <span className="tiny muted">{t(`pc_k_${c.kind}` as DictKey)}</span>
      {c.signs && <span className="small"><b>{t('pc_signs')}:</b> {c.signs}</span>}
      {c.check && <span className="small"><b>{t('pc_checkIt')}:</b> {c.check}</span>}
      {c.action && <span className="small"><b>{t('pc_action')}:</b> {c.action}</span>}
      <span className="tiny">{on ? `✓ ${t('pc_picked')}` : t('pc_pickThis')}</span>
    </button>
  )
}
