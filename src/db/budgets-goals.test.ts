import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Db } from './client'
import { createTestDb } from './test-utils'

let db: Db
vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  getDb: async () => db,
}))

const { listBudgetStatus, setBudget, copyBudgetsFromPreviousMonth, budgetLevel } = await import('./budgets')
const { listGoals, createGoal, updateGoal, deleteGoal, addContribution, listContributions, deleteContribution, goalProgress, monthsUntil } =
  await import('./goals')
const { createTransaction } = await import('./transactions')
const { setCategoryArchived } = await import('./categories')

const RAPPI = 1
const NEQUI = 3
const SALARIO = 1
const COMIDA = 4
const TRANSPORTE = 5
const OCIO = 11
const base = { description: null, to_account_id: null, category_id: null }

beforeEach(() => {
  db = createTestDb()
})

describe('presupuestos', () => {
  it('compara el tope contra los gastos del mes, sin contar ingresos ni transferencias', async () => {
    await setBudget(COMIDA, '2026-12', 600_000)
    await createTransaction({ ...base, date: '2026-12-02', kind: 'expense', amount: 100_000, account_id: RAPPI, category_id: COMIDA })
    await createTransaction({ ...base, date: '2026-12-20', kind: 'expense', amount: 50_000, account_id: NEQUI, category_id: COMIDA })
    await createTransaction({ ...base, date: '2026-11-30', kind: 'expense', amount: 999_000, account_id: RAPPI, category_id: COMIDA })
    await createTransaction({ ...base, date: '2026-12-05', kind: 'income', amount: 1_000_000, account_id: RAPPI, category_id: SALARIO })
    await createTransaction({ ...base, date: '2026-12-05', kind: 'transfer', amount: 70_000, account_id: RAPPI, to_account_id: NEQUI })

    const rows = await listBudgetStatus('2026-12')
    expect(rows).toHaveLength(11) // solo categorías de gasto (incluye "Pago de deudas")
    const comida = rows.find((r) => r.category_id === COMIDA)!
    expect(comida.budget).toBe(600_000)
    expect(comida.spent).toBe(150_000)
    expect(rows.find((r) => r.category_id === TRANSPORTE)!.budget).toBeNull()
  })

  it('actualiza el tope y lo elimina con 0', async () => {
    await setBudget(COMIDA, '2026-12', 600_000)
    await setBudget(COMIDA, '2026-12', 650_000)
    expect((await listBudgetStatus('2026-12')).find((r) => r.category_id === COMIDA)!.budget).toBe(650_000)
    await setBudget(COMIDA, '2026-12', 0)
    expect((await listBudgetStatus('2026-12')).find((r) => r.category_id === COMIDA)!.budget).toBeNull()
  })

  it('no acepta presupuesto en categorías de ingreso', async () => {
    await expect(setBudget(SALARIO, '2026-12', 1000)).rejects.toThrow(/gasto/)
  })

  it('copia el mes anterior sin pisar lo ya definido ni categorías archivadas', async () => {
    await setBudget(COMIDA, '2026-11', 500_000)
    await setBudget(TRANSPORTE, '2026-11', 200_000)
    await setBudget(OCIO, '2026-11', 100_000)
    await setCategoryArchived(OCIO, true)
    await setBudget(TRANSPORTE, '2026-12', 250_000)

    expect(await copyBudgetsFromPreviousMonth('2026-12')).toBe(1)
    const rows = await listBudgetStatus('2026-12')
    expect(rows.find((r) => r.category_id === COMIDA)!.budget).toBe(500_000)
    expect(rows.find((r) => r.category_id === TRANSPORTE)!.budget).toBe(250_000)
    expect(rows.find((r) => r.category_id === OCIO)).toBeUndefined()
    // Repetir no copia nada más
    expect(await copyBudgetsFromPreviousMonth('2026-12')).toBe(0)
  })

  it('copia cruzando el año (enero toma diciembre)', async () => {
    await setBudget(COMIDA, '2026-12', 500_000)
    expect(await copyBudgetsFromPreviousMonth('2027-01')).toBe(1)
  })

  it('muestra categorías archivadas solo si tienen tope ese mes', async () => {
    await setBudget(OCIO, '2026-12', 100_000)
    await setCategoryArchived(OCIO, true)
    expect((await listBudgetStatus('2026-12')).find((r) => r.category_id === OCIO)?.archived).toBe(true)
    expect((await listBudgetStatus('2027-01')).find((r) => r.category_id === OCIO)).toBeUndefined()
  })

  it('nivel: verde < 80 %, amarillo 80–100 %, rojo > 100 %', () => {
    expect(budgetLevel(79_999, 100_000)).toBe('ok')
    expect(budgetLevel(80_000, 100_000)).toBe('warning')
    expect(budgetLevel(100_000, 100_000)).toBe('warning')
    expect(budgetLevel(100_001, 100_000)).toBe('over')
  })
})

