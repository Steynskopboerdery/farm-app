import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Section } from '../../components/ui'
import { formatDateShort } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { supabase } from '../../lib/supabase'

/** For the app admin: which screens each farm opens, how often and when last (screen names only). */
export function UsageSummary() {
  const { t, lang } = useI18n()
  const [days, setDays] = useState(30)
  const q = useQuery({
    queryKey: ['usage_summary', days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('usage_summary', { days })
      if (error) throw new Error(error.message)
      return data ?? []
    },
  })
  const farms = new Map<string, NonNullable<typeof q.data>>()
  for (const r of q.data ?? []) farms.set(r.farm_name ?? '–', [...(farms.get(r.farm_name ?? '–') ?? []), r])
  return (
    <Section title={t('use_title')}>
      <p className="small muted">{t('use_intro')}</p>
      <div className="segmented">
        {[7, 30, 90].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{t('use_days').replace('{n}', String(d))}</button>)}
      </div>
      {q.isLoading && <p className="muted">…</p>}
      {!q.isLoading && farms.size === 0 && <p className="muted">{t('use_none')}</p>}
      {[...farms.entries()].map(([farm, rows]) => (
        <details key={farm} className="card total-card" open={farms.size <= 2}>
          <summary><strong className="grow">{farm}</strong><span className="small muted">{t('use_opens').replace('{n}', String(rows.reduce((s, r) => s + Number(r.opens), 0)))}</span></summary>
          <ul className="list">
            {rows.map((r) => (
              <li key={r.screen + r.action} className="row">
                <div className="grow"><code>{r.screen}</code>{r.action !== 'view' && <span className="small muted"> · {r.action}</span>}
                  <div className="tiny muted">{t('use_people').replace('{n}', String(r.people))} · {t('use_last').replace('{date}', formatDateShort(r.last_used.slice(0, 10), lang))}</div></div>
                <strong>{r.opens}</strong>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </Section>
  )
}
