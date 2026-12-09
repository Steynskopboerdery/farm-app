import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { primePermissions } from './lib/askPermission'
import { StartupError } from './components/ErrorBoundary'
import './index.css'
import { isStaleFileError, recoverOnce, startedOk } from './lib/freshStart'

primePermissions()
const root = createRoot(document.getElementById('root')!)

import('./bootstrap')
  .then((m) => { m.start(root); startedOk() })
  .catch((e: unknown) => {
    // An old saved copy asked for a file from before the last update: fetch the new version once by itself.
    if (isStaleFileError(e) && recoverOnce()) return
    root.render(<StartupError title="The app could not start" detail={String(e)} />)
  })

// The same for screens that load later (map, reports, budget...).
window.addEventListener('vite:preloadError', (event) => {
  if (recoverOnce()) event.preventDefault()
})

// Offline support. When a new version is published, switch to it straight away,
// and check for one every hour and whenever the app is brought back to the screen.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => { if (navigator.onLine) registration.update().catch(() => {}) }
    setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
  },
})
