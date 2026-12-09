import { Link, useNavigate } from 'react-router-dom'
import { useFarm } from '../../farm/FarmProvider'
import { useI18n } from '../../lib/i18n'
import { visibleGroups } from '../../lib/nav'
import { useAuth } from '../../auth/AuthProvider'
import { SignOutButton } from '../../components/SignOutButton'
import { WelcomeTour } from '../../components/WelcomeTour'
import { useState } from 'react'
import { useIsAppAdmin } from '../../lib/feedback'

export function MenuPage() {
  const { t } = useI18n()
  const { isOwner, sees, realRole, previewingWorker, setPreviewWorker } = useFarm()
  const { session } = useAuth()
  const navigate = useNavigate()
  const [tour, setTour] = useState(false)
  const admin = useIsAppAdmin()
  return (
    <div className="page stack">
      <h1>{t('menu')}</h1>
      <Link to="/help" className="card row link-row help-banner">
        <span className="help-emoji" aria-hidden="true">📖</span>
        <span className="grow"><strong>{t('help_menu')}</strong><span className="block small muted">{t('help_menuText')}</span></span>
        <span className="chev">›</span>
      </Link>
      {visibleGroups({ isOwner, isAdmin: admin.data === true, sees, skip: ['/', '/map', '/land', '/livestock'] }).map((g) => (
        <section key={g.title} className="stack-sm">
          <h2 className="menu-group">{t(g.title)}</h2>
          <div className="menu-grid">
            {g.items.map((tile) => (
              <Link key={tile.to} to={tile.to} className="menu-tile">
                <span className="menu-emoji" aria-hidden="true">{tile.emoji}</span>
                <span>{t(tile.label)}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <section className="card row account-row">
        <span className="grow"><span className="small muted">{t('loggedInAs')}</span><br /><strong>{session?.user.email}</strong></span>
        <SignOutButton className="btn small" />
      </section>
      <button className="btn" onClick={() => setTour(true)}>❓ {t('tourAgain')}</button>
      {tour && <WelcomeTour all onClose={() => setTour(false)} />}
      {realRole === 'owner' && (
        previewingWorker
          ? <button className="btn lime" onClick={() => setPreviewWorker(false)}>{t('backToOwner')}</button>
          : <button className="btn" onClick={() => { setPreviewWorker(true); navigate('/') }}>👁 {t('viewAsWorker')}</button>
      )}
    </div>
  )
}
