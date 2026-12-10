import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Section } from '../../components/ui'
import { addDays, todayIso } from '../../lib/calc/dates'
import { daysUntil } from '../../lib/calc/livestock'
import { monthGrid } from '../../lib/calc/taskDays'
import { formatDate, formatDateShort } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useGroupTasks } from '../../lib/livestock'
import { useBreedingPlans, useGroups, useShearingPlans } from '../../lib/queries'

export interface CalItem {
  key: string
  kind: 'joining' | 'lambing' | 'calving' | 'shearing' | 'task'
  start: string
  end: string | null
  title: string
  groupId: string | null
}

/** Joining, lambing / calving windows, shearing and animal reminders from today to a year ahead. */
export function useLivestockCalendar(): CalItem[] {
  const breeding = useBreedingPlans()
  const shearing = useShearingPlans()
  const tasks = useGroupTasks()
  const groups = useGroups()
  const today = todayIso()
  const horizon = addDays(today, 366)
  const groupName = new Map((groups.data ?? []).map((g) => [g.id, g.name]))

  const items: CalItem[] = []
  for (const b of breeding.data ?? []) {
    const name = b.group?.name ?? ''
    items.push({ key: `${b.id}-j`, kind: 'joining', start: b.joining_start_date, end: b.joining_end_date, title: name, groupId: b.group_id })
    if (b.expected_birth_start) {
      items.push({ key: `${b.id}-b`, kind: b.group?.species === 'cattle' ? 'calving' : 'lambing', start: b.expected_birth_start, end: b.expected_birth_end, title: name, groupId: b.group_id })
    }
  }
  for (const s of shearing.data ?? []) {
    items.push({ key: s.id, kind: 'shearing', start: s.planned_date, end: null, title: s.group?.name ?? '', groupId: s.group_id })
  }
  for (const task of tasks.data ?? []) {
    if (task.due_date) items.push({ key: task.id, kind: 'task', start: task.due_date, end: null, title: `${task.title}${task.group_id && groupName.get(task.group_id) ? ` · ${groupName.get(task.group_id)}` : ''}`, groupId: task.group_id })
  }
  return items
    .filter((i) => (i.end ?? i.start) >= today && i.start <= horizon)
    .sort((a, b) => a.start.localeCompare(b.start))
}

/** "in 12 days" / "now" / "today" for a window or a single date. */
export function countdown(t: (k: DictKey, v?: Record<string, string | number>) => string, today: string, start: string, end: string | null) {
  const n = daysUntil(today, start)
  if (n === 1) return t('tomorrow').toLowerCase()
  if (n > 0) return t('inDays', { n })
  if (n === 0) return t('isToday')
  return end && end >= today ? t('nowRunning') : t('daysAgo', { n: -n })
}

