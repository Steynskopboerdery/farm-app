import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useFarm } from '../../farm/FarmProvider'
import { useI18n } from '../../lib/i18n'
import { GUIDES, HELP_GROUPS, type Guide, type Words } from './guides'

/** Guides this person may see: money ones only for owners, and only areas the owner switched on for them. */
function useMyGuides() {
  const { isOwner, sees } = useFarm()
  return useMemo(() => GUIDES.filter((g) => (!g.ownerOnly || isOwner) && (!g.area || sees(g.area))), [isOwner, sees])
}

const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Menu → How to use: search, and every group with all its guides listed so people can just scroll and tap. */
export function HelpPage() {
  const { t, lang } = useI18n()
  const { isOwner } = useFarm()
  const guides = useMyGuides()
  const [q, setQ] = useState('')
  const say = (x: Words) => x[lang]
  const found = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean)
    if (!words.length) return null
    return guides.filter((g) => {
      const text = norm([g.title.en, g.title.af, g.summary.en, g.summary.af, g.keywords ?? '', ...g.steps.flatMap((s) => [s.en, s.af])].join(' '))
      return words.every((x) => text.includes(x))
    })
  }, [q, guides])

  return (
    <div className="page stack">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>📖 {t('help_title')}</h1>
      <p className="muted">{t('help_intro')}</p>
      <input className="help-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('help_search')} aria-label={t('help_search')} />

      {found ? (
        <section className="card">
          <h2>{t('help_found', { n: found.length })}</h2>
          {found.length === 0 ? <p className="muted">{t('help_none')}</p> : <GuideList guides={found} />}
        </section>
      ) : (
        <>
          <section className="card stack-sm">
            <h2>🧭 {t('help_wayTitle')}</h2>
            <p className="small">📱 {t('help_wayPhone')}</p>
            <p className="small">💻 {t('help_wayComputer')}</p>
            <nav className="help-jump" aria-label={t('help_groups')}>
              {HELP_GROUPS.filter((g) => guides.some((x) => x.group === g.id)).map((g) => (
                <a key={g.id} href={`#help-${g.id}`} className="chip">{g.emoji} {say(g.title)}</a>
              ))}
            </nav>
          </section>
          {HELP_GROUPS.map((grp) => {
            const list = guides.filter((x) => x.group === grp.id)
            if (!list.length) return null
            return (
              <section key={grp.id} id={`help-${grp.id}`} className="card help-group">
                <h2>{grp.emoji} {say(grp.title)}{grp.ownerOnly && isOwner && <span className="small muted"> · {t('help_owners')}</span>}</h2>
                <p className="small muted">{say(grp.about)}</p>
                <GuideList guides={list} />
              </section>
            )
          })}
          <p className="small muted">{t('help_tour')}</p>
        </>
      )}
    </div>
  )
}

function GuideList({ guides }: { guides: Guide[] }) {
  const { lang } = useI18n()
  return (
    <ul className="list">
      {guides.map((g) => (
        <li key={g.id}>
          <Link className="row link-row help-row" to={`/help/${g.id}`}>
            <span className="help-emoji" aria-hidden="true">{g.emoji}</span>
            <span className="grow"><strong>{g.title[lang]}</strong><span className="block small muted">{g.summary[lang]}</span></span>
            <span className="chev">›</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** One guide: where to find it, numbered steps with pictures, and a button to open that screen. */
export function HelpGuidePage() {
  const { id } = useParams()
  const { t, lang } = useI18n()
  const guides = useMyGuides()
  const g = guides.find((x) => x.id === id)
  if (!g) return <Navigate to="/help" replace />
  const grp = HELP_GROUPS.find((x) => x.id === g.group)!
  const same = guides.filter((x) => x.group === g.group)
  const i = same.indexOf(g)
  const next = same[i + 1]

  return (
    <div className="page stack help-guide">
      <Link to={`/help#help-${g.group}`} className="back">‹ {t('help_title')} · {grp.title[lang]}</Link>
      <h1>{g.emoji} {g.title[lang]}</h1>
      <p className="muted">{g.summary[lang]}</p>
      <div className="help-where">
        <div><strong>📱 {t('help_where')}:</strong> {g.where[lang]}</div>
        {g.whereComputer && <div><strong>💻 {t('help_computer')}:</strong> {g.whereComputer[lang]}</div>}
      </div>
      <ol className="help-steps">
        {g.steps.map((s, n) => (
          <li key={n} className="help-card">
            <div className="help-card-head"><span className="help-num">{n + 1}</span><span>{t('help_stepOf', { n: n + 1, total: g.steps.length })}</span></div>
            {s.shot && (
              <figure className="help-figure">
                <img className="help-shot" src={`/help/${s.shot}.webp`} alt={s[lang]} loading="lazy" decoding="async" />
              </figure>
            )}
            <p className="help-text">{s.shot ? '👆 ' : ''}{s[lang]}</p>
          </li>
        ))}
      </ol>
      {g.to && <Link className="btn primary" to={g.to}>{t('help_open', { what: g.title[lang] })} ›</Link>}
      {next && <Link className="btn" to={`/help/${next.id}`}>{t('help_next')}: {next.emoji} {next.title[lang]} ›</Link>}
      <p className="tiny muted">{t('help_pictures')}</p>
    </div>
  )
}
