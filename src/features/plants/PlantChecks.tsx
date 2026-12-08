import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Section } from '../../components/ui'
import { useFarmId } from '../../farm/FarmProvider'
import { formatDateShort } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useFields } from '../../lib/queries'
import { supabase, type Tables } from '../../lib/supabase'

type Check = Tables<'plant_checks'>

export function usePlantChecks(fieldId?: string) {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['plant_checks', farmId, fieldId ?? 'all'],
    queryFn: async () => {
      let q = supabase.from('plant_checks').select('*').eq('farm_id', farmId).is('deleted_at', null)
      if (fieldId) q = q.eq('field_id', fieldId)
      const { data, error } = await q.order('date', { ascending: false }).limit(100)
      if (error) throw new Error(error.message)
      return data ?? []
    },
  })
}

function Thumb({ path }: { path?: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!path) return
    let gone = false
    void supabase.storage.from('plant-photos').createSignedUrl(path, 3600).then(({ data }) => { if (!gone && data) setUrl(data.signedUrl) })
    return () => { gone = true }
  }, [path])
  return url ? <img className="pc-thumb" src={url} alt="" /> : <span className="pc-thumb empty">🌿</span>
}

function CheckRow({ c, fieldName }: { c: Check; fieldName?: string }) {
  const { t, w, lang } = useI18n()
  const ai = c.ai as { causes?: { name: string; confidence: number }[] } | null
  const guess = ai?.causes?.[0]
  return (
    <li className="row pc-row">
      <Thumb path={c.photo_paths[0]} />
      <div className="grow">
        <strong>{c.diagnosis ?? (guess ? `${guess.name}?` : t('pc_unknown'))}</strong>
        {c.severity && <span className={`pill ${c.severity === 'bad' ? 'bad' : c.severity === 'medium' ? 'warn' : ''}`}> {t(`pc_sev_${c.severity}` as DictKey)}</span>}
        <div className="small muted">{formatDateShort(c.date, lang)}{fieldName ? ` · ${fieldName}` : ''}{c.crop ? ` · ${w(c.crop)}` : ''}{!c.confirmed && guess ? ` · ${t('pc_aiGuess').replace('{n}', String(guess.confidence))}` : ''}</div>
        {c.notes && <div className="small">{c.notes}</div>}
      </div>
    </li>
  )
}

/** Plant checks on one field (field page), newest first. */
export function PlantChecksCard({ fieldId }: { fieldId: string }) {
  const { t } = useI18n()
  const checks = usePlantChecks(fieldId)
  const list = checks.data ?? []
  return (
    <Section title={t('pc_cardTitle')}>
      {list.length === 0 ? <p className="small muted">{t('pc_noneField')}</p> : <ul className="list">{list.slice(0, 6).map((c) => <CheckRow key={c.id} c={c} />)}</ul>}
      <Link className="btn" to={`/plant-check?field=${fieldId}`}>🔍 {t('pc_title')}</Link>
    </Section>
  )
}

/** Every plant check on the farm. Route: /plant-check/history */
export function PlantChecksPage() {
  const { t } = useI18n()
  const checks = usePlantChecks()
  const fields = useFields()
  const name = new Map((fields.data ?? []).map((f) => [f.id, f.name]))
  const list = checks.data ?? []
  return (
    <div className="page stack">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>{t('pc_historyTitle')}</h1>
      <Link className="btn primary" to="/plant-check">🔍 {t('pc_title')}</Link>
      {list.length === 0 ? <p className="muted">{t('pc_none')}</p> : <section className="card"><ul className="list">{list.map((c) => <CheckRow key={c.id} c={c} fieldName={c.field_id ? name.get(c.field_id) : undefined} />)}</ul></section>}
    </div>
  )
}
