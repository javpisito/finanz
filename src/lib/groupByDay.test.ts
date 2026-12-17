import { describe, expect, it } from 'vitest'
import { groupByDay } from './groupByDay'

const tx = (id: number, date: string, kind: 'income' | 'expense' | 'transfer', amount: number) => ({ id, date, kind, amount })

describe('groupByDay', () => {
  it('agrupa por día, el más reciente primero, con el neto del día', () => {
    const groups = groupByDay([
      tx(1, '2026-12-17', 'expense', 10_000),
      tx(2, '2026-12-17', 'income', 50_000),
      tx(3, '2026-12-16', 'transfer', 20_000),
    ])
    expect(groups.map((g) => g.date)).toEqual(['2026-12-17', '2026-12-16'])
    expect(groups[0].net).toBe(40_000)
    expect(groups[0].items.map((t) => t.id)).toEqual([1, 2])
    expect(groups[1].net).toBe(0)
  })

  it('ordena por fecha aunque lleguen mezclados', () => {
    const groups = groupByDay([tx(1, '2026-12-01', 'expense', 1), tx(2, '2026-12-05', 'expense', 1), tx(3, '2026-12-01', 'expense', 1)])
    expect(groups.map((g) => [g.date, g.items.length])).toEqual([
      ['2026-12-05', 1],
      ['2026-12-01', 2],
    ])
  })
})