describe('metas', () => {
  it('lista el seed con ahorro 0', async () => {
    const goals = await listGoals()
    expect(goals.map((g) => g.name)).toEqual(['Fondo de emergencia', 'Meta concreta', 'Inversión'])
    expect(goals.every((g) => g.saved === 0 && g.status === 'active')).toBe(true)
  })

  it('suma aportes y resta retiros', async () => {
    await addContribution(1, { date: '2026-12-01', amount: 300_000, note: ' Prima ' })
    await addContribution(1, { date: '2026-12-10', amount: -50_000, note: null })
    const [goal] = await listGoals()
    expect(goal.saved).toBe(250_000)
    expect(goal.contribution_count).toBe(2)
    const history = await listContributions(1)
    expect(history.map((c) => c.amount)).toEqual([-50_000, 300_000])
    expect(history[1].note).toBe('Prima')
  })

  it('no deja retirar más de lo ahorrado ni borrar un aporte que deje la meta en negativo', async () => {
    const id = await addContribution(1, { date: '2026-12-01', amount: 100_000, note: null })
    await expect(addContribution(1, { date: '2026-12-02', amount: -100_001, note: null })).rejects.toThrow(/retirar/)
    await addContribution(1, { date: '2026-12-02', amount: -60_000, note: null })
    await expect(deleteContribution(id)).rejects.toThrow(/negativo/)
  })

  it('no borra metas con aportes', async () => {
    await addContribution(2, { date: '2026-12-01', amount: 1, note: null })
    await expect(deleteGoal(2)).rejects.toThrow(/archívala/)
    const id = await createGoal({ name: 'Viaje', target_amount: 3_000_000, target_date: '2027-06-30', color: '#000', status: 'active' })
    await deleteGoal(id)
    expect((await listGoals()).find((g) => g.id === id)).toBeUndefined()
  })

  it('edita la meta y ordena activas antes que cumplidas y archivadas', async () => {
    await updateGoal(1, { name: 'Fondo', target_amount: 5_000_000, target_date: null, color: null, status: 'done' })
    await updateGoal(2, { name: 'Meta concreta', target_amount: 0, target_date: '', color: null, status: 'archived' })
    const goals = await listGoals()
    expect(goals.map((g) => g.id)).toEqual([3, 1, 2])
    expect(goals[1].target_amount).toBe(5_000_000)
    expect(goals[2].target_date).toBeNull()
  })

  it('cuenta los meses que quedan incluyendo el actual', () => {
    expect(monthsUntil('2027-06-30', '2026-12-11')).toBe(7)
    expect(monthsUntil('2027-06-05', '2026-12-11')).toBe(6)
    expect(monthsUntil('2026-12-20', '2026-12-11')).toBe(1)
    expect(monthsUntil('2026-12-11', '2026-12-11')).toBe(1)
    expect(monthsUntil('2026-12-10', '2026-12-11')).toBe(0)
  })

  it('calcula porcentaje, faltante y cuánto aportar por mes', () => {
    const p = goalProgress({ saved: 1_000_000, target_amount: 4_500_000, target_date: '2027-06-30' }, '2026-12-11')
    expect(p).toEqual({ saved: 1_000_000, remaining: 3_500_000, percent: 22, reached: false, monthsLeft: 7, perMonth: 500_000, overdue: false })
    expect(goalProgress({ saved: 0, target_amount: 1_000, target_date: '2026-01-01' }, '2026-12-11').overdue).toBe(true)
    const done = goalProgress({ saved: 5_000, target_amount: 4_000, target_date: '2027-01-01' }, '2026-12-11')
    expect(done.reached).toBe(true)
    expect(done.remaining).toBe(0)
    expect(done.perMonth).toBeNull()
    // Sin objetivo definido (seed) no hay porcentaje
    expect(goalProgress({ saved: 10, target_amount: 0, target_date: null }, '2026-12-11').percent).toBe(0)
  })
})
