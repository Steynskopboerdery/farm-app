import { okToAsk } from '../../lib/askPermission'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { SignOutButton } from '../../components/SignOutButton'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { DateFormatSwitch, LanguageSwitch, VersionLabel } from '../../components/LanguageSwitch'
import { ErrorText, numOrNull, Section, textOrNull } from '../../components/ui'
import { AREAS, PERMISSIONS, seesIn, useFarm, useFarmId } from '../../farm/FarmProvider'
import { useI18n, type DictKey } from '../../lib/i18n'
import { PasswordSection } from './PasswordSection'
import { NotificationsSection } from './NotificationsSection'
import { OwnCategoriesSection } from './OwnCategoriesSection'
import { centreOf } from '../../lib/geo'
import { useFarmLocation } from '../../lib/useWeather'
import type { Boundary } from '../../lib/calc/area'
import { useCamps, useFarmSettings, useFields, useGroups, useInvites, useMembers, useSeasons, useSpecies } from '../../lib/queries'
import { supabase, type Tables } from '../../lib/supabase'
import { HomePhotoSetting } from '../dashboard/HeroPhoto'

type SectionKey = 'notifications' | 'worker' | 'farm' | 'business' | 'categories' | 'seasons' | 'gestation' | 'team' | 'sample' | 'password' | 'privacy'

/** The Settings sections, in the order they are listed. Each opens on its own page at /settings/<key>. */
const SECTIONS: { key: SectionKey; emoji: string; title: DictKey; about: DictKey; owner?: 'owner' | 'realOwner' }[] = [
  { key: 'notifications', emoji: '🔔', title: 'pushTitle', about: 'set_aboutNotify' },
  { key: 'team', emoji: '👥', title: 'team', about: 'set_aboutTeam', owner: 'owner' },
  { key: 'worker', emoji: '👁', title: 'workerView', about: 'set_aboutWorker', owner: 'realOwner' },
  { key: 'farm', emoji: '🏡', title: 'farmDetails', about: 'set_aboutFarm', owner: 'owner' },
  { key: 'business', emoji: '🧾', title: 'business', about: 'set_aboutBusiness', owner: 'owner' },
  { key: 'categories', emoji: '🏷️', title: 'rcOwnTitle', about: 'set_aboutCategories', owner: 'owner' },
  { key: 'seasons', emoji: '📅', title: 'seasons', about: 'set_aboutSeasons', owner: 'owner' },
  { key: 'gestation', emoji: '🐑', title: 'gestation', about: 'set_aboutGestation', owner: 'owner' },
  { key: 'sample', emoji: '🧪', title: 'sampleData', about: 'set_aboutSample', owner: 'owner' },
  { key: 'password', emoji: '🔑', title: 'password', about: 'set_aboutPassword' },
  { key: 'privacy', emoji: '🔒', title: 'priv_title', about: 'set_aboutPrivacy' },
]

