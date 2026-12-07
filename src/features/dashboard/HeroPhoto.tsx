import { useQuery } from '@tanstack/react-query'
import { useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, MENU_ICON } from '../../components/Layout'
import { ErrorText } from '../../components/ui'
import { useFarm } from '../../farm/FarmProvider'
import { useI18n } from '../../lib/i18n'
import { setPendingReceipt } from '../../lib/receipts'
import { supabase } from '../../lib/supabase'

const BUCKET = 'farm-photos'
const DEFAULT_PHOTO = '/hero-default.svg'

/** Shrinks a photo to at most 1600 px wide as JPEG, so it loads fast on farm signal. */
// eslint-disable-next-line react-refresh/only-export-components
export async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read photo'))), 'image/jpeg', 0.82))
}

/** The banner photo's address (a signed link that lasts a week), or the standard picture. */
function useHeroSrc(path: string | null) {
  const photo = useQuery({
    queryKey: ['hero-photo', path],
    enabled: !!path,
    staleTime: 6 * 24 * 3600_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 7 * 24 * 3600)
      if (error) throw error
      return data.signedUrl
    },
  })
  return (path && photo.data) || DEFAULT_PHOTO
}

/** Home-screen header photo. Owners get a small 📷 button that adds a receipt or payment slip. */
export function HeroPhoto({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { farm, isOwner } = useFarm()
  const navigate = useNavigate()
  const src = useHeroSrc(farm?.hero_photo_path ?? null)
  const [receipt, setReceipt] = useState(false)
  const take = (f: File | undefined) => { if (f) { setPendingReceipt(f); navigate('/receipt') } }

  return (
    <header
      className="hero hero-photo"
      style={{ backgroundImage: `linear-gradient(180deg, rgba(4,20,10,.55) 0%, rgba(4,20,10,.12) 38%, rgba(4,20,10,.18) 60%, rgba(4,20,10,.78) 100%), url("${src}")` }}
    >
      {children}
      <Link to="/menu" className={`hero-gear ${isOwner ? '' : 'alone'}`} aria-label={t('menu')}><Icon d={MENU_ICON} size={22} /></Link>
      {isOwner && (
        <button type="button" className="photo-btn" aria-label={t('rcAddButton')} title={t('rcAddButton')} onClick={() => setReceipt(true)}>🧾</button>
      )}
      {receipt && (
        <div className="sheet-backdrop" onClick={() => setReceipt(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={t('rcAddButton')} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <h2>🧾 {t('rcAddButton')}</h2>
            <p className="small muted">{t('rcAddSub')}</p>
            <label className="btn primary">
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
              📸 {t('home_takePhoto')}
            </label>
            <label className="btn">
              <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
              📎 {t('rcPickFile')}
            </label>
            <button className="btn ghost" onClick={() => setReceipt(false)}>{t('cancel')}</button>
          </div>
        </div>
      )}
    </header>
  )
}

/** Settings → Home screen photo (owners): choose the farm's banner photo. */
export function HomePhotoSetting() {
  const { t } = useI18n()
  const { farm, refresh } = useFarm()
  const path = farm?.hero_photo_path ?? null
  const src = useHeroSrc(path)
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function save(newPath: string | null) {
    const { error } = await supabase.from('farms').update({ hero_photo_path: newPath }).eq('id', farm!.id)
    if (error) throw error
    if (path && path !== newPath) await supabase.storage.from(BUCKET).remove([path])
    refresh()
  }

  async function upload(file: File) {
    setBusy(true)
    setError(null)
    try {
      const blob = await shrink(file)
      // A new name each time, so phones don't keep showing the old picture.
      const newPath = `${farm!.id}/home-${Date.now()}.jpg`
      const { error } = await supabase.storage.from(BUCKET).upload(newPath, blob, { contentType: 'image/jpeg' })
      if (error) throw error
      await save(newPath)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card stack" id="home-photo">
      <h2>🖼 {t('homePhoto')}</h2>
      <div className="home-photo-preview" style={{ backgroundImage: `url("${src}")` }} />
      <p className="small muted">{t('homePhotoHelp')}</p>
      <input ref={fileInput} type="file" accept="image/*" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} />
      <div className="btn-row">
        <button className="btn primary" disabled={busy} onClick={() => fileInput.current?.click()}>
          {busy ? t('saving') : `🖼 ${t('choosePhoto')}`}
        </button>
        {path && <button className="btn" disabled={busy} onClick={() => save(null).catch(setError)}>{t('defaultPhoto')}</button>}
      </div>
      <ErrorText error={error} />
    </section>
  )
}
