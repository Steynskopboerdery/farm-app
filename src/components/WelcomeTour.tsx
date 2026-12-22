import { useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useFarm } from '../farm/FarmProvider'
import { useI18n, type DictKey } from '../lib/i18n'
import { supabase } from '../lib/supabase'

/** Raise this when slides are added: people who saw an older tour then see only the new slides ("What's new"). */
const TOUR_VERSION = 14

const SLIDES: { emoji: string; title: DictKey; text: DictKey; ownerOnly?: boolean; since?: number }[] = [
  { emoji: '👋', title: 'tour1Title', text: 'tour1Text' },
  { emoji: '✅', title: 'tour_jobsTitle', text: 'tour_jobsText', since: 2 },
  { emoji: '➕', title: 'tour2Title', text: 'tour2Text' },
  { emoji: '🎤', title: 'tour_voiceTitle', text: 'tour_voiceText', since: 2 },
  { emoji: '📋', title: 'tour_tplTitle', text: 'tour_tplText', since: 6 },
  { emoji: '🌬️', title: 'tour_sprayTitle', text: 'tour_sprayText', since: 6 },
  { emoji: '🔍', title: 'tour_plantTitle', text: 'tour_plantText', since: 6 },
  { emoji: '🧪', title: 'tour_soilTitle', text: 'tour_soilText', since: 6, ownerOnly: true },
  { emoji: '🗺️', title: 'tour3Title', text: 'tour3Text' },
  { emoji: '✂️', title: 'tour_mapEditTitle', text: 'tour_mapEditText', since: 2, ownerOnly: true },
  { emoji: '🛰️', title: 'tour_satTitle', text: 'tour_satText', since: 3 },
  { emoji: '📈', title: 'tour_greenTitle', text: 'tour_greenText', since: 8 },
  { emoji: '✏️', title: 'tour_traceTitle', text: 'tour_traceText', since: 6, ownerOnly: true },
  { emoji: '🚰', title: 'tour_waterTitle', text: 'tour_waterText', since: 5 },
  { emoji: '💧', title: 'tour_geoTitle', text: 'tour_geoText', since: 4, ownerOnly: true },
  { emoji: '🌧️', title: 'tour4Title', text: 'tour4Text' },
  { emoji: '💬', title: 'tour5Title', text: 'tour5Text' },
  { emoji: '📒', title: 'tour6Title', text: 'tour6Text', ownerOnly: true },
  { emoji: '🧾', title: 'tour_receiptTitle', text: 'tour_receiptText', since: 2, ownerOnly: true },
  { emoji: '🧮', title: 'tour_taxTitle', text: 'tour_taxText', since: 9, ownerOnly: true },
  { emoji: '📖', title: 'tour_helpTitle', text: 'tour_helpText', since: 10 },
  { emoji: '📅', title: 'tour_tasksTitle', text: 'tour_tasksText', since: 11 },
  { emoji: '🗺️', title: 'tour_mapLookTitle', text: 'tour_mapLookText', since: 12 },
  { emoji: '🔮', title: 'tour_predTitle', text: 'tour_predText', since: 14 },
  { emoji: '🗓️', title: 'tour_calDayTitle', text: 'tour_calDayText', since: 13 },
  { emoji: '📝', title: 'tour_stockTitle', text: 'tour_stockText', since: 6, ownerOnly: true },
  { emoji: '📲', title: 'tour_inviteTitle', text: 'tour_inviteText', since: 6, ownerOnly: true },
  { emoji: '⚙️', title: 'tour_settingsTitle', text: 'tour_settingsText', since: 11 },
  { emoji: '📶', title: 'tour7Title', text: 'tour7Text' },
]

/** Which version of the tour this person last finished (0: never; 1: the first tour, before versions). */
function seenVersion(meta: Record<string, unknown> | undefined): number {
  if (!meta?.tour_seen) return 0
  return typeof meta.tour_version === 'number' ? meta.tour_version : 1
}

/** True until this person has seen the short explanation (remembered on their account, so once per person). */
// eslint-disable-next-line react-refresh/only-export-components
export function useTourNeeded() {
  const { session } = useAuth()
  return !!session && seenVersion(session.user.user_metadata) < TOUR_VERSION
}

/** A short explanation of the app, shown once to everyone after they first get into a farm (and from the Menu). */
export function WelcomeTour({ onClose, all = false }: { onClose: () => void; all?: boolean }) {
  const { t } = useI18n()
  const { session } = useAuth()
  const { farm, isOwner } = useFarm()
  // Someone who saw an older tour gets only what is new; first-timers (and the Menu button) get everything.
  const seen = all ? 0 : seenVersion(session?.user.user_metadata)
  const whatsNew = seen > 0
  const slides = SLIDES.filter((s) => (!s.ownerOnly || isOwner) && (!whatsNew || (s.since ?? 1) > seen))
  const [i, setI] = useState(0)
  const s = slides[i]
  const finish = () => {
    onClose()
    // Remember it on the account, so it doesn't show again on another phone either.
    void supabase.auth.updateUser({ data: { tour_seen: true, tour_version: TOUR_VERSION } })
  }
  return (
    <div className="sheet-backdrop tour">
      <div className="sheet tour-sheet" role="dialog" aria-modal="true" aria-label={t('tourLabel')}>
        {whatsNew && <p className="tour-new">{t('tour_whatsNew')}</p>}
        <div className="tour-emoji" aria-hidden>{s.emoji}</div>
        <h2>{t(s.title, { farm: farm?.name ?? '' })}</h2>
        <p>{t(s.text)}</p>
        <div className="setup-dots" aria-hidden>{slides.map((x, k) => <span key={x.title} className={k <= i ? 'on' : ''} />)}</div>
        <div className="btn-row">
          {i > 0 ? <button className="btn" onClick={() => setI(i - 1)}>‹ {t('back')}</button> : <button className="btn ghost" onClick={finish}>{t('tourSkip')}</button>}
          {i < slides.length - 1
            ? <button className="btn primary" onClick={() => setI(i + 1)}>{t('next')} ›</button>
            : <button className="btn primary" onClick={finish}>✓ {t('tourDone')}</button>}
        </div>
      </div>
    </div>
  )
}