export function SettingsPage() {
  const { t } = useI18n()
  const { section } = useParams()
  const { isOwner, realRole, previewingWorker } = useFarm()
  const { session } = useAuth()
  const allowed = SECTIONS.filter((s) => !s.owner || (s.owner === 'owner' ? isOwner : realRole === 'owner'))
  const open = allowed.find((s) => s.key === section)

  if (section && open) {
    return (
      <div className="page stack">
        <Link to="/settings" className="back">‹ {t('settingsTitle')}</Link>
        <h1>{open.emoji} {t(open.title)}</h1>
        <div className={`stack settings-section${open.key === 'farm' ? '' : ' single'}`}><SectionBody section={open.key} /></div>
      </div>
    )
  }

  return (
    <div className="page stack">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>{t('settingsTitle')}</h1>
      <section className="card row account-row">
        <span className="grow"><span className="small muted">{t('loggedInAs')}</span><br /><strong>{session?.user.email}</strong></span>
        <SignOutButton className="btn small" />
      </section>
      <Section title={t('language')}><LanguageSwitch /></Section>
      <Section title={t('df_title')}><DateFormatSwitch /></Section>
      {!isOwner && !previewingWorker && <p className="notice">{t('workerNote')}</p>}
      <section className="card">
        <ul className="list settings-list">
          {allowed.map((s) => (
            <li key={s.key}>
              <Link className="row link-row help-row" to={`/settings/${s.key}`}>
                <span className="help-emoji" aria-hidden>{s.emoji}</span>
                <span className="grow"><strong>{t(s.title)}</strong><br /><span className="small muted">{t(s.about)}</span></span>
                <span className="muted" aria-hidden>›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <VersionLabel />
    </div>
  )
}

/** What one Settings section page shows. Titles come from the page heading, so the cards inside keep their own. */
function SectionBody({ section }: { section: SectionKey }) {
  const { t } = useI18n()
  const { previewingWorker, setPreviewWorker } = useFarm()
  switch (section) {
    case 'notifications': return <NotificationsSection />
    case 'worker': return (
      <section className="card stack" id="worker-view">
        <p className="small muted">{t('workerViewHelp')}</p>
        {previewingWorker
          ? <button className="btn lime" onClick={() => setPreviewWorker(false)}>{t('backToOwner')}</button>
          : <WorkerPreviewPicker />}
      </section>
    )
    case 'farm': return <><FarmSection /><WeatherLocationSection /><HomePhotoSetting /></>
    case 'business': return <BusinessSection />
    case 'categories': return <OwnCategoriesSection />
    case 'seasons': return <SeasonsSection />
    case 'gestation': return <SpeciesSection />
    case 'team': return <TeamSection />
    case 'sample': return <SampleSection />
    case 'password': return <PasswordSection />
    case 'privacy': return <section className="card"><p className="small muted">{t('priv_text')}</p></section>
  }
}

/** Owners: pick whose screens to look at (a particular worker, or a worker with nothing extra switched on). */
function WorkerPreviewPicker() {
  const { t } = useI18n()
  const { setPreviewWorker } = useFarm()
  const navigate = useNavigate()
  const members = useMembers()
  const workers = (members.data ?? []).filter((m) => m.role === 'worker')
  const [who, setWho] = useState('')
  return (
    <>
      {workers.length > 0 && (
        <label>{t('previewWho')}
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">{t('previewNoExtras')}</option>
            {workers.map((m) => <option key={m.id} value={m.id}>{m.display_name || m.email}</option>)}
          </select>
        </label>
      )}
      <button className="btn" onClick={() => { setPreviewWorker(true, who || null); navigate('/') }}>👁 {t('viewAsWorker')}</button>
    </>
  )
}

function SaveButton({ pending, success }: { pending: boolean; success: boolean }) {
  const { t } = useI18n()
  return <button className="btn primary" disabled={pending}>{pending ? t('saving') : success ? `✓ ${t('saved')}` : t('save')}</button>
}

function FarmSection() {
  const { t } = useI18n()
  const { farm, refresh } = useFarm()
  const [f, setF] = useState({ name: farm?.name ?? '', location: farm?.location_text ?? '', ha: farm?.total_hectares?.toString() ?? '' })
  useEffect(() => {
    if (farm) setF({ name: farm.name, location: farm.location_text ?? '', ha: farm.total_hectares?.toString() ?? '' })
  }, [farm])

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('farms')
        .update({ name: f.name.trim(), location_text: textOrNull(f.location), total_hectares: numOrNull(f.ha) }).eq('id', farm!.id)
      if (error) throw error
    },
    onSuccess: refresh,
  })

  return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <h2>{t('farmDetails')}</h2>
      <label>{t('farmName')}<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>{t('farmLocation')}<input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></label>
      <label>{t('totalHectares')}<input inputMode="decimal" value={f.ha} onChange={(e) => setF({ ...f, ha: e.target.value })} /></label>
      <SaveButton pending={save.isPending} success={save.isSuccess} />
      <ErrorText error={save.error} />
    </form>
  )
}

type SettingsForm = Record<string, string | boolean>
const TEXT_KEYS = ['legal_name', 'address', 'phone', 'email', 'vat_number', 'invoice_prefix', 'bank_name',
  'bank_account_name', 'bank_account_number', 'bank_branch_code', 'bank_account_type', 'invoice_footer'] as const
const NUM_KEYS = ['vat_rate', 'next_invoice_number', 'payment_terms_days'] as const

