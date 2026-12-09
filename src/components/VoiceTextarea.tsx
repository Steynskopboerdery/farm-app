import { okToAsk } from '../lib/askPermission'
import { useEffect, useRef, useState, type TextareaHTMLAttributes } from 'react'
import { useI18n } from '../lib/i18n'

interface SpeechResult { isFinal: boolean; 0: { transcript: string } }
interface SpeechEvent { resultIndex: number; results: ArrayLike<SpeechResult> }
interface Recognizer {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((e: SpeechEvent) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null
  start(): void; stop(): void
}
type RecognizerCtor = new () => Recognizer

function recognizer(): RecognizerCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Puts text into a React-controlled box as if it was typed, so the form's onChange sees it. */
function typeInto(el: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * A note box with a 🎤 button: speak and the words are written in (the phone's own speech-to-text, free).
 * Works like a normal <textarea>; the button only shows where the browser can do it.
 */
export function VoiceTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { t, lang } = useI18n()
  const ref = useRef<HTMLTextAreaElement>(null)
  const rec = useRef<Recognizer | null>(null)
  const [listening, setListening] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const Ctor = recognizer()
  useEffect(() => () => rec.current?.stop(), [])

  const toggle = () => {
    if (listening) { rec.current?.stop(); return }
    if (!Ctor || !ref.current) return
    const r = new Ctor()
    r.lang = lang === 'af' ? 'af-ZA' : 'en-ZA'
    r.continuous = true
    r.interimResults = false
    r.onresult = (e) => {
      const el = ref.current
      if (!el) return
      let said = ''
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) said += e.results[i][0].transcript
      said = said.trim()
      if (!said) return
      const before = el.value
      typeInto(el, before + (before && !/\s$/.test(before) ? ' ' : '') + said)
    }
    r.onerror = (e) => setProblem(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? t('voice_blocked') : t('voice_failed'))
    r.onend = () => setListening(false)
    rec.current = r
    setProblem(null)
    if (!okToAsk('microphone', t('perm_mic'))) return
    try { r.start(); setListening(true) } catch { setProblem(t('voice_failed')) }
  }

  return (
    <span className="voice-box">
      <textarea ref={ref} {...props} />
      {Ctor && (
        <button type="button" className={`voice-btn ${listening ? 'on' : ''}`} onClick={toggle}
          aria-pressed={listening} aria-label={listening ? t('voice_stop') : t('voice_start')} title={listening ? t('voice_stop') : t('voice_start')}>
          {listening ? '⏹' : '🎤'}
        </button>
      )}
      {listening && <span className="voice-hint small">{t('voice_listening')}</span>}
      {problem && <span className="voice-hint small warn-text">{problem}</span>}
    </span>
  )
}
