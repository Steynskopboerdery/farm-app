// Which screens people open, to see what testers actually use. Screen names only: never record contents or ids.
import { useEffect } from 'react'
import { supabase } from './supabase'

/** "/land/field/0b1c.../record/spray" → "land/field/record/spray"; ids and numbers are dropped. */
export function screenName(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean)
    .filter((p) => !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(p) && !/^\d+$/.test(p) && p.length < 30)
  return (parts.join('/') || 'home').slice(0, 60)
}

/** The farm open on this device (for actions logged outside a farm screen). */
export const openFarmId = () => (typeof localStorage === 'undefined' ? null : localStorage.getItem('farm.selected'))

const last = new Map<string, number>()
/** Log once per screen per 5 minutes per device session; quietly does nothing offline or on error. */
export function logUsage(farmId: string | null | undefined, screen: string, action = 'view') {
  const key = `${farmId}|${screen}|${action}`
  const now = Date.now()
  if ((last.get(key) ?? 0) > now - 5 * 60_000) return
  last.set(key, now)
  if (typeof navigator !== 'undefined' && !navigator.onLine) return
  void supabase.auth.getSession().then(({ data }) => {
    if (!data.session) return
    return supabase.from('usage_events').insert({ farm_id: farmId ?? null, user_id: data.session.user.id, screen, action })
  }).then(undefined, () => undefined)
}

export function useScreenUsage(farmId: string | null | undefined, pathname: string, skip: boolean) {
  useEffect(() => {
    if (!skip) logUsage(farmId, screenName(pathname))
  }, [farmId, pathname, skip])
}