function BusinessSection() {
  const { t } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const settings = useFarmSettings()
  const [f, setF] = useState<SettingsForm>({})

  useEffect(() => {
    const s = settings.data
    if (!s) return
    const next: SettingsForm = { vat_registered: s.vat_registered }
    for (const k of TEXT_KEYS) next[k] = s[k] ?? ''
    for (const k of NUM_KEYS) next[k] = String(s[k] ?? '')
    setF(next)
  }, [settings.data])

  const save = useMutation({
    mutationFn: async () => {
      const patch: Partial<Tables<'farm_settings'>> = { vat_registered: !!f.vat_registered }
      for (const k of TEXT_KEYS) (patch as Record<string, unknown>)[k] = textOrNull(String(f[k] ?? ''))
      for (const k of NUM_KEYS) {
        const n = numOrNull(String(f[k] ?? ''))
        if (n != null) (patch as Record<string, unknown>)[k] = n
      }
      patch.invoice_prefix = patch.invoice_prefix ?? 'INV-'
      const { error } = await supabase.from('farm_settings').update(patch).eq('farm_id', farmId)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farm_settings'] }),
  })

  const input = (key: string, label: string, mode?: 'decimal' | 'numeric' | 'tel' | 'email') => (
    <label>{label}
      <input inputMode={mode} type={mode === 'email' ? 'email' : 'text'} value={String(f[key] ?? '')}
        onChange={(e) => setF({ ...f, [key]: e.target.value })} />
    </label>
  )

  return (
    <form className="card stack" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate() }}>
      <h2>{t('business')}</h2>
      {input('legal_name', t('legalName'))}
      <label>{t('address')}<textarea rows={3} value={String(f.address ?? '')} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
      {input('phone', t('phone'), 'tel')}
      {input('email', t('email'), 'email')}
      <label className="check"><input type="checkbox" checked={!!f.vat_registered} onChange={(e) => setF({ ...f, vat_registered: e.target.checked })} /> {t('vatRegistered')}</label>
      {f.vat_registered && <>{input('vat_number', t('vatNumber'))}{input('vat_rate', t('vatRate'), 'decimal')}</>}
      {input('invoice_prefix', t('invoicePrefix'))}
      {input('next_invoice_number', t('nextInvoiceNumber'), 'numeric')}
      {input('payment_terms_days', t('paymentTerms'), 'numeric')}
      <h3>{t('bank')}</h3>
      {input('bank_name', t('bankName'))}
      {input('bank_account_name', t('bankAccountName'))}
      {input('bank_account_number', t('bankAccountNumber'), 'numeric')}
      {input('bank_branch_code', t('bankBranchCode'), 'numeric')}
      {input('bank_account_type', t('bankAccountType'))}
      <label>{t('invoiceFooter')}<textarea rows={2} value={String(f.invoice_footer ?? '')} onChange={(e) => setF({ ...f, invoice_footer: e.target.value })} /></label>
      <SaveButton pending={save.isPending} success={save.isSuccess} />
      <ErrorText error={save.error ?? settings.error} />
    </form>
  )
}

function SeasonsSection() {
  const { t } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const seasons = useSeasons()
  const [year, setYear] = useState(String(new Date().getFullYear()))

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('seasons').insert({ farm_id: farmId, year: Number(year), label: `${year}` })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seasons'] }),
  })

  return (
    <Section title={t('seasons')}>
      <p className="small muted">{t('seasonsHelp')}</p>
      <div className="stack">
        {(seasons.data ?? []).map((s) => <SeasonRow key={s.id} season={s} />)}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); add.mutate() }}>
        <input className="grow" inputMode="numeric" aria-label={t('year')} value={year} onChange={(e) => setYear(e.target.value)} />
        <button className="btn" disabled={add.isPending}>+ {t('addSeason')}</button>
      </form>
      <ErrorText error={add.error} />
    </Section>
  )
}

function SeasonRow({ season }: { season: Tables<'seasons'> }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [label, setLabel] = useState(season.label ?? '')
  const [notes, setNotes] = useState(season.notes ?? '')
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('seasons').update({ label: textOrNull(label), notes: textOrNull(notes) }).eq('id', season.id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seasons'] }),
  })
  return (
    <form className="subcard stack" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <strong>{season.year}</strong>
      <label>{t('label')}<input value={label} onChange={(e) => setLabel(e.target.value)} /></label>
      <label>{t('notes')}<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <SaveButton pending={save.isPending} success={save.isSuccess} />
      <ErrorText error={save.error} />
    </form>
  )
}

function SpeciesSection() {
  const { t, w } = useI18n()
  const qc = useQueryClient()
  const species = useSpecies()
  const [days, setDays] = useState<Record<string, string>>({})
  useEffect(() => {
    setDays(Object.fromEntries((species.data ?? []).map((s) => [s.id, String(s.gestation_days)])))
  }, [species.data])

  const save = useMutation({
    mutationFn: async () => {
      for (const s of species.data ?? []) {
        const n = Number(days[s.id])
        if (n > 0 && n !== s.gestation_days) {
          const { error } = await supabase.from('species_reference').update({ gestation_days: n }).eq('id', s.id)
          if (error) throw error
        }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['species_reference'] }),
  })

  return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <h2>{t('gestation')}</h2>
      <p className="small muted">{t('gestationHelp')}</p>
      {(species.data ?? []).map((s) => (
        <label key={s.id}>{w(s.species)}
          <input inputMode="numeric" value={days[s.id] ?? ''} onChange={(e) => setDays({ ...days, [s.id]: e.target.value })} />
        </label>
      ))}
      <SaveButton pending={save.isPending} success={save.isSuccess} />
      <ErrorText error={save.error} />
    </form>
  )
}

