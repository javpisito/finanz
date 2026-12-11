import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Db } from './client'
import { createTestDb } from './test-utils'
import type { RecurringIncomeInput } from '../types'

let db: Db
vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  getDb: async () => db,
}))

const { confirmIncome, listPendingIncomes, saveRecurringIncome, scheduledDates, setRecurringIncomeActive, skipIncome } =
  await import('./incomes')
const { listAccounts } = await import('./accounts')
const { deleteTransaction, updateTransaction } = await import('./transactions')
const { createCategory, deleteCategory } = await import('./categories')

const SALARIO = 1
const FREELANCE = 2
const COMIDA = 4
const BANCOLOMBIA = 2
const NEQUI = 3

const salary: RecurringIncomeInput = {
  category_id: SALARIO,
  amount: 1_500_000,
  account_id: BANCOLOMBIA,
  frequency: 'biweekly',
  day1: 15,
  day2: 30,
  start_date: '2026-12-01',
}

beforeEach(() => {
  db = createTestDb()
})

const idOf = async () => (await db.select<{ id: number }[]>('SELECT id FROM recurring_incomes WHERE category_id = $1', [SALARIO]))[0].id

describe('fechas esperadas', () => {
  it('quincenal: dos fechas al mes, y en febrero el 30 cae el 28', () => {
    expect(scheduledDates(salary, '2027-02')).toEqual([
      '2026-12-15', '2026-12-30', '2027-01-15', '2027-01-30', '2027-02-15', '2027-02-28',
    ])
  })

  it('mensual y desde la fecha de inicio', () => {
    expect(scheduledDates({ frequency: 'monthly', day1: 5, day2: null, start_date: '2026-12-11' }, '2027-02')).toEqual([
      '2027-01-05', '2027-02-05',
    ])
  })

  it('si los dos días caen en la misma fecha, cuenta una sola', () => {
    expect(scheduledDates({ frequency: 'biweekly', day1: 30, day2: 31, start_date: '2027-02-01' }, '2027-02')).toEqual(['2027-02-28'])
  })
})

describe('ingresos fijos', () => {
  it('quedan pendientes, también los de meses anteriores, hasta que se confirman', async () => {
    await saveRecurringIncome(salary)
    const pending = await listPendingIncomes('2027-01', '2027-01-20')
    expect(pending.map((p) => [p.scheduled_date, p.late])).toEqual([
      ['2026-12-15', true],
      ['2026-12-30', true],
      ['2027-01-15', true],
      ['2027-01-30', false],
    ])
    expect(pending[0]).toMatchObject({ name: 'Salario', amount: 1_500_000, account_id: BANCOLOMBIA })
  })

  it('"Ya me llegó" registra el ingreso con el monto real y cierra esa fecha', async () => {
    await saveRecurringIncome(salary)
    const id = await idOf()
    await confirmIncome(id, '2026-12-15', { date: '2026-12-16', amount: 1_480_000, account_id: NEQUI, description: null })
    const pending = await listPendingIncomes('2026-12', '2026-12-20')
    expect(pending.map((p) => p.scheduled_date)).toEqual(['2026-12-30'])
    expect((await listAccounts()).find((a) => a.id === NEQUI)?.balance).toBe(1_480_000)
    await expect(
      confirmIncome(id, '2026-12-15', { date: '2026-12-16', amount: 1, account_id: NEQUI, description: null }),
    ).rejects.toThrow(/ya estaba confirmado/)
  })

  it('si se borra el movimiento o deja de ser ingreso, la fecha vuelve a quedar pendiente', async () => {
    await saveRecurringIncome(salary)
    const id = await idOf()
    const txA = await confirmIncome(id, '2026-12-15', { date: '2026-12-15', amount: 1_500_000, account_id: BANCOLOMBIA, description: null })
    const txB = await confirmIncome(id, '2026-12-30', { date: '2026-12-30', amount: 1_500_000, account_id: BANCOLOMBIA, description: null })
    expect(await listPendingIncomes('2026-12', '2026-12-31')).toHaveLength(0)
    await deleteTransaction(txA)
    await updateTransaction(txB, {
      date: '2026-12-30', kind: 'expense', amount: 1_500_000, account_id: BANCOLOMBIA, to_account_id: null, category_id: COMIDA, description: null,
    })
    expect((await listPendingIncomes('2026-12', '2026-12-31')).map((p) => p.scheduled_date)).toEqual(['2026-12-15', '2026-12-30'])
  })

  it('"No va a llegar" descarta solo esa fecha', async () => {
    await saveRecurringIncome(salary)
    await skipIncome(await idOf(), '2026-12-15')
    expect((await listPendingIncomes('2026-12', '2026-12-20')).map((p) => p.scheduled_date)).toEqual(['2026-12-30'])
  })

  it('se puede dejar de esperar y volver a esperar', async () => {
    await saveRecurringIncome(salary)
    const id = await idOf()
    await setRecurringIncomeActive(id, false)
    expect(await listPendingIncomes('2026-12', '2026-12-20')).toHaveLength(0)
    await setRecurringIncomeActive(id, true)
    expect(await listPendingIncomes('2026-12', '2026-12-20')).toHaveLength(2)
  })

  it('hay uno por fuente: guardar de nuevo lo actualiza', async () => {
    await saveRecurringIncome(salary)
    await saveRecurringIncome({ ...salary, frequency: 'monthly', day1: 1, day2: null, amount: 3_000_000 })
    const pending = await listPendingIncomes('2026-12', '2026-12-20')
    expect(pending).toHaveLength(1)
    expect(pending[0]).toMatchObject({ scheduled_date: '2026-12-01', amount: 3_000_000 })
  })

  it('ordena la quincena y valida los datos', async () => {
    await saveRecurringIncome({ ...salary, category_id: FREELANCE, day1: 30, day2: 15 })
    const [r] = await db.select<{ day1: number; day2: number }[]>('SELECT day1, day2 FROM recurring_incomes')
    expect([r.day1, r.day2]).toEqual([15, 30])
    await expect(saveRecurringIncome({ ...salary, category_id: COMIDA })).rejects.toThrow(/fuentes de ingreso/)
    await expect(saveRecurringIncome({ ...salary, day2: null })).rejects.toThrow(/dos días/)
    await expect(saveRecurringIncome({ ...salary, day2: 15 })).rejects.toThrow(/distintos/)
    await expect(saveRecurringIncome({ ...salary, amount: 0 })).rejects.toThrow(/cuánto/)
  })
  it('al borrar una fuente sin movimientos se borra también su ingreso fijo', async () => {
    const id = await createCategory({ name: 'Arriendo local', kind: 'income', color: null, icon: null })
    await saveRecurringIncome({ ...salary, category_id: id, frequency: 'monthly', day2: null })
    const [r] = await db.select<{ id: number }[]>('SELECT id FROM recurring_incomes WHERE category_id = $1', [id])
    await skipIncome(r.id, '2026-12-15')
    await deleteCategory(id)
    expect(await db.select('SELECT * FROM recurring_incomes WHERE category_id = $1', [id])).toHaveLength(0)
  })
})
