import { okToAsk } from '../../lib/askPermission'
import type { LineString } from 'geojson'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../lib/i18n'
import { checkFlow, heightProfile, metresBetween, phoneHeight } from '../../lib/water'

type Profile = { d: number; z: number; lng: number; lat: number }[]

/** Heights along a pipe route, drawn as a side view, with the answer: runs by itself, hump in the way, or pump. */
export function HeightCheck({ line, startExtra = 0, editable = false }: { line: LineString; startExtra?: number; editable?: boolean }) {
  const { t } = useI18n()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [err, setErr] = useState('')
  const [extra, setExtra] = useState({ start: String(startExtra || ''), end: '' })
  const [open, setOpen] = useState(editable)
  useEffect(() => {
    if (!open) return
    let gone = false
    setProfile(null); setErr('')
    heightProfile(line).then((p) => { if (!gone) setProfile(p) }).catch((e) => { if (!gone) setErr(e instanceof Error ? e.message : String(e)) })
    return () => { gone = true }
  }, [line, open])
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>{t('w_checkPipe')}</button>
  if (err) return <p className="error">{t('w_profileFailed').replace('{msg}', err)}</p>
  if (!profile) return <p className="muted">{t('w_profileLoading')}</p>
  const r = checkFlow(profile, Number(extra.start.replace(',', '.')) || 0, Number(extra.end.replace(',', '.')) || 0)
  const one = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
  const verdict = r.verdict === 'gravity'
    ? t('w_v_gravity').replace('{drop}', one(r.drop)).replace('{bar}', String(r.bar).replace('.', ','))
    : r.verdict === 'hump'
      ? t('w_v_hump').replace('{drop}', one(r.drop)).replace('{high}', one(r.high)).replace('{at}', String(Math.round(r.highAt)))
      : t('w_v_pump').replace('{lift}', one(-r.drop))
  return (
    <div className="stack height-check">
      <div className={`flow-verdict ${r.verdict}`}>{r.verdict === 'gravity' ? '✅' : r.verdict === 'hump' ? '⚠️' : '⛽'} {verdict}</div>
      <Side profile={profile} startWater={r.start} endOutlet={r.end} />
      <div className="two-col">
        <label>{t('w_startExtra')}<input inputMode="decimal" value={extra.start} onChange={(e) => setExtra({ ...extra, start: e.target.value })} placeholder="0" /></label>
        <label>{t('w_endExtra')}<input inputMode="decimal" value={extra.end} onChange={(e) => setExtra({ ...extra, end: e.target.value })} placeholder="0" /></label>
      </div>
      <p className="tiny muted">{t('w_profileNote')}</p>
      <PhoneHeights profile={profile} />
    </div>
  )
}

/** Side view of the ground along the route: distance across, height up. */
function Side({ profile, startWater, endOutlet }: { profile: Profile; startWater: number; endOutlet: number }) {
  const { t } = useI18n()
  const ref = useRef<SVGSVGElement>(null)
  const [w, setW] = useState(320)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 320))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = 170, padL = 40, padR = 10, padT = 14, padB = 22
  const len = profile[profile.length - 1].d || 1
  const zs = [...profile.map((p) => p.z), startWater, endOutlet]
  let lo = Math.min(...zs), hi = Math.max(...zs)
  if (hi - lo < 4) { lo -= 2; hi += 2 }
  const x = (d: number) => padL + (d / len) * (w - padL - padR)
  const y = (z: number) => padT + (1 - (z - lo) / (hi - lo)) * (H - padT - padB)
  const ground = profile.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)} ${y(p.z).toFixed(1)}`).join(' ')
  const ticks = [lo, (lo + hi) / 2, hi].map((v) => Math.round(v))
  return (
    <svg ref={ref} className="profile" viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`${t('w_startH').replace('{m}', String(Math.round(profile[0].z)))}, ${t('w_endH').replace('{m}', String(Math.round(profile[profile.length - 1].z)))}`}>
      {ticks.map((v) => <g key={v}><line x1={padL} x2={w - padR} y1={y(v)} y2={y(v)} className="grid" /><text x={padL - 4} y={y(v) + 4} textAnchor="end">{v} m</text></g>)}
      <path d={`${ground} L${x(len)} ${H - padB} L${x(0)} ${H - padB} Z`} className="ground" />
      <path d={ground} className="ground-line" />
      <line x1={x(0)} x2={x(len)} y1={y(startWater)} y2={y(startWater)} className="water-level" />
      <circle cx={x(0)} cy={y(startWater)} r={5} className="start" />
      <circle cx={x(len)} cy={y(endOutlet)} r={5} className="end" />
      <text x={padL} y={H - 4}>0 m</text>
      <text x={w - padR} y={H - 4} textAnchor="end">{Math.round(len)} m</text>
    </svg>
  )
}

/** Heights the phone measures at the two ends, next to the satellite heights at the same spots. */
function PhoneHeights({ profile }: { profile: Profile }) {
  const { t } = useI18n()
  const [a, setA] = useState<{ alt: number; acc: number | null; lng: number; lat: number } | null>(null)
  const [b, setB] = useState<{ alt: number; acc: number | null; lng: number; lat: number } | null>(null)
  const [msg, setMsg] = useState('')
  const mark = async (set: typeof setA) => {
    setMsg('')
    if (!okToAsk('location', t('perm_location', { why: t('perm_why_height') }))) return
    try {
      const p = await phoneHeight()
      if (p.alt == null) { setMsg(t('w_phoneNoAlt')); return }
      set({ alt: p.alt, acc: p.altAcc, lng: p.lng, lat: p.lat })
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) }
  }
  const sat = (pt: { lng: number; lat: number }) => profile.reduce((best, s) => (metresBetween([s.lng, s.lat], [pt.lng, pt.lat]) < metresBetween([best.lng, best.lat], [pt.lng, pt.lat]) ? s : best), profile[0]).z
  const show = (p: { alt: number; acc: number | null }) => t('w_phoneAt').replace('{m}', String(Math.round(p.alt))).replace('{acc}', p.acc != null ? String(Math.round(p.acc)) : '?')
  return (
    <details className="phone-heights">
      <summary>{t('w_phone')}</summary>
      <p className="tiny muted">{t('w_phoneHelp')}</p>
      <div className="btn-row wrap">
        <button className="btn small" onClick={() => void mark(setA)}>{t('w_markStart')}{a ? `: ${show(a)}` : ''}</button>
        <button className="btn small" onClick={() => void mark(setB)}>{t('w_markEnd')}{b ? `: ${show(b)}` : ''}</button>
      </div>
      {a && b && (() => {
        const d = b.alt - a.alt
        return <p className="small">{t('w_phoneDiff').replace('{d}', String(Math.abs(Math.round(d)))).replace('{dir}', d < 0 ? t('w_lower') : t('w_higher')).replace('{s}', String(Math.round((sat(b) - sat(a)) * 10) / 10))}</p>
      })()}
      {msg && <p className="tiny">{msg}</p>}
    </details>
  )
}
