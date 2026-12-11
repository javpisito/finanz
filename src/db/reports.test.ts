import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Db } from './client'
import { createTestDb } from './test-utils'

let db: Db
vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  getDb: async () => db,
}))

const { getPeriodTotals, getMonthlyTotals, getLastMonths, getTotalsByCategory, compareByCategory, groupSmallest } =
  await import('./reports')
const { createTransaction } = await import('./transactions')

const RAPPI = 1
const BANCOLOMBIA = 2
const NEQUI = 3
const SALARIO = 1
const FREELANCE = 2
const COMIDA = 4
const TRANSPORTE = 5
const base = { description: null, to_account_id: null, category_id: null }

const tx = (date: string, kind: 'income' | 'expense', amount: number, category_id: number, account_id = RAPPI) =>
  createTransaction({ ...base, date, kind, amount, account_id, category_id })

beforeEach(async () => {
  db = createTestDb()
  await tx('2026-10-15', 'expense', 40_000, COMIDA)
  await tx('2026-11-01', 'income', 2_000_000, SALARIO, BANCOLOMBIA)
  await tx('2026-11-20', 'expense', 100_000, COMIDA)
  await tx('2026-12-01', 'income', 2_000_000, SALARIO, BANCOLOMBIA)
  await tx('2026-12-10', 'income', 500_000, FREELANCE)
  await tx('2026-12-03', 'expense', 150_000, COMIDA)
  await tx('2026-12-05', 'expense', 80_000, TRANSPORTE, NEQUI)
  await tx('2025-12-05', 'expense', 999, COMIDA)
  await createTransaction({ ...base, date: '2026-12-06', kind: 'transfer', amount: 700_000, account_id: BANCOLOMBIA, to_account_id: NEQUI })
})

describe('reportes', () => {
  it('totales de un mes y de un año, sin transferencias', async () => {
    expect(await getPeriodTotals('2026-12')).toEqual({ income: 2_500_000, expense: 230_000 })
    expect(await getPeriodTotals('2026')).toEqual({ income: 4_500_000, expense: 370_000 })
    expect(await getPeriodTotals('2027-01')).toEqual({ income: 0, expense: 0 })
  })

  it('rechaza periodos mal formados', async () => {
    await expect(getPeriodTotals("2026' OR 1=1")).rejects.toThrow(/Periodo/)
  })

  it('totales mensuales rellenan los meses vacíos y cruzan el año', async () => {
    const months = await getMonthlyTotals('2026-09', '2027-01')
    expect(months.map((m) => m.month)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01'])
    expect(months[0]).toEqual({ month: '2026-09', income: 0, expense: 0 })
    expect(months[3]).toEqual({ month: '2026-12', income: 2_500_000, expense: 230_000 })
  })

  it('últimos 6 meses terminando en el mes elegido', async () => {
    const months = await getLastMonths('2026-12', 6)
    expect(months).toHaveLength(6)
    expect(months[0].month).toBe('2026-07')
    expect(months[5].month).toBe('2026-12')
  })

  it('gastos e ingresos por categoría, de mayor a menor', async () => {
    const expenses = await getTotalsByCategory('2026-12')
    expect(expenses.map((r) => [r.name, r.amount])).toEqual([
      ['Comida', 150_000],
      ['Transporte y moto', 80_000],
    ])
    expect((await getTotalsByCategory('2026', 'income')).map((r) => r.amount)).toEqual([4_000_000, 500_000])
  })

  it('compara dos meses por categoría', async () => {
    const rows = compareByCategory(await getTotalsByCategory('2026-11'), await getTotalsByCategory('2026-12'))
    expect(rows.map((r) => [r.name, r.a, r.b, r.diff])).toEqual([
      ['Comida', 100_000, 150_000, 50_000],
      ['Transporte y moto', 0, 80_000, 80_000],
    ])
  })

  it('agrupa las categorías pequeñas en "Otros"', () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ category_id: i + 1, name: `C${i}`, color: null, icon: null, amount: 100 - i }))
    const grouped = groupSmallest(rows, 6)
    expect(grouped).toHaveLength(6)
    expect(grouped[5].name).toBe('Otros (3)')
    expect(grouped[5].amount).toBe(95 + 94 + 93)
    expect(groupSmallest(rows.slice(0, 6), 6)).toHaveLength(6)
  })
})
