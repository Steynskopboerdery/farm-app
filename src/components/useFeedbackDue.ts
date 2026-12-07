import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { countOpenAndCheck, useIsAppAdmin } from '../lib/feedback'

/**
 * Whether to show the "Help us improve" questionnaire now: every 5th time this person opens the app,
 * never for the app's admin (Nicholas), and not while the welcome tour or worker preview is showing.
 */
export function useFeedbackDue(allowed: boolean): [boolean, () => void] {
  const { session } = useAuth()
  const userId = session?.user.id
  const admin = useIsAppAdmin(!!userId)
  const [pending, setPending] = useState(false)
  const [due, setDue] = useState(false)
  // Count the open once we know who this is (admins are never counted).
  useEffect(() => {
    if (userId && admin.data === false && countOpenAndCheck(userId, { local: localStorage, session: sessionStorage })) setPending(true)
  }, [userId, admin.data])
  // Show it a moment later, once nothing else (welcome tour, worker preview) is on screen.
  useEffect(() => {
    if (!pending || !allowed) return
    const timer = setTimeout(() => { setPending(false); setDue(true) }, 2500)
    return () => clearTimeout(timer)
  }, [pending, allowed])
  return [due, () => setDue(false)]
}
