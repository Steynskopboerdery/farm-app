import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFarm } from '../../farm/FarmProvider'
import { formatDateShort, formatHa, formatNumber } from '../../lib/format'
import { todayIso } from '../../lib/calc/dates'
import { useI18n } from '../../lib/i18n'
import { useGroups, useOpenTasks } from '../../lib/queries'

type Kind = 'field' | 'camp'
interface PanelArea { kind: Kind; id: string; name: string; hectares: number | null; crop: string | null; grazing?: boolean; boundary: unknown }

/**
 * On a computer the map page gets this panel on the right: the fields and camps, open jobs and animals.
 * Clicking a field (or a job or animal group that belongs to one) shows it on the map. Hidden on phones.
 */
export function MapSidePanel({ areas, selected, onPick }: { areas: PanelArea[]; selected: { kind: Kind; id: string } | null; onPick: (kind: Kind, id: string) => void }) {
  const { t, w, lang } = useI18n()
  const { sees } = useFarm()
  const [tab, setTab] = useState<'fields' | 'jobs' | 'animals'>('fields')
  const [q, setQ] = useState('')
  const tasks = useOpenTasks()
  const groups = useGroups()
  const today = todayIso()
  const byKey = new Map(areas.map((a) => [`${a.kind}:${a.id}`, a]))
  const list = areas
    .filter((a) => !q || a.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, undefined, { numeric: true }) : a.kind === 'field' ? -1 : 1))
  type Tab = 'fields' | 'jobs' | 'animals'
  const tabs: [Tab, string][] = [['fields', t('map_tabFields')], ['jobs', t('tasksDue')], ...(sees('animals') ? [['animals', t('navAnimals')] as [Tab, string]] : [])]

  return (
    <aside className="map-panel" aria-label={t('map_panel')}>
      <div className="map-panel-tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'fields' && (
        <>
          <input className="map-panel-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('map_find')} aria-label={t('map_find')} />
          <ul className="map-panel-list">
            {list.map((a) => {
              const on = selected?.kind === a.kind && selected.id === a.id
              return (
                <li key={`${a.kind}:${a.id}`}>
                  <button type="button" className={on ? 'on' : ''} onClick={() => onPick(a.kind, a.id)} disabled={!a.boundary} title={a.boundary ? undefined : t('map_noOutline')}>
                    <span className="grow">
                      <span className="ellipsis block">{a.name}</span>
                      <span className="small muted">{a.kind === 'camp' ? t('camp') : a.grazing ? t('map_grazing') : a.crop ? w(a.crop) : t('noCrop')}{!a.boundary && ` · ${t('map_noOutline')}`}</span>
                    </span>
                    <span className="small nowrap">{formatHa(a.hectares, lang)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {tab === 'jobs' && (
        <ul className="map-panel-list">
          {(tasks.data ?? []).length === 0 && <li className="muted pad">{t('noTasks')}</li>}
          {(tasks.data ?? []).map((task) => {
            const area = task.field_id ? byKey.get(`field:${task.field_id}`) : task.camp_id ? byKey.get(`camp:${task.camp_id}`) : undefined
            const late = !!task.due_date && task.due_date < today
            const body = (
              <span className="grow">
                <span className="block">{task.title}</span>
                <span className={`small ${late ? 'warn-text' : 'muted'}`}>{late ? `${t('overdue')} · ` : ''}{formatDateShort(task.due_date, lang)}{area ? ` · ${area.name}` : ''}</span>
              </span>
            )
            return <li key={task.id}>{area?.boundary
              ? <button type="button" onClick={() => onPick(area.kind, area.id)}>{body}</button>
              : <div className="map-panel-row">{body}</div>}</li>
          })}
          <li><Link to="/" className="map-panel-more">{t('map_tickOnHome')} ›</Link></li>
        </ul>
      )}

      {tab === 'animals' && (
        <ul className="map-panel-list">
          {(groups.data ?? []).map((g) => {
            const area = g.field_id ? byKey.get(`field:${g.field_id}`) : g.camp_id ? byKey.get(`camp:${g.camp_id}`) : undefined
            const body = (
              <>
                <span className="grow">
                  <span className="block">{g.name}</span>
                  <span className="small muted">{area ? area.name : t('map_noPlace')}</span>
                </span>
                <strong className="nowrap">{formatNumber(g.quantity ?? 0, 0, lang)}</strong>
              </>
            )
            return <li key={g.id}>{area?.boundary
              ? <button type="button" onClick={() => onPick(area.kind, area.id)}>{body}</button>
              : <Link className="map-panel-row" to={`/livestock/group/${g.id}`}>{body}</Link>}</li>
          })}
        </ul>
      )}
    </aside>
  )
}
