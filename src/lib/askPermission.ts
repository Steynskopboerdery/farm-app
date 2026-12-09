// Before the phone asks for its location or microphone, say why in plain words.
// The phone's own question (Allow once / While using the app / Don't allow) still decides; a web app
// cannot change that question. Once the phone has allowed it, no extra message is shown.
// Synchronous on purpose: the phone's question must follow straight on from the tap.

export type PhoneThing = 'location' | 'microphone'
const granted = new Set<PhoneThing>()

/** Called once at start-up: remember what the phone already allows, and follow changes. */
export function primePermissions() {
  const p = navigator.permissions
  if (!p?.query) return
  for (const [kind, name] of [['location', 'geolocation'], ['microphone', 'microphone']] as const) {
    p.query({ name } as PermissionDescriptor).then((st) => {
      const set = () => { if (st.state === 'granted') granted.add(kind); else granted.delete(kind) }
      set()
      st.onchange = set
    }).catch(() => undefined)
  }
}

/** True when it may go ahead: already allowed, or the person tapped OK on the explanation. */
export function okToAsk(kind: PhoneThing, message: string): boolean {
  if (granted.has(kind)) return true
  return window.confirm(message)
}
