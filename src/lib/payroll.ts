// Payroll, payees and bank statement lines (owners only).
import { useQuery } from '@tanstack/react-query'
import { logUsage, openFarmId, screenName } from './usage'
import { useFarmId } from '../farm/FarmProvider'
import { supabase, type Tables } from './supabase'

export type StaffPay = Tables<'staff_pay'>
export type PayRun = Tables<'pay_runs'>
export type PayLine = Tables<'pay_lines'>
export type Payee = Tables<'payees'>
export type BankLine = Tables<'bank_lines'>

async function rows<T>(p: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data ?? []
}

export function useStaffPay() {
  const farmId = useFarmId()
  return useQuery({ queryKey: ['staff_pay', farmId], queryFn: () => rows(supabase.from('staff_pay').select('*').eq('farm_id', farmId)) })
}

export function usePayRuns() {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['pay_runs', farmId],
    queryFn: () => rows(supabase.from('pay_runs').select('*').eq('farm_id', farmId).is('deleted_at', null).order('period_start', { ascending: false })),
  })
}

export function usePayLines(runId?: string) {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['pay_lines', farmId, runId ?? 'all'],
    queryFn: () => {
      const q = supabase.from('pay_lines').select('*').eq('farm_id', farmId)
      return rows(runId ? q.eq('pay_run_id', runId) : q)
    },
  })
}

export function usePayees() {
  const farmId = useFarmId()
  return useQuery({ queryKey: ['payees', farmId], queryFn: () => rows(supabase.from('payees').select('*').eq('farm_id', farmId).is('deleted_at', null).order('name')) })
}

export function useBankLines() {
  const farmId = useFarmId()
  return useQuery({ queryKey: ['bank_lines', farmId], queryFn: () => rows(supabase.from('bank_lines').select('*').eq('farm_id', farmId).order('date', { ascending: false }).limit(1000)) })
}

/** Every worker's diary entries in a period (for days and hours worked). */
export function useDiaryBetween(from: string, to: string) {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['work_diary', farmId, 'between', from, to],
    queryFn: () => rows(supabase.from('work_diary').select('staff_id, date, hours').eq('farm_id', farmId).is('deleted_at', null).gte('date', from).lte('date', to)),
  })
}

/** Saves text as a file on the phone or computer. */
export function downloadText(name: string, text: string, type = 'text/csv') {
  logUsage(openFarmId(), screenName(location.pathname), 'export')
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
