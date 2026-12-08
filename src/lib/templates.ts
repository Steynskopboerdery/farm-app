// Saved record templates: a spray mix, fertiliser blend or dose you record often. "Use" fills the form.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useFarmId } from '../farm/FarmProvider'
import { supabase, type Tables } from './supabase'
import type { Json } from './database.types'

export type TemplateKind = 'spray' | 'fertiliser' | 'dosing' | 'vaccination'
export type Template = Tables<'record_templates'>

export function useTemplates(kind: TemplateKind) {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['record_templates', farmId, kind],
    queryFn: async () => {
      const { data, error } = await supabase.from('record_templates').select('*').eq('farm_id', farmId).eq('kind', kind).is('deleted_at', null).order('name')
      if (error) throw new Error(error.message)
      return data ?? []
    },
  })
}

export function useTemplateActions(kind: TemplateKind) {
  const farmId = useFarmId()
  const qc = useQueryClient()
  const done = () => qc.invalidateQueries({ queryKey: ['record_templates', farmId, kind] })
  return {
    async save(name: string, data: Record<string, unknown>) {
      const { error } = await supabase.from('record_templates').insert({ farm_id: farmId, kind, name: name.trim().slice(0, 60), data: data as Json })
      if (error) throw new Error(error.message)
      await done()
    },
    async remove(id: string) {
      const { error } = await supabase.from('record_templates').update({ deleted_at: new Date().toISOString() }).eq('id', id)
      if (error) throw new Error(error.message)
      await done()
    },
  }
}

/** Template values are stored as text; drop empty ones so a template never wipes what is already typed. */
export function cleanTemplate(data: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(data)) if (v != null && String(v).trim() !== '') out[k] = String(v)
  return out
}