function TeamSection() {
  const { t } = useI18n()
  const { setPreviewWorker, farm } = useFarm()
  const navigate = useNavigate()
  const farmId = useFarmId()
  const { session } = useAuth()
  const qc = useQueryClient()
  const members = useMembers()
  const invites = useInvites()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'worker' | 'owner'>('worker')

  const invite = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('farm_invites').insert({ farm_id: farmId, email: email.trim().toLowerCase(), role })
      if (error) throw error
    },
    onSuccess: () => {
      setEmail('')
      qc.invalidateQueries({ queryKey: ['farm_invites'] })
    },
  })

  const cancelInvite = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('farm_invites').update({ deleted_at: new Date().toISOString() }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farm_invites'] }),
  })

  const setPermissions = useMutation({
    mutationFn: async ({ id, permissions }: { id: string; permissions: Record<string, boolean> }) => {
      const { error } = await supabase.from('farm_members').update({ permissions }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farm_members'] }),
  })

  const setMemberRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) => {
      const { error } = await supabase.from('farm_members').update({ role }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farm_members'] }),
  })

  return (
    <Section title={t('team')}>
      <p className="small muted">{t('teamHelp')}</p>
      <ul className="list">
        {(members.data ?? []).map((m) => {
          const perms = (m.permissions ?? {}) as Record<string, boolean>
          return (
            <li key={m.id} className="member">
              <div className="row">
                <div className="grow">{m.email}{m.user_id === session?.user.id ? ` (${t('you')})` : ''}</div>
                {m.user_id === session?.user.id ? <span className="small">{t('owner')}</span> : (
                  <select value={m.role} onChange={(e) => setMemberRole.mutate({ id: m.id, role: e.target.value })}>
                    <option value="worker">{t('worker')}</option>
                    <option value="owner">{t('owner')}</option>
                  </select>
                )}
              </div>
              {m.role === 'worker' && (
                <>
                  <div className="perm-list">
                    <span className="tiny muted">{t('workerMaySee')}</span>
                    <div className="see-grid">
                      {AREAS.map((a) => (
                        <label key={a} className="check small">
                          <input type="checkbox" checked={seesIn(perms, a)}
                            onChange={(e) => setPermissions.mutate({ id: m.id, permissions: { ...perms, [`see_${a}`]: e.target.checked } })} />
                          {t(`area_${a}` as DictKey)}
                        </label>
                      ))}
                    </div>
                    <span className="tiny muted">{t('workerNeverSees')}</span>
                  </div>
                  <div className="perm-list">
                    <span className="tiny muted">{t('workerMayAlso')}</span>
                    {PERMISSIONS.map((p) => (
                      <label key={p} className="check small">
                        <input type="checkbox" checked={!!perms[p]}
                          onChange={(e) => setPermissions.mutate({ id: m.id, permissions: { ...perms, [p]: e.target.checked } })} />
                        {t(`perm_${p}` as DictKey)}
                      </label>
                    ))}
                  </div>
                  <button className="btn small" onClick={() => { setPreviewWorker(true, m.id); navigate('/') }}>👁 {t('seeTheirScreen')}</button>
                </>
              )}
            </li>
          )
        })}
        {(invites.data ?? []).map((i) => (
          <li key={i.id} className="row">
            <div className="grow">{i.email}<div className="small muted">{t('invited')} · {i.role === 'owner' ? t('owner') : t('worker')}</div></div>
            <a className="btn small" target="_blank" rel="noopener" aria-label={t('inv_whatsapp')}
              href={`https://wa.me/?text=${encodeURIComponent(t('inv_message').replace('{farm}', farm?.name ?? '').replace('{email}', i.email).replace('{url}', location.origin))}`}>💬 {t('inv_whatsappShort')}</a>
            <button className="btn small" onClick={() => cancelInvite.mutate(i.id)}>✕</button>
          </li>
        ))}
      </ul>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (email.trim()) invite.mutate() }}>
        <label>{t('inviteEmail')}<input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>{t('role')}
          <select value={role} onChange={(e) => setRole(e.target.value as 'worker' | 'owner')}>
            <option value="worker">{t('worker')}</option>
            <option value="owner">{t('owner')}</option>
          </select>
        </label>
        <button className="btn" disabled={invite.isPending}>{t('invite')}</button>
      </form>
      <ErrorText error={invite.error ?? setMemberRole.error ?? cancelInvite.error ?? setPermissions.error} />
    </Section>
  )
}

