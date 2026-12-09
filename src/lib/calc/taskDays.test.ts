import { describe, expect, it } from 'vitest'
import { clashes, freeHalf, monthGrid, nextFreeDay, tasksOn } from './taskDays'

const t = (id: string, due_date: string | null, time_of_day: string | null = null) => ({ id, due_date, time_of_day, title: id })

describe('task days', () => {
  const tasks = [t('a', '2026-12-10'), t('b', '2026-12-11', 'morning'), t('c', '2026-12-12'), t('d', null)]

  it('finds the other tasks on a day, leaving out the one being edited', () => {
    expect(tasksOn(tasks, '2026-12-10').map((x) => x.id)).toEqual(['a'])
    expect(tasksOn(tasks, '2026-12-10', 'a')).toEqual([])
  })

  it('warns unless the chosen half of the day is free', () => {
    expect(clashes([], null)).toBe(false)
    expect(clashes([t('b', '2026-12-11', 'morning')], null)).toBe(true)
    expect(clashes([t('b', '2026-12-11', 'morning')], 'morning')).toBe(true)
    expect(clashes([t('b', '2026-12-11', 'morning')], 'afternoon')).toBe(false)
    expect(clashes([t('a', '2026-12-10')], 'afternoon')).toBe(false)
  })

  it('suggests the free half', () => {
    expect(freeHalf([t('b', 'x', 'morning')])).toBe('afternoon')
    expect(freeHalf([t('b', 'x', 'morning'), t('e', 'x', 'afternoon')])).toBe(null)
    expect(freeHalf([t('a', 'x')])).toBe('morning')
  })

  it('finds the next day without tasks', () => {
    expect(nextFreeDay(tasks, '2026-12-09')).toBe('2026-12-13')
    expect(nextFreeDay(tasks, '2026-12-12')).toBe('2026-12-13')
    expect(nextFreeDay(tasks, '2026-12-09', 'a')).toBe('2026-12-10')
  })

  it('lays out a month starting on Monday', () => {
    const dec = monthGrid(2026, 12) // 1 Dec 2026 is a Tuesday
    expect(dec[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(dec.flat().filter(Boolean)).toHaveLength(31)
    expect(dec.every((w) => w.length === 7)).toBe(true)
    expect(monthGrid(2027, 2).flat().filter(Boolean)).toHaveLength(28)
  })
})
