import { DATE_FORMATS, setDateFormat, showDate, useDateFormat } from '../lib/dateFormat'
import { useI18n } from '../lib/i18n'

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n()
  return (
    <div className="segmented" role="group" aria-label={t('language')}>
      <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
      <button type="button" className={lang === 'af' ? 'on' : ''} onClick={() => setLang('af')}>Afrikaans</button>
    </div>
  )
}

/** Settings: how date boxes show dates (day first by default). Saved on this phone or computer. */
export function DateFormatSwitch() {
  const { t, lang } = useI18n()
  const fmt = useDateFormat()
  const sample = '2027-03-31'
  return (
    <>
      <div className="segmented df-switch" role="group" aria-label={t('df_title')}>
        {DATE_FORMATS.map((f) => (
          <button key={f} type="button" className={fmt === f ? 'on' : ''} aria-pressed={fmt === f} onClick={() => setDateFormat(f)}>{showDate(sample, f, lang)}</button>
        ))}
      </div>
      <p className="hint">{t('df_help')}</p>
    </>
  )
}

export function VersionLabel() {
  return <p className="tiny muted center">Version {__APP_VERSION__}</p>
}
