import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ErrorText } from '../../components/ui'
import { useFarmId } from '../../farm/FarmProvider'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useCustomCategories } from '../../lib/receipts'
import { EXPENSE_DIVISIONS, categoriesIn, categoryLabel, customKey, type CustomCategory, type Division } from '../../lib/receiptCategories'
import { supabase } from '../../lib/supabase'

const NEW = '__new'

/** The label of any category (built-in or the farm's own), for lists. */
export function useCategoryName() {
  const { t } = useI18n()
  const custom = useCustomCategories()
  return (key: string) => categoryLabel(key, custom.data ?? [], (k) => t(k as DictKey))
}

/**
 * Division, then category, with "+ Add new category" at the bottom of the category list. A new category asks which
 * division it belongs to, is saved for the farm, and is picked straight away.
 */
export function CategoryPicker({ kind, division, category, onChange, unsure, compact }: {
  kind: 'expense' | 'income'
  division: Division
  category: string
  onChange: (division: Division, category: string) => void
  unsure?: boolean
  compact?: boolean
}) {
  const { t } = useI18n()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const custom = useCustomCategories()
  const list: CustomCategory[] = custom.data ?? []
  const label = (k: string) => categoryLabel(k, list, (x) => t(x as DictKey))
  const divisions: Division[] = kind === 'income' ? ['income'] : [...EXPENSE_DIVISIONS]
  const [adding, setAdding] = useState<{ name: string; division: Division } | null>(null)
  // A deleted custom category still shows on old entries; keep it in the list so the select shows it.
  const options = categoriesIn(division, list)
  if (!options.includes(category)) options.push(category)

  const add = useMutation({
    mutationFn: async (a: { name: string; division: Division }) => {
      const { data, error } = await supabase.from('cost_categories').insert({ farm_id: farmId, division: a.division, name: a.name.trim() }).select('id, division').single()
      if (error) throw error
      return data
    },
    onSuccess: async (row) => {
      await qc.invalidateQueries({ queryKey: ['cost_categories'] })
      setAdding(null)
      onChange(row.division as Division, customKey(row.id))
    },
  })

  return (
    <div className={`cat-picker ${unsure ? 'unsure' : ''} ${compact ? 'compact' : ''}`}>
      <div className="grid2">
        {divisions.length > 1 && (
          <label>{t('rcDivision')}
            <select value={division} onChange={(e) => { const d = e.target.value as Division; onChange(d, categoriesIn(d, list)[0]) }}>
              {divisions.map((d) => <option key={d} value={d}>{t(`rcDiv_${d}` as DictKey)}</option>)}
            </select>
          </label>
        )}
        <label>{t('rcCategory')}
          <select value={category} onChange={(e) => {
            if (e.target.value === NEW) setAdding({ name: '', division })
            else onChange(division, e.target.value)
          }}>
            {options.map((k) => <option key={k} value={k}>{label(k)}</option>)}
            <option value={NEW}>{t('rcAddCategory')}</option>
          </select>
        </label>
      </div>
      {adding && (
        // Not a <form>: this sits inside other forms (the receipt and cost screens).
        <div className="subcard stack-tight new-cat" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (adding.name.trim()) add.mutate(adding) } }}>
          <strong>{t('rcNewCatTitle')}</strong>
          <label>{t('rcNewCatName')}<input autoFocus maxLength={60} value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} /></label>
          <label>{t('rcNewCatDivision')}
            <select value={adding.division} onChange={(e) => setAdding({ ...adding, division: e.target.value as Division })}>
              {divisions.map((d) => <option key={d} value={d}>{t(`rcDiv_${d}` as DictKey)}</option>)}
            </select>
          </label>
          <div className="btn-row">
            <button type="button" className="btn small" onClick={() => setAdding(null)}>{t('cancel')}</button>
            <button type="button" className="btn small primary" disabled={add.isPending || !adding.name.trim()} onClick={() => add.mutate(adding)}>{t('rcNewCatSave')}</button>
          </div>
          <ErrorText error={add.error} />
        </div>
      )}
    </div>
  )
}
