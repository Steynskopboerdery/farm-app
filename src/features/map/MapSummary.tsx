import { useState } from 'react'
import { useFarm } from '../../farm/FarmProvider'
import type { Boundary } from '../../lib/calc/area'
import { farmHealth } from '../../lib/calc/farmHealth'
import { cropColour } from '../../lib/crops'
import { formatDate, formatHa } from '../../lib/format'
import { useI18n } from '../../lib/i18n'

interface Area { kind: 'field' | 'camp'; id: string; hectares: number | null; boundary: Boundary | null; crop: string | null; grazing?: boolean }

const HEALTH_COLOURS = { weak: '#e8893a', watch: '#f2d43a', good: '#7fd35a', bare: '#8b8f86' } as const

/** The glass card at the bottom of the map: the farm at a glance (fields, hectares, crops) and a crop health bar. */
export function MapSummary({ areas, greens }: { areas: Area[]; greens: Map<string, { date: string; ndvi: number }> | undefined }) {
  const { t, w, lang } = useI18n()
  const { farm } = useFarm()
  const [open, setOpen] = useState(() => localStorage.getItem('farm.mapSummary') !== 'closed')
  const toggle = () => { setOpen(!open); localStorage.setItem('farm.mapSummary', open ? 'closed' : 'open') }

  const fields = areas.filter((a) => a.kind === 'field')
  const camps = areas.filter((a) => a.kind === 'camp').length
  const planted = fields.filter((f) => f.crop && !f.grazing).reduce((s, f) => s + (f.hectares ?? 0), 0)
  const crops = new Map<string, number>()
  for (const f of fields) {
    const key = f.grazing ? '__grazing' : f.crop?.toLowerCase()
    if (key) crops.set(key, (crops.get(key) ?? 0) + (f.hectares ?? 0))
  }
  const health = farmHealth(fields.filter((f) => !f.grazing).map((f) => ({ hectares: f.hectares, ndvi: greens?.get(f.id)?.ndvi ?? null })))
  const newest = greens ? [...greens.values()].reduce((m, v) => (v.date > m ? v.date : m), '') : ''
  const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x)
  if (!fields.length && !camps) return null

  return (
    <div className="map-summary">
      <button type="button" className="ms-head" onClick={toggle} aria-expanded={open} aria-label={open ? t('map_hide') : t('map_show')}>
        <b>{farm?.name}</b>
        <span className="ms-muted">
          {' · '}{t('map_sumFields', { n: fields.length })}
          {planted > 0 && <> · {t('map_sumPlanted', { ha: formatHa(planted, lang) })}</>}
          {camps > 0 && <> · {t('map_sumCamps', { n: camps })}</>}
        </span>
        <span className="ms-chev" aria-hidden>{open ? '▾' : '▴'}</span>
      </button>
      {open && (
        <>
          {crops.size > 0 && (
            <div className="ms-chips">
              {[...crops.entries()].sort((a, b) => b[1] - a[1]).map(([c, ha]) => (
                <span key={c} className="ms-chip">
                  <i style={{ background: c === '__grazing' ? '#3ddc84' : cropColour(c) }} />
                  {c === '__grazing' ? t('map_grazing') : cap(w(c))} {formatHa(ha, lang)}
                </span>
              ))}
            </div>
          )}
          {health.ha > 0 && (
            <div className="ms-health">
              <div className="ms-health-head"><b>{t('map_health')}</b> <span className="ms-muted">· {t('map_healthDate', { date: formatDate(newest, lang) })}</span></div>
              <HealthBar health={health} />
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** The coloured bar and its key: share of the hectares that is weak, to watch, good or bare. */
export function HealthBar({ health }: { health: ReturnType<typeof farmHealth> }) {
  const { t } = useI18n()
  const keys = (['weak', 'watch', 'good', 'bare'] as const).filter((k) => health[k] > 0)
  return (
    <>
      <div className="ms-bar" role="img" aria-label={keys.map((k) => `${t(`map_h_${k}`)} ${Math.round(health[k] * 100)}%`).join(', ')}>
        {keys.map((k) => <span key={k} style={{ width: `${health[k] * 100}%`, background: HEALTH_COLOURS[k] }} />)}
      </div>
      <div className="ms-legend">
        {keys.map((k) => <span key={k}><i style={{ background: HEALTH_COLOURS[k] }} />{t(`map_h_${k}`)} {Math.round(health[k] * 100)}%</span>)}
      </div>
    </>
  )
}
