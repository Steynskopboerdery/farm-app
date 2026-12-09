import { useState } from 'react'
import { DateInput } from '../../components/DateInput'
import { useI18n } from '../../lib/i18n'
import { formatDateShort } from '../../lib/format'
import { clashes, freeHalf, nextFreeDay, tasksOn, type Half } from '../../lib/calc/taskDays'
import { useOpenTasks } from '../../lib/queries'
import { todayIso } from '../../lib/calc/dates'

/**
 * Date and time of day for a new task, with a yellow warning when that day already has a task:
 * move to the next free day, pick morning or afternoon, or keep both. Forms call `when.ready()` before saving.
 */
export function useTaskWhen(initialDate: string, opts: { excludeId?: string } = {}) {
  const open = useOpenTasks()
  const [date, setDate] = useState(initialDate)
  const [half, setHalf] = useState<Half | null>(null)
  const [keep, setKeep] = useState(false)
  const [nudge, setNudge] = useState(false)
  const all = open.data ?? []
  const others = date ? tasksOn(all, date, opts.excludeId) : []
  const clash = !!date && !keep && clashes(others, half)
  return {
    date, half, others, clash, nudge,
    setDate: (d: string) => { setDate(d); setKeep(false); setNudge(false) },
    setHalf: (h: Half | null) => { setHalf(h); setNudge(false) },
    keepBoth: () => { setKeep(true); setNudge(false) },
    next: date ? nextFreeDay(all, date, opts.excludeId) : '',
    free: freeHalf(others),
    /** True when it may be saved; otherwise the warning is highlighted. */
    ready: () => { if (clash) { setNudge(true); return false } return true },
    reset: (d: string) => { setDate(d); setHalf(null); setKeep(false); setNudge(false) },
  }
}
export type TaskWhenState = ReturnType<typeof useTaskWhen>

/** The date box, Any time / Morning / Afternoon, and the warning. `allowNoDate` adds the "No date" tick. */
export function TaskWhen({ when, allowNoDate, dateLabel }: { when: TaskWhenState; allowNoDate?: boolean; dateLabel?: string }) {
  const { t, lang } = useI18n()
  const [lastDate, setLastDate] = useState(when.date)
  const noDate = !when.date
  return (
    <div className="stack task-when">
      {allowNoDate && (
        <label className="check">
          <input type="checkbox" checked={noDate} onChange={(e) => {
            if (e.target.checked) { setLastDate(when.date); when.setDate('') } else when.setDate(lastDate || todayIso())
          }} /> {t('tk_noDate')}
        </label>
      )}
      {!noDate && (
        <>
          <label>{dateLabel ?? t('dueDate')}<DateInput value={when.date} onChange={(e) => when.setDate(e.target.value)} /></label>
          <div>
            <span className="small muted">{t('tk_when')}</span>
            <div className="segmented small-seg" role="group" aria-label={t('tk_when')}>
              {([null, 'morning', 'afternoon'] as const).map((h) => (
                <button key={h ?? 'any'} type="button" className={when.half === h ? 'on' : ''} aria-pressed={when.half === h}
                  onClick={() => when.setHalf(h)}>{t(h === 'morning' ? 'tk_morning' : h === 'afternoon' ? 'tk_afternoon' : 'tk_any')}</button>
              ))}
            </div>
          </div>
        </>
      )}
      {when.clash && (
        <div className={`notice clash-box ${when.nudge ? 'nudge' : ''}`} role="alert">
          <p className="clash-head">⚠ {when.others.length === 1 ? t('tk_clashOne', { date: formatDateShort(when.date, lang) }) : t('tk_clashMany', { n: when.others.length, date: formatDateShort(when.date, lang) })}</p>
          <ul className="clash-list">
            {when.others.map((o) => <li key={o.id}>{o.title}{o.time_of_day ? ` · ${t(o.time_of_day === 'morning' ? 'tk_morning' : 'tk_afternoon')}` : ''}</li>)}
          </ul>
          {when.half && when.others.some((o) => o.time_of_day === when.half) && <p>{t('tk_clashHalf', { half: t(when.half === 'morning' ? 'tk_morning' : 'tk_afternoon').toLowerCase() })}</p>}
          <p>{t('tk_clashAsk')}</p>
          <div className="btn-row">
            <button type="button" className="btn small primary" onClick={() => when.setDate(when.next)}>📅 {t('tk_moveTo', { date: formatDateShort(when.next, lang) })}</button>
            {when.free && when.free !== when.half && (
              <button type="button" className="btn small" onClick={() => when.setHalf(when.free)}>{t(when.free === 'morning' ? 'tk_morning' : 'tk_afternoon')}</button>
            )}
            <button type="button" className="btn small" onClick={when.keepBoth}>{t('tk_keep')}</button>
          </div>
          {when.nudge && <p className="small">{t('tk_clashFirst')}</p>}
        </div>
      )}
    </div>
  )
}

/** "Morning · " / "Afternoon · " in front of a task's date. */
export function halfLabel(t: (k: 'tk_morning' | 'tk_afternoon') => string, h: string | null) {
  return h === 'morning' ? `${t('tk_morning')} · ` : h === 'afternoon' ? `${t('tk_afternoon')} · ` : ''
}
