// After a new version is published, a browser can still hold the old start page, which then asks for
// files that no longer exist ("Failed to fetch dynamically imported module"). These helpers get the
// new version instead of showing an error.

const FLAG = 'farm.freshReload'

/** True for the errors a stale copy of the app gives when it asks for a file that was replaced. */
export function isStaleFileError(e: unknown): boolean {
  const m = String((e as { message?: string })?.message ?? e)
  return /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch|MIME type/i.test(m)
}

/** Throws away the old saved copy of the app (offline cache) and loads the newest version. */
export async function hardReload(): Promise<void> {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? []
    await Promise.all(regs.map((r) => r.unregister()))
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
  } catch { /* keep going */ }
  location.reload()
}

/** Tries a fresh copy once per app session; returns false if that was already tried (then show the error). */
export function recoverOnce(): boolean {
  try {
    if (sessionStorage.getItem(FLAG)) return false
    sessionStorage.setItem(FLAG, String(Date.now()))
  } catch { return false }
  void hardReload()
  return true
}

/** Call when the app started fine, so a later update can recover again. */
export function startedOk() {
  setTimeout(() => { try { sessionStorage.removeItem(FLAG) } catch { /* private mode */ } }, 10_000)
}
