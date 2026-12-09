import { addDays } from './dates'

// Planning tasks by day: is a day already taken, and which day is free next.
// A task can be for the morning, the afternoon, or any time of its day (time_of_day null).

export type Half = 'morning' | 'afternoon'
export interface DayTask { id: string; due_date: string | null; time_of_day: string | null; title: string }

/** The other open tasks on that day (leaving out the task being edited). */
export function tasksOn<T extends DayTask>(tasks: T[], date: string, excludeId?: string): T[] {
  return tasks.filter((x) => x.due_date === date && x.id !== excludeId)
}

/** Does a new task on this day (and half) need a warning? Not when the chosen half is still free. */
export function clashes(others: DayTask[], half: Half | null): boolean {
  if (others.length === 0) return false
  if (!half) return true
  return others.some((o) => o.time_of_day === half)
}

/** The half of the day nobody has taken yet, if one is free. */
export function freeHalf(others: DayTask[]): Half | null {
  const used = new Set(others.map((o) => o.time_of_day))
  if (!used.has('morning')) return 'morning'
  if (!used.has('afternoon')) return 'afternoon'
  return null
}

/** The first day after `from` with no tasks at all (looks up to 90 days ahead). */
export function nextFreeDay(tasks: DayTask[], from: string, excludeId?: string): string {
  const taken = new Set(tasks.filter((x) => x.id !== excludeId && x.due_date).map((x) => x.due_date))
  let d = addDays(from, 1)
  for (let i = 0; i < 90 && taken.has(d); i++) d = addDays(d, 1)
  return d
}

/** The weeks of a month for a calendar (Monday first). Days outside the month are null. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const lead = (first.getUTCDay() + 6) % 7
  const cells: (string | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= days; d++) cells.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  while (cells.length % 7) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}
