import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ErrorText, Loading, Section, textOrNull } from '../../components/ui'
import { VoiceTextarea } from '../../components/VoiceTextarea'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { todayIso } from '../../lib/calc/dates'
import { monthGrid } from '../../lib/calc/taskDays'
import { formatDate, formatDateShort } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { updateRow } from '../../lib/outbox'
import { useMembers, useOpenTasks } from '../../lib/queries'
import { supabase, type Tables } from '../../lib/supabase'
import { halfLabel, TaskWhen, useTaskWhen } from './TaskWhen'

/** Tasks and calendar: a month view of every open task, the ones without a date, and adding a task. */
export function TasksPage() {
  const { t, lang } = useI18n()
  const { can } = useFarm()
  const tasks = useOpenTasks()
  const today = todayIso()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState(today)
  const [adding, setAdding] = useState(false)

  if (tasks.isLoading) return <Loading />
  const all = tasks.data ?? []
  const byDay = new Map<string, Tables<'tasks'>[]>()
  for (const x of all) if (x.due_date) byDay.set(x.due_date, [...(byDay.get(x.due_date) ?? []), x])
  const undated = all.filter((x) => !x.due_date)
  const overdue = all.filter((x) => x.due_date && x.due_date < today)

  const [y, m] = month.split('-').map(Number)
  const weeks = monthGrid(y, m)
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1))
    setMonth(d.toISOString().slice(0, 7))
  }
  const monthName = new Intl.DateTimeFormat(lang === 'af' ? 'af-ZA' : 'en-ZA', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)))
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang === 'af' ? 'af-ZA' : 'en-ZA', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 5 + i))))
  const dayTasks = (byDay.get(day) ?? []).slice().sort((a, b) => order(a.time_of_day) - order(b.time_of_day))

  return (
    <div className="page stack tasks-page">
      <Link to="/" className="back">‹ {t('navHome')}</Link>
      <div className="row page-head">
        <h1 className="grow">📅 {t('tk_title')}</h1>
        {can('tasks') && !adding && <button className="btn primary" onClick={() => setAdding(true)}>+ {t('tk_add')}</button>}
      </div>
      <p className="small muted">{t('tk_help')}</p>

      {adding && <AddTask initialDate={day >= today ? day : today} onDone={() => setAdding(false)} />}

      {overdue.length > 0 && (
        <Section title={`⚠ ${t('tk_overdue')} (${overdue.length})`}>
          <TaskList tasks={overdue} showDate />
        </Section>
      )}

      <section className="card stack">
        <div className="row cal-head">
          <button className="btn small" aria-label={t('tk_prev')} onClick={() => shift(-1)}>‹</button>
          <h2 className="grow cal-month">{monthName}</h2>
          <button className="btn small" aria-label={t('tk_next')} onClick={() => shift(1)}>›</button>
        </div>
        {month !== today.slice(0, 7) && <button className="btn small cal-today" onClick={() => { setMonth(today.slice(0, 7)); setDay(today) }}>{t('tk_today')}</button>}
        <div className="cal-grid" role="grid">
          {weekdays.map((w, i) => <div key={i} className="cal-wd" aria-hidden>{w}</div>)}
          {weeks.flat().map((d, i) => {
            if (!d) return <div key={i} className="cal-cell empty" />
            const list = byDay.get(d) ?? []
            const cls = ['cal-cell', d === today ? 'today' : '', d === day ? 'sel' : '', list.length ? 'has' : '', d < today && list.length ? 'late' : ''].join(' ')
            return (
              <button key={d} type="button" className={cls} onClick={() => setDay(d)}
                aria-label={`${formatDate(d, lang)}: ${list.length}`} aria-pressed={d === day}>
                <span className="cal-num">{Number(d.slice(8))}</span>
                {list.length > 0 && <span className="cal-count">{list.length}</span>}
              </button>
            )
          })}
        </div>
        <div className="stack cal-day">
          <h3>{formatDate(day, lang)}</h3>
          {dayTasks.length === 0 ? <p className="small muted">{t('tk_dayNone')}</p> : <TaskList tasks={dayTasks} />}
        </div>
      </section>

      <Section title={`📝 ${t('tk_toDo')}`}>
        {undated.length === 0 ? <p className="small muted">{t('tk_toDoNone')}</p> : <TaskList tasks={undated} />}
      </Section>
    </div>
  )
}

const order = (h: string | null) => (h === 'morning' ? 0 : h === 'afternoon' ? 2 : 1)

/** Tick done, or ✕ clear (missed or not needed), like on Home. */
function TaskList({ tasks, showDate }: { tasks: Tables<'tasks'>[]; showDate?: boolean }) {
  const { t, lang } = useI18n()
  const { can } = useFarm()
  const qc = useQueryClient()
  const set = useMutation({
    networkMode: 'always',
    mutationFn: ({ id, status }: { id: string; status: 'done' | 'cancelled' }) => updateRow('tasks', id, { status, done_at: new Date().toISOString() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  })
  return (
    <>
      <ul className="list">
        {tasks.map((task) => (
          <li key={task.id} className="row job-line">
            <label className="row job-row grow">
              <input type="checkbox" className="job-tick" checked={false} disabled={set.isPending}
                onChange={() => set.mutate({ id: task.id, status: 'done' })} aria-label={t('home_tick', { job: task.title })} />
              <span className="grow">
                <span className="block">{task.title}</span>
                {(showDate || task.time_of_day || task.notes) && (
                  <span className="small muted">
                    {halfLabel(t, task.time_of_day)}{showDate ? formatDateShort(task.due_date, lang) : ''}
                    {task.notes ? `${showDate || task.time_of_day ? ' · ' : ''}${task.notes}` : ''}
                  </span>
                )}
              </span>
            </label>
            {can('tasks') && (
              <button type="button" className="job-clear" disabled={set.isPending} title={t('home_clear')}
                aria-label={`${t('home_clear')}: ${task.title}`} onClick={() => set.mutate({ id: task.id, status: 'cancelled' })}>✕</button>
            )}
          </li>
        ))}
      </ul>
      <ErrorText error={set.error} />
    </>
  )
}

function AddTask({ initialDate, onDone }: { initialDate: string; onDone: () => void }) {
  const { t } = useI18n()
  const { isOwner } = useFarm()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const members = useMembers()
  const when = useTaskWhen(initialDate)
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [assignee, setAssignee] = useState('')

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('tasks').insert({
        farm_id: farmId, type: 'general', title: title.trim(), notes: textOrNull(notes), due_date: when.date || null,
        time_of_day: when.date ? when.half : null, assigned_to: assignee || null,
      })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tasks'] }); onDone() },
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || !when.ready()) return
    add.mutate()
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>+ {t('tk_add')}</h2>
      <label>{t('tk_what')}<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <TaskWhen when={when} allowNoDate />
      {isOwner && (
        <label>{t('assignTo')}
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">{t('anyone')}</option>
            {(members.data ?? []).map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name || m.email}</option>)}
          </select>
        </label>
      )}
      <label>{t('tk_notes')}<VoiceTextarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <div className="btn-row">
        <button className="btn primary" disabled={add.isPending}>{t('save')}</button>
        <button type="button" className="btn" onClick={onDone}>{t('cancel')}</button>
      </div>
      <ErrorText error={add.error} />
    </form>
  )
}
