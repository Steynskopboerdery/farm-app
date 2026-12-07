import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'

/** The questionnaire comes up every this-many times someone opens the app. */
export const FEEDBACK_EVERY = 5
export const HARDEST = ['finding', 'map', 'typing', 'slow', 'nothing'] as const
export type Hardest = (typeof HARDEST)[number]

interface Stores { local: Pick<Storage, 'getItem' | 'setItem'>; session: Pick<Storage, 'getItem' | 'setItem'> }

const countKey = (userId: string) => `farm.opens.${userId}`
const SESSION_KEY = 'farm.opened'

/**
 * Counts this as one "app open" (only once until the app is closed, so moving between screens or reloading
 * doesn't count) and says whether the questionnaire is due. When it is due the count starts again, so a
 * person who skips it sees it again 5 opens later.
 */
export function countOpenAndCheck(userId: string, stores: Stores, every = FEEDBACK_EVERY): boolean {
  try {
    if (stores.session.getItem(SESSION_KEY) === userId) return false
    stores.session.setItem(SESSION_KEY, userId)
    const n = (Number(stores.local.getItem(countKey(userId))) || 0) + 1
    const due = n >= every
    stores.local.setItem(countKey(userId), String(due ? 0 : n))
    return due
  } catch {
    return false   // private mode: never nag
  }
}

/** True for the people who look after FarmPlans itself (Nicholas): they read the answers and never get the pop-up. */
export function useIsAppAdmin(enabled = true) {
  return useQuery({
    queryKey: ['is-app-admin'],
    enabled,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_app_admin')
      if (error) throw error
      return !!data
    },
  })
}

/** Phone numbers typed as 082 123 4567 become 27821234567 for WhatsApp links. */
export function whatsappNumber(phone: string): string | null {
  let d = phone.replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('0')) d = `27${d.slice(1)}`
  return d.length >= 10 ? d : null
}

export interface FeedbackRow {
  created_at: string; name: string | null; phone: string | null; email: string | null; role: string | null
  rating: number | null; hardest: string | null; comment: string | null; farm?: { name: string } | null
}

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** All answers as a spreadsheet (CSV) that Excel and Google Sheets open. */
export function feedbackCsv(rows: FeedbackRow[]): string {
  const head = ['Date', 'Name', 'Phone', 'Email', 'Farm', 'Role', 'Rating', 'Hardest', 'Comment']
  const lines = rows.map((r) => [r.created_at.slice(0, 16).replace('T', ' '), r.name, r.phone, r.email, r.farm?.name, r.role, r.rating, r.hardest, r.comment].map(cell).join(','))
  return [head.join(','), ...lines].join('\n')
}
