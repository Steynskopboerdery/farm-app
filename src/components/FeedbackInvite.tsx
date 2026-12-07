import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useIsAppAdmin } from '../lib/feedback'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { FeedbackSurvey } from './FeedbackSurvey'

const hideKey = (uid: string) => `farm.fbInvite.hide.${uid}`

/** A card on Home asking people who haven't answered yet to fill in the short questionnaire. */
export function FeedbackInvite() {
  const { t } = useI18n()
  const { session } = useAuth()
  const uid = session?.user.id
  const admin = useIsAppAdmin(!!uid)
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(() => { try { return !!uid && localStorage.getItem(hideKey(uid)) === '1' } catch { return false } })
  const answered = useQuery({
    queryKey: ['app_feedback', 'mine', uid],
    enabled: !!uid && admin.data === false && !hidden,
    queryFn: async () => {
      const { count, error } = await supabase.from('app_feedback').select('id', { count: 'exact', head: true }).eq('user_id', uid!)
      if (error) throw error
      return (count ?? 0) > 0
    },
  })
  const hide = () => { try { localStorage.setItem(hideKey(uid!), '1') } catch { /* private mode */ } setHidden(true) }
  if (!uid || hidden || admin.data !== false || answered.data !== false) return null
  return (
    <section className="card fb-invite">
      <div className="row">
        <span className="fb-invite-icon" aria-hidden="true">💡</span>
        <div className="grow"><strong>{t('fb_inviteTitle')}</strong><div className="small">{t('fb_inviteText')}</div></div>
        <button type="button" className="fb-x" onClick={hide} aria-label={t('fb_close')}>✕</button>
      </div>
      <button type="button" className="btn primary" onClick={() => setOpen(true)}>{t('fb_inviteGo')}</button>
      {open && <FeedbackSurvey onClose={() => { setOpen(false); void answered.refetch() }} />}
    </section>
  )
}
