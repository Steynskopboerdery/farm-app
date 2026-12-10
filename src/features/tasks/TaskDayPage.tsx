import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Loading } from '../../components/ui'
import { useFarm } from '../../farm/FarmProvider'
import { todayIso } from '../../lib/calc/dates'
import { formatDate } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { useOpenTasks } from '../../lib/queries'
import { AddTask, order, TaskList } from './TasksPage'

/** One day of the tasks calendar: every task in full, tick or clear, step to the day before or after, add a task. */
export function TaskDayPage() {
  const { t, lang } = useI18n()
  const { can } = useFarm()
  const { date = todayIso() } = useParams()
  const navigate = useNavigate()
  const tasks = useOpenTasks()
  const [adding, setAdding] = useState(false)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return <p className="page">{t('tk_dayNone')}</p>
  if (tasks.isLoading) return <Loading />
  const list = (tasks.data ?? []).filter((x) => x.due_date === date).sort((a, b) => order(a.time_of_day) - order(b.time_of_day))
  const step = (n: number) => navigate(`/tasks/${new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10)}`, { replace: true })
  const weekday = new Intl.DateTimeFormat(lang === 'af' ? 'af-ZA' : 'en-ZA', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))

  return (
    <div className="page stack task-day-page">
      <Link to="/tasks" className="back">‹ {t('tk_backCal')}</Link>
      <div className="row day-head">
        <button className="btn small" aria-label={t('tk_prevDay')} onClick={() => step(-1)}>‹</button>
        <div className="grow day-title">
          <span className="small muted">{weekday}{date === todayIso() ? ` · ${t('tk_today')}` : ''}</span>
          <h1>{formatDate(date, lang)}</h1>
        </div>
        <button className="btn small" aria-label={t('tk_nextDay')} onClick={() => step(1)}>›</button>
      </div>
      {can('tasks') && !adding && <button className="btn primary" onClick={() => setAdding(true)}>+ {t('tk_addDay')}</button>}
      {adding && <AddTask initialDate={date} onDone={() => setAdding(false)} />}
      <section className="card stack">
        {list.length === 0 ? <p className="small muted">{t('tk_dayNone')}</p> : <TaskList tasks={list} />}
      </section>
    </div>
  )
}
