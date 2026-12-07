import { NavLink } from 'react-router-dom'
import { useFarm } from '../farm/FarmProvider'
import { useIsAppAdmin } from '../lib/feedback'
import { useI18n } from '../lib/i18n'
import { visibleGroups } from '../lib/nav'
import { useUnread } from '../lib/team'

/** The side menu on a computer screen (hidden on phones, which keep the bottom bar and the Menu page). */
export function Sidebar({ onAdd }: { onAdd: () => void }) {
  const { t } = useI18n()
  const { farm, isOwner, sees } = useFarm()
  const admin = useIsAppAdmin()
  const unread = useUnread()
  const groups = visibleGroups({ isOwner, isAdmin: admin.data === true, sees })
  return (
    <aside className="sidebar" aria-label={t('menu')}>
      <NavLink to="/farms" className="side-farm" title={t('switchFarm')}>
        <img src="/icon.svg" alt="" width={32} height={32} />
        <span className="grow ellipsis">{farm?.name ?? t('appName')}</span>
        <span aria-hidden="true">▾</span>
      </NavLink>
      <button type="button" className="btn lime side-add" onClick={onAdd}>+ {t('nav_add')}</button>
      <nav className="side-nav">
        {groups.map((g) => (
          <div key={g.title} className="side-group">
            <div className="side-title">{t(g.title)}</div>
            {g.items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.to === '/'} className="side-link">
                <span aria-hidden="true">{i.emoji}</span>
                <span className="grow">{t(i.label)}</span>
                {i.to === '/chat' && unread.total > 0 && <span className="unread static">{unread.total}</span>}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="side-group">
          <NavLink to="/menu" className="side-link"><span aria-hidden="true">👤</span><span className="grow">{t('nav_account')}</span></NavLink>
        </div>
      </nav>
    </aside>
  )
}
