import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ErrorText, Section } from '../../components/ui'
import { useFarmId } from '../../farm/FarmProvider'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useCategoryRules, useCustomCategories } from '../../lib/receipts'
import { ALL_DIVISIONS, customKey } from '../../lib/receiptCategories'
import { supabase } from '../../lib/supabase'

/** The farm's own cost categories (rename or delete), and the sorting learned from corrections (forget). */
export function OwnCategoriesSection() {
  const { t } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const custom = useCustomCategories()
  const rules = useCategoryRules()
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const live = (custom.data ?? []).filter((c) => !c.deleted_at)

  const rename = useMutation({
    mutationFn: async (e: { id: string; name: string }) => {
      const { error } = await supabase.from('cost_categories').update({ name: e.name.trim() }).eq('id', e.id)
      if (error) throw error
    },
    onSuccess: () => { setEditing(null); qc.invalidateQueries({ queryKey: ['cost_categories'] }) },
  })
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('cost_categories').update({ deleted_at: new Date().toISOString() }).eq('id', id)
      if (error) throw error
      // Sorting rules that point at it would send new slips to a hidden category.
      const { error: e2 } = await supabase.from('category_rules').delete().eq('farm_id', farmId).eq('category', customKey(id))
      if (e2) throw e2
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cost_categories'] }); qc.invalidateQueries({ queryKey: ['category_rules'] }) },
  })
  const forget = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('category_rules').delete().eq('farm_id', farmId)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['category_rules'] }),
  })

  return (
    <Section title={t('rcOwnTitle')}>
      <p className="small muted">{t('rcOwnHelp')}</p>
      {live.length === 0 ? <p className="muted small">{t('rcOwnNone')}</p> : ALL_DIVISIONS.map((d) => {
        const list = live.filter((c) => c.division === d)
        if (!list.length) return null
        return (
          <div key={d} className="stack-tight">
            <span className="label-text">{t(`rcDiv_${d}` as DictKey)}</span>
            <ul className="list">
              {list.map((c) => (
                <li key={c.id} className="row">
                  {editing?.id === c.id ? (
                    <form className="row grow" onSubmit={(e) => { e.preventDefault(); if (editing.name.trim()) rename.mutate(editing) }}>
                      <input className="grow" autoFocus maxLength={60} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                      <button className="btn small primary" disabled={rename.isPending}>{t('save')}</button>
                      <button type="button" className="btn small" onClick={() => setEditing(null)}>{t('cancel')}</button>
                    </form>
                  ) : (
                    <>
                      <span className="grow">{c.name}</span>
                      <button className="btn small" onClick={() => setEditing({ id: c.id, name: c.name })}>{t('rcRename')}</button>
                      <button className="btn small ghost" aria-label={t('delete')} onClick={() => confirm(t('rcDeleteCat', { name: c.name })) && remove.mutate(c.id)}>✕</button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <ErrorText error={rename.error ?? remove.error} />
      <div className="subcard stack-tight">
        <strong>{t('rcRulesTitle')}</strong>
        <p className="small muted">{t('rcRulesHelp', { n: rules.data?.length ?? 0 })}</p>
        {(rules.data?.length ?? 0) > 0 && <button className="btn small" disabled={forget.isPending} onClick={() => confirm(t('rcForgetConfirm')) && forget.mutate()}>{t('rcForget')}</button>}
        <ErrorText error={forget.error} />
      </div>
    </Section>
  )
}
