import type { InputHTMLAttributes } from 'react'
import { emptyDate, showDate, useDateFormat } from '../lib/dateFormat'
import { useI18n } from '../lib/i18n'

/**
 * A date box that shows the date the South African way (31/03/2027, or as chosen in Settings) instead of the
 * browser's American month-first order. Tapping it opens the phone's normal calendar; the value is still yyyy-mm-dd.
 */
export function DateInput({ value, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const fmt = useDateFormat()
  const { lang } = useI18n()
  const v = typeof value === 'string' ? value : ''
  return (
    <span className={`date-box ${rest.disabled ? 'disabled' : ''} ${className ?? ''}`}>
      <span className={`date-shown ${v ? '' : 'muted'}`} aria-hidden="true">{v ? showDate(v, fmt, lang) : emptyDate(fmt, lang)}</span>
      <span className="date-icon" aria-hidden="true">📅</span>
      <input
        {...rest}
        type="date"
        value={v}
        className="date-native"
        onClick={(e) => {
          rest.onClick?.(e)
          try { (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.() } catch { /* older browsers open it themselves */ }
        }}
      />
    </span>
  )
}
