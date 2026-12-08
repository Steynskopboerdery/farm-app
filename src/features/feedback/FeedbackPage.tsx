import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { FeedbackSurvey } from '../../components/FeedbackSurvey'
import { feedbackCsv, useIsAppAdmin, whatsappNumber, type FeedbackRow } from '../../lib/feedback'
import { useI18n, type DictKey } from '../../lib/i18n'
import { downloadText } from '../../lib/payroll'
import { supabase } from '../../lib/supabase'
import { UsageSummary } from './UsageSummary'

/** Menu → Feedback (only for the app's admin, Nicholas): every answer from every farm, grouped per person. */
export function FeedbackPage() {
  const { t, lang } = useI18n()
  const admin = useIsAppAdmin()
  const [trying, setTrying] = useState(false)
  const answers = useQuery({
    queryKey: ['app_feedback'],
    enabled: admin.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.from('app_feedback')
        .select('id, user_id, created_at, name, phone, email, role, rating, hardest, comment, farm:farms(name)')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as (FeedbackRow & { id: string; user_id: string })[]
    },
  })

  if (admin.isLoading) return <div className="page"><p className="muted">…</p></div>
  if (admin.data !== true) return <Navigate to="/menu" replace />

  const rows = answers.data ?? []
  const people = new Map<string, typeof rows>()
  for (const r of rows) people.set(r.user_id, [...(people.get(r.user_id) ?? []), r])
  const rated = rows.filter((r) => r.rating)
  const avg = rated.length ? (rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length).toFixed(1) : null
  const date = (iso: string) => new Date(iso).toLocaleDateString(lang === 'af' ? 'af-ZA' : 'en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="page stack">
      <h1>{t('fb_menu')}</h1>
      <p className="muted">{t('fb_pageIntro')}</p>
      <UsageSummary />
      {rows.length > 0 && (
        <div className="row">
          <span className="grow small">{t('fb_people', { n: people.size, m: rows.length })}{avg && <> · {t('fb_average', { avg })}</>}</span>
          <button className="btn small" onClick={() => downloadText(`farmplans-feedback-${new Date().toISOString().slice(0, 10)}.csv`, feedbackCsv(rows))}>{t('fb_download')}</button>
        </div>
      )}
      {answers.isLoading && <p className="muted">…</p>}
      {!answers.isLoading && rows.length === 0 && <p className="notice">{t('fb_none')}</p>}
      {[...people.values()].map((list) => {
        const p = list[0]
        const wa = p.phone ? whatsappNumber(p.phone) : null
        return (
          <section key={list[0].user_id} className="card">
            <div>
              <strong>{p.name || p.email || '?'}</strong>
              <div className="small muted">{[p.farm?.name, p.role, p.email].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="btn-row">
              {p.phone ? <>
                <a className="btn small" href={`tel:${p.phone.replace(/\s/g, '')}`}>{t('fb_call')} {p.phone}</a>
                {wa && <a className="btn small" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">{t('fb_whatsapp')}</a>}
              </> : <span className="small muted">{t('fb_noPhone')}</span>}
              {p.email && <a className="btn small" href={`mailto:${p.email}`}>{t('fb_email')}</a>}
            </div>
            {list.map((r) => (
              <div key={r.id} className="fb-answer">
                <div className="small muted">{date(r.created_at)}</div>
                <div>
                  {r.rating ? <span className="stars" aria-label={t('fb_star', { n: r.rating })}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span> : null}
                  {r.hardest && <span className="small"> · {t('fb_hardest')}: <strong>{t(`fb_hard_${r.hardest}` as DictKey)}</strong></span>}
                </div>
                {r.comment && <blockquote>{r.comment}</blockquote>}
              </div>
            ))}
          </section>
        )
      })}
      <button className="btn ghost" onClick={() => setTrying(true)}>👀 {t('fb_try')}</button>
      {trying && <FeedbackSurvey onClose={() => { setTrying(false); void answers.refetch() }} />}
    </div>
  )
}
