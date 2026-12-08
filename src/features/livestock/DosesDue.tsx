import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Section } from '../../components/ui'
import { useFarmId } from '../../farm/FarmProvider'
import { todayIso } from '../../lib/calc/dates'
import { dosesDue } from '../../lib/calc/doses'
import { formatDateShort } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useGroups } from '../../lib/queries'
import { supabase } from '../../lib/supabase'

/** Doses and vaccinations coming up in the next 30 days (or late), from the "next due" date on each record. */
export function DosesDue() {
  const { t, lang } = useI18n()
  const farmId = useFarmId()
  const groups = useGroups()
  const q = useQuery({
    queryKey: ['livestock-records', farmId, 'doses'],
    queryFn: async () => {
      const { data, error } = await supabase.from('animal_events').select('id, group_id, type, product, date, next_due')
        .eq('farm_id', farmId).in('type', ['vaccination', 'dosing']).is('deleted_at', null).order('date', { ascending: false }).limit(500)
      if (error) throw new Error(error.message)
      return data ?? []
    },
  })
  const name = new Map((groups.data ?? []).map((g) => [g.id, g.name]))
  const due = dosesDue(q.data ?? [], todayIso())
  return (
    <Section title={t('dose_title')}>
      {due.length === 0 ? <p className="muted small">{t('dose_none')}</p> : (
        <ul className="list">
          {due.map(({ event: e, days }) => (
            <li key={e.id}>
              <Link className="row link-row" to={`/livestock/group/${e.group_id}/event`}>
                <span className={`ev-dot ev-${e.type}`} aria-hidden="true" />
                <div className="grow">
                  <div><strong>{name.get(e.group_id!) ?? '–'}</strong> · {t(`ev_${e.type}` as DictKey)}{e.product ? ` (${e.product})` : ''}</div>
                  <div className="small muted">{formatDateShort(e.next_due!, lang)} · {t('dose_last').replace('{date}', formatDateShort(e.date, lang))}</div>
                </div>
                <span className={`pill ${days < 0 ? 'bad' : days <= 7 ? 'warn' : ''}`}>
                  {days < 0 ? t('dose_overdue').replace('{n}', String(-days)) : days === 0 ? t('dose_today') : t('dose_inDays').replace('{n}', String(days))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
