import { useState } from 'react'
import { useI18n } from '../../lib/i18n'
import { supabase } from '../../lib/supabase'
import type { WaterPoint } from '../../lib/water'

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

/** Owner: give a tank or dam its own sensor key, so a level sensor can send readings by itself. */
export function SensorKey({ point, onChanged }: { point: WaterPoint; onChanged: () => void }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const key = point.sensor_token
  const url = `${location.origin}/api/water-reading`
  async function set(token: string | null) {
    setBusy(true); setErr('')
    const { error } = await supabase.from('water_points').update({ sensor_token: token }).eq('id', point.id)
    setBusy(false)
    if (error) setErr(error.message); else onChanged()
  }
  return (
    <details className="sensor-key">
      <summary>📡 {t('ws_title')}</summary>
      <p className="tiny muted">{t('ws_help')}</p>
      {key ? (
        <>
          <p className="small"><strong>{t('ws_send')}</strong></p>
          <code className="code-block">{`${url}?key=${key}&level=65`}</code>
          <p className="tiny muted">{t('ws_post')}</p>
          <code className="code-block">{`POST ${url}\n{"key":"${key}","level":65}`}</code>
          <p className="tiny muted">{t('ws_rules')}</p>
          <div className="btn-row wrap">
            <button className="btn small" onClick={() => void navigator.clipboard?.writeText(`${url}?key=${key}&level=`)}>{t('ws_copy')}</button>
            <button className="btn small" disabled={busy} onClick={() => confirm(t('ws_newAsk')) && void set(newKey())}>{t('ws_new')}</button>
            <button className="btn small danger" disabled={busy} onClick={() => confirm(t('ws_removeAsk')) && void set(null)}>{t('ws_remove')}</button>
          </div>
        </>
      ) : <button className="btn small" disabled={busy} onClick={() => void set(newKey())}>{t('ws_make')}</button>}
      {err && <p className="error tiny">{err}</p>}
    </details>
  )
}