function SampleSection() {
  const { t } = useI18n()
  const farmId = useFarmId()
  const { refresh } = useFarm()
  const qc = useQueryClient()
  const fields = useFields()
  const groups = useGroups()
  const hasSample = (fields.data ?? []).some((f) => f.is_sample) || (groups.data ?? []).some((g) => g.is_sample)

  const done = () => {
    qc.invalidateQueries()
    refresh()
  }

  const load = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('load_sample_data', { p_farm: farmId })
      if (error) throw error
    },
    onSuccess: done,
  })

  // Only rows marked is_sample are removed. Linked plantings, animals and plans go with their field or group.
  const clear = useMutation({
    mutationFn: async () => {
      for (const table of ['tasks', 'livestock_groups', 'camps', 'fields', 'planning_estimates'] as const) {
        const { error } = await supabase.from(table).delete().eq('farm_id', farmId).eq('is_sample', true)
        if (error) throw error
      }
      // Keep a sample season if your own plantings now use it; otherwise remove it.
      const { data: seasons } = await supabase.from('seasons').select('id').eq('farm_id', farmId).eq('is_sample', true)
      for (const s of seasons ?? []) {
        const { count } = await supabase.from('plantings').select('id', { count: 'exact', head: true }).eq('season_id', s.id)
        const { error } = count
          ? await supabase.from('seasons').update({ is_sample: false, notes: null }).eq('id', s.id)
          : await supabase.from('seasons').delete().eq('id', s.id)
        if (error) throw error
      }
    },
    onSuccess: done,
  })

  return (
    <Section title={t('sampleData')}>
      <p className="small muted">{t('sampleHelp')}</p>
      {hasSample ? (
        <button className="btn danger" disabled={clear.isPending}
          onClick={() => confirm(t('removeSampleConfirm')) && clear.mutate()}>{clear.isPending ? t('saving') : t('removeSample')}</button>
      ) : (
        <button className="btn" disabled={load.isPending} onClick={() => load.mutate()}>{load.isPending ? t('saving') : t('loadSample')}</button>
      )}
      <ErrorText error={load.error ?? clear.error} />
    </Section>
  )
}

function WeatherLocationSection() {
  const { t } = useI18n()
  const { farm, refresh } = useFarm()
  const location = useFarmLocation()
  const fields = useFields()
  const camps = useCamps()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function saveLocation(lat: number, lng: number) {
    const { error } = await supabase.from('farms').update({ map_center_lat: lat, map_center_lng: lng }).eq('id', farm!.id)
    if (error) throw error
    refresh()
    setMessage(`✓ ${t('locationSaved')}`)
  }

  function useGps() {
    if (!okToAsk('location', t('perm_location', { why: t('perm_why_weather') }))) return
    setBusy(true)
    setMessage(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => saveLocation(pos.coords.latitude, pos.coords.longitude).catch((e) => setMessage(String(e))).finally(() => setBusy(false)),
      (err) => { setMessage(err.message); setBusy(false) },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  const fieldsCentre = centreOf([
    ...(fields.data ?? []).map((f) => f.boundary_geojson as unknown as Boundary | null),
    ...(camps.data ?? []).map((c) => c.boundary_geojson as unknown as Boundary | null),
  ])

  return (
    <section className="card stack">
      <h2>{t('weatherLocation')}</h2>
      <p className="small muted">{t('weatherLocationHelp')}</p>
      <p><strong>{location.lat.toFixed(4)}, {location.lng.toFixed(4)}</strong>{location.source === 'default' ? <span className="small muted"> · {t('weatherLocationDefault')}</span> : null}</p>
      <button className="btn primary" disabled={busy} onClick={useGps}>◎ {t('useMyLocation')}</button>
      {fieldsCentre && <button className="btn" disabled={busy} onClick={() => saveLocation(fieldsCentre[0], fieldsCentre[1]).catch((e) => setMessage(String(e)))}>{t('useFieldsCentre')}</button>}
      {message && <p className="small">{message}</p>}
    </section>
  )
}
