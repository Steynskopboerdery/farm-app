import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useFarm } from '../farm/FarmProvider'
import { HARDEST, type Hardest } from '../lib/feedback'
import { useI18n, type DictKey } from '../lib/i18n'
import { supabase } from '../lib/supabase'

/**
 * The short "Help us improve" questionnaire: 3 quick steps, can be closed at any moment (nothing is saved
 * then). The answers are saved with the person's name and phone number so they can be phoned for a follow-up.
 */
export function FeedbackSurvey({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n()
  const { session } = useAuth()
  const { farm, realRole } = useFarm()
  const userId = session?.user.id
  const [step, setStep] = useState(0)
  const [rating, setRating] = useState<number | null>(null)
  const [hardest, setHardest] = useState<Hardest | null>(null)
  const [comment, setComment] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle')

  // Fill in the name and phone from last time, or from their staff record.
  useEffect(() => {
    if (!userId || !farm) return
    let gone = false
    void (async () => {
      const last = await supabase.from('app_feedback').select('name, phone').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle()
      const staff = await supabase.from('staff').select('full_name, phone').eq('farm_id', farm.id).eq('user_id', userId).is('deleted_at', null).limit(1).maybeSingle()
      if (gone) return
      const meta = session?.user.user_metadata as { full_name?: string } | undefined
      setName((n) => n || last.data?.name || staff.data?.full_name || meta?.full_name || '')
      setPhone((p) => p || last.data?.phone || staff.data?.phone || '')
    })()
    return () => { gone = true }
  }, [userId, farm, session])

  const send = async () => {
    if (!farm || !userId) return
    setState('sending')
    const { error } = await supabase.from('app_feedback').insert({
      farm_id: farm.id, user_id: userId, name: name.trim() || null, phone: phone.trim() || null,
      email: session?.user.email ?? null, role: realRole, rating, hardest, comment: comment.trim() || null, language: lang,
    })
    setState(error ? 'failed' : 'done')
    if (!error) setTimeout(onClose, 1800)
  }

  return (
    <div className="sheet-backdrop">
      <div className="sheet fb-sheet" role="dialog" aria-modal="true" aria-label={t('fb_title')}>
        <div className="row fb-head">
          <strong className="grow">{t('fb_title')} <span className="muted small">· {t('fb_step', { n: Math.min(step + 1, 3) })}</span></strong>
          <button type="button" className="fb-x" onClick={onClose} aria-label={t('fb_close')}>✕</button>
        </div>

        {state === 'done' ? <p className="notice good">🙏 {t('fb_thanks')}</p> : step === 0 ? (
          <>
            <h2>{t('fb_q1')}</h2>
            <div className="fb-stars" role="radiogroup" aria-label={t('fb_q1')}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t('fb_star', { n })}
                  className={rating !== null && n <= rating ? 'on' : ''} onClick={() => { setRating(n); setStep(1) }}>★</button>
              ))}
            </div>
          </>
        ) : step === 1 ? (
          <>
            <h2>{t('fb_q2')}</h2>
            <div className="fb-options">
              {HARDEST.map((h) => (
                <button key={h} type="button" className={`chip ${hardest === h ? 'on' : ''}`} onClick={() => { setHardest(h); setStep(2) }}>
                  {t(`fb_hard_${h}` as DictKey)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2>{t('fb_q3')}</h2>
            <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('fb_commentHint')} />
            <label className="stack-sm"><span className="small">{t('fb_name')}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label className="stack-sm"><span className="small">{t('fb_phone')}</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" /></label>
            {state === 'failed' && <p className="notice">{t('fb_failed')}</p>}
          </>
        )}

        {state !== 'done' && (
          <div className="btn-row">
            {step === 0 ? <button type="button" className="btn ghost" onClick={onClose}>{t('fb_skip')}</button>
              : <button type="button" className="btn" onClick={() => setStep(step - 1)}>‹ {t('back')}</button>}
            {step < 2
              ? <button type="button" className="btn primary" onClick={() => setStep(step + 1)}>{t('next')} ›</button>
              : <button type="button" className="btn primary" disabled={state === 'sending'} onClick={send}>✓ {t('fb_send')}</button>}
          </div>
        )}
      </div>
    </div>
  )
}
