import { useState } from 'react'
import { useI18n } from '../lib/i18n'
import { cleanTemplate, useTemplateActions, useTemplates, type TemplateKind } from '../lib/templates'

/** Row of saved templates above a form: tap one to fill the form, or save what is typed as a new one. */
export function TemplateBar({ kind, current, onUse, canEdit }: {
  kind: TemplateKind
  current: () => Record<string, unknown>
  onUse: (data: Record<string, string>) => void
  canEdit: boolean
}) {
  const { t } = useI18n()
  const list = useTemplates(kind)
  const act = useTemplateActions(kind)
  const [manage, setManage] = useState(false)
  const [msg, setMsg] = useState('')
  const items = list.data ?? []

  async function saveNew() {
    const data = cleanTemplate(current())
    if (!Object.keys(data).length) { setMsg(t('tpl_empty')); return }
    const name = window.prompt(t('tpl_namePrompt'), String(data.product ?? ''))
    if (!name?.trim()) return
    try { await act.save(name, data); setMsg(t('tpl_saved').replace('{name}', name.trim())) } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) }
  }

  if (!canEdit && !items.length) return null
  return (
    <div className="template-bar">
      <span className="tiny muted">📋 {t('tpl_title')}</span>
      <div className="chip-row">
        {items.map((x) => (
          <span key={x.id} className="chip-wrap">
            <button type="button" className="chip" onClick={() => { onUse(cleanTemplate((x.data ?? {}) as Record<string, unknown>)); setMsg(t('tpl_used').replace('{name}', x.name)) }}>{x.name}</button>
            {manage && <button type="button" className="chip-x" aria-label={t('tpl_delete')} onClick={() => window.confirm(t('tpl_deleteAsk').replace('{name}', x.name)) && void act.remove(x.id)}>✕</button>}
          </span>
        ))}
        {canEdit && <button type="button" className="chip add" onClick={() => void saveNew()}>＋ {t('tpl_save')}</button>}
        {canEdit && items.length > 0 && <button type="button" className="chip plain" onClick={() => setManage(!manage)}>{manage ? t('tpl_doneManage') : t('tpl_manage')}</button>}
      </div>
      {!items.length && canEdit && <p className="tiny muted">{t('tpl_help')}</p>}
      {msg && <p className="tiny" role="status">{msg}</p>}
    </div>
  )
}