export function LivestockCalendar() {
  const { t, lang } = useI18n()
  const items = useLivestockCalendar()
  const today = todayIso()
  const horizon = addDays(today, 366)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState(today)
  const [open, setOpen] = useState(false)
  const loc = lang === 'af' ? 'af-ZA' : 'en-ZA'

  const [y, m] = month.split('-').map(Number)
  const weeks = monthGrid(y, m)
  const canBack = month > today.slice(0, 7)
  const canFwd = month < horizon.slice(0, 7)
  const shift = (n: number) => setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7))
  const monthName = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)))
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 5 + i))))
  // Everything happening on a day: single-day items on it, and windows (joining, lambing) that run over it.
  const on = (d: string) => items.filter((i) => (i.end && i.end !== i.start ? i.start <= d && d <= i.end : i.start === d))
  const starts = (d: string) => items.filter((i) => i.start === d || (i.end && i.end !== i.start && d === `${month}-01` && i.start < d && d <= i.end))
  const label = (i: CalItem) => `${t(`cal_${i.kind}` as DictKey)} · ${i.title}`
  const range = (i: CalItem) => `${formatDateShort(i.start, lang)}${i.end && i.end !== i.start ? ` – ${formatDateShort(i.end, lang)}` : ''}`
  const dayList = on(day)

  const DayItems = ({ list }: { list: CalItem[] }) => (
    <ul className="cal-pop-list">
      {list.map((i) => (
        <li key={i.key} className={`lc-${i.kind}`}>
          <Link to={i.groupId ? `/livestock/group/${i.groupId}` : '/livestock'} className="lc-link">
            <span className="block">{label(i)}</span>
            <span className="small muted">{range(i)} · {countdown(t, today, i.start, i.end)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )

  return (
    <Section title={t('calendarTitle')}>
      {items.length === 0 ? <p className="muted">{t('nothingPlanned')}</p> : (
        <div className="stack lc-cal">
          <div className="row cal-head">
            <button className="btn small" aria-label={t('tk_prev')} disabled={!canBack} onClick={() => shift(-1)}>‹</button>
            <h3 className="grow cal-month">{monthName}</h3>
            <button className="btn small" aria-label={t('tk_next')} disabled={!canFwd} onClick={() => shift(1)}>›</button>
          </div>
          {month !== today.slice(0, 7) && <button className="btn small cal-today" onClick={() => { setMonth(today.slice(0, 7)); setDay(today) }}>{t('tk_today')}</button>}
          <div className="lc-legend tiny">
            {(['joining', 'lambing', 'calving', 'shearing', 'task'] as const).filter((k) => items.some((i) => i.kind === k)).map((k) => (
              <span key={k}><i className={`cal-dot cal-${k}`} /> {t(`cal_${k}` as DictKey)}</span>
            ))}
          </div>
          <div className="cal-grid" role="grid">
            {weekdays.map((w, i) => <div key={i} className="cal-wd" aria-hidden>{w}</div>)}
            {weeks.flat().map((d, i) => {
              if (!d) return <div key={i} className="cal-cell empty" />
              const all = on(d)
              const shown = starts(d)
              const bands = [...new Set(all.filter((x) => x.end && x.end !== x.start).map((x) => x.kind))]
              const singles = all.filter((x) => !(x.end && x.end !== x.start))
              const cls = ['cal-cell', d === today ? 'today' : '', d === day ? 'sel' : '', singles.length || shown.length ? 'has' : '', d < today ? 'past' : ''].join(' ')
              const col = i % 7
              return (
                <div key={d} className={cls}>
                  <button type="button" className="cal-btn" onClick={() => { setDay(d); setOpen(d === day ? !open : true) }}
                    aria-label={`${formatDate(d, lang)}: ${all.length}`} aria-pressed={d === day} aria-expanded={d === day && open}>
                    <span className="cal-num">{Number(d.slice(8))}</span>
                    {singles.length > 0 && <span className="cal-count">{singles.length}</span>}
                    {shown.length + singles.filter((x) => !shown.includes(x)).length > 0 && (
                      <span className="cal-items">
                        {[...shown, ...singles.filter((x) => !shown.includes(x))].slice(0, 3).map((x) => (
                          <span key={x.key} className={`cal-item lc-${x.kind}`}>{label(x)}</span>
                        ))}
                        {shown.length + singles.filter((x) => !shown.includes(x)).length > 3 && (
                          <span className="cal-more">{t('tk_moreN', { n: shown.length + singles.filter((x) => !shown.includes(x)).length - 3 })}</span>
                        )}
                      </span>
                    )}
                    {bands.length > 0 && <span className="lc-bands">{bands.map((k) => <i key={k} className={`cal-${k}`} />)}</span>}
                  </button>
                  {d === day && open && (
                    <div className={`cal-pop ${col >= 4 ? 'right' : ''}`} role="dialog" aria-label={formatDate(d, lang)}>
                      <div className="row cal-pop-head">
                        <b className="grow">{formatDate(d, lang)}</b>
                        <button type="button" className="job-clear" aria-label={t('tk_close')} onClick={() => setOpen(false)}>✕</button>
                      </div>
                      {all.length === 0 ? <p className="small muted">{t('tk_dayNone')}</p> : <DayItems list={all} />}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="stack cal-day">
            <h3>{formatDate(day, lang)}</h3>
            {dayList.length === 0 ? <p className="small muted">{t('tk_dayNone')}</p> : <DayItems list={dayList} />}
          </div>
        </div>
      )}
    </Section>
  )
}
