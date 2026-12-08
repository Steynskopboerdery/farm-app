import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider, removeOldestQuery } from '@tanstack/react-query-persist-client'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { CACHE_KEY, jsonSafe } from './lib/cacheKey'
import { StrictMode } from 'react'
import type { Root } from 'react-dom/client'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthProvider'
import { FarmProvider } from './farm/FarmProvider'
import { ErrorBoundary } from './components/ErrorBoundary'
import { I18nProvider } from './lib/i18n'
import { onOutboxSent, startOutbox } from './lib/outbox'

const queryClient = new QueryClient({
  defaultOptions: {
    // gcTime: keep data a week so it can be saved on the phone (below) and shown at once next time.
    queries: { staleTime: 30_000, retry: 1, networkMode: 'offlineFirst', gcTime: 7 * 24 * 3600_000 },
    // Changes made without signal wait, and are sent automatically when signal returns.
    mutations: { networkMode: 'online' },
  },
})

// The last farm data seen is kept on the phone, so the app opens with it straight away (even with poor
// signal) and then updates when the new data arrives. Cleared when someone logs out.
const persister = createSyncStoragePersister({ storage: window.localStorage, key: CACHE_KEY, throttleTime: 2000, retry: removeOldestQuery })
const persistOptions = {
  persister,
  maxAge: 7 * 24 * 3600_000,
  buster: 'v2',
  dehydrateOptions: {
    // Only finished, successful reads; not the photo links or anything that only makes sense right now.
    shouldDehydrateQuery: (q: { state: { status: string; data: unknown }; queryKey: readonly unknown[] }) =>
      q.state.status === 'success' && !['hero-photo', 'accept-invites', 'farm-picture'].includes(String(q.queryKey[0])) && jsonSafe(q.state.data),
  },
}

export function start(root: Root) {
  // Saves kept on the phone without signal go out when signal returns; then the screens refresh.
  onOutboxSent(() => queryClient.invalidateQueries())
  startOutbox()
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <I18nProvider>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <AuthProvider>
              <FarmProvider>
                <App />
              </FarmProvider>
            </AuthProvider>
          </PersistQueryClientProvider>
        </I18nProvider>
      </ErrorBoundary>
    </StrictMode>,
  )
}
