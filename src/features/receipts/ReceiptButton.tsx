import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../lib/i18n'
import { setPendingReceipt } from '../../lib/receipts'

/**
 * One tap opens the camera (capture="environment"); the smaller link below picks an existing photo or a PDF.
 */
export function ReceiptPicker({ onFile, compact, label }: { onFile: (f: File) => void; compact?: boolean; label?: string }) {
  const { t } = useI18n()
  const take = (f: File | undefined) => { if (f) onFile(f) }
  return (
    <div className={`rc-picker ${compact ? 'compact' : ''}`}>
      <label className="rc-big-btn">
        <input type="file" accept="image/*" capture="environment" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
        <span className="rc-big-icon" aria-hidden>📸</span>
        <span className="rc-big-text">
          <strong>{label ?? t('rcAddButton')}</strong>
          {!compact && <span>{t('rcAddSub')}</span>}
        </span>
      </label>
      <label className="rc-file-link">
        <input type="file" accept="image/*,application/pdf" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
        📎 {t('rcPickFile')}
      </label>
    </div>
  )
}

/** Top of the home screen (owners): photo → review screen. */
export function HomeReceiptButton() {
  const navigate = useNavigate()
  return <ReceiptPicker onFile={(f) => { setPendingReceipt(f); navigate('/receipt') }} />
}
