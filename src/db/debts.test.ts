import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Db } from './client'
import { createTestDb } from './test-utils'
import type { DebtInput } from '../types'

let db: Db
vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  getDb: async () => db,
}))

const { createDebt, deleteDebt, dueDateIn, listDebts, payDebt, summarizeDebts, updateDebt } = await import('./debts')
const { listAccounts } = await import('./accounts')
const { listTransactions, updateTransaction } = await import('./transactions')
const { getPeriodTotals } = await import('./reports')

const BANCOLOMBIA = 2
const NEQUI = 3
const HOGAR = 6
const PAGO_DEUDAS = 14
const ME_PAGARON = 15

const card: DebtInput = {
  name: 'Tarjeta RappiPay',
  direction: 'owe',
  kind: 'balance',
  amount: 1_200_000,
  installment: 300_000,
  due_day: 5,
  category_id: PAGO_DEUDAS,
  note: null,
}
const rent: DebtInput = { ...card, name: 'Arriendo', kind: 'monthly', amount: 800_000, installment: null, due_day: 1, category_id: HOGAR }
const loan: DebtInput = { ...card, name: 'Préstamo a Camilo', direction: 'owed', amount: 200_000, installment: null, due_day: null, category_id: ME_PAGARON }

const pay = (id: number, amount: number, date = '2026-12-03', account_id = BANCOLOMBIA) =>
  payDebt(id, { date, amount, account_id, description: null })

beforeEach(() => {
  db = createTestDb()
})

// Las deudas se registran con la fecha real; para las pruebas se ponen como registradas en octubre de 2026
async function created(id: Promise<number>, at = '2026-10-01 08:00:00') {
  const n = await id
  await db.execute('UPDATE debts SET created_at = $1 WHERE id = $2', [at, n])
  return n
}

describe('deudas', () => {
  it('cada deuda trae el color que la persona le puso a su categoría', async () => {
    await db.execute("UPDATE categories SET color = '#123456' WHERE id = $1", [HOGAR])
    await created(createDebt(rent))
    const [d] = await listDebts('2026-12', '2026-12-11')
    expect(d.category_color).toBe('#123456')
  })

  it('la fecha de pago se ajusta a meses cortos', () => {
    expect(dueDateIn('2027-02', 31)).toBe('2027-02-28')
    expect(dueDateIn('2026-12', 5)).toBe('2026-12-05')
  })

  it('un pago baja el saldo de la deuda y el de la cuenta, y cuenta como gasto', async () => {
    const id = await created(createDebt(card))
    await pay(id, 300_000)
    const [d] = await listDebts('2026-12', '2026-12-11')
    expect(d).toMatchObject({ paid_total: 300_000, paid_month: 300_000, remaining: 900_000, expected: 300_000, state: 'paid' })

    const bancolombia = (await listAccounts()).find((a) => a.id === BANCOLOMBIA)
    expect(bancolombia?.balance).toBe(-300_000)
    expect(await getPeriodTotals('2026-12')).toEqual({ income: 0, expense: 300_000 })

    const [t] = await listTransactions()
    expect(t).toMatchObject({ kind: 'expense', category_id: PAGO_DEUDAS, debt_id: id, debt_name: 'Tarjeta RappiPay' })
  })

  it('no deja pagar más de lo que falta ni pagar una deuda saldada', async () => {
    const id = await created(createDebt({ ...card, amount: 500_000 }))
    await expect(pay(id, 600_000)).rejects.toThrow(/más de lo que falta/)
    await pay(id, 500_000)
    await expect(pay(id, 1)).rejects.toThrow(/saldada/)
  })

  it('estado del mes: pendiente antes de la fecha, vencido después', async () => {
    await created(createDebt(rent)) // día 1
    await created(createDebt(card)) // día 5
    const before = await listDebts('2026-12', '2026-12-01')
    expect(before.map((d) => [d.name, d.state])).toEqual([
      ['Arriendo', 'pending'],
      ['Tarjeta RappiPay', 'pending'],
    ])
    const after = await listDebts('2026-12', '2026-12-11')
    expect(after.map((d) => d.state)).toEqual(['late', 'late'])
  })

  it('un pago fijo queda al día solo en el mes en que se pagó', async () => {
    const id = await created(createDebt(rent))
    await pay(id, 800_000, '2026-12-01')
    expect((await listDebts('2026-12', '2026-12-11'))[0].state).toBe('paid')
    expect((await listDebts('2027-01', '2027-01-02'))[0].state).toBe('late')
  })

  it('la cuota del último mes no pasa de lo que faltaba', async () => {
    const id = await created(createDebt({ ...card, amount: 400_000 }))
    await pay(id, 300_000, '2026-11-05')
    const [d] = await listDebts('2026-12', '2026-12-01')
    expect(d).toMatchObject({ remaining: 100_000, expected: 100_000, state: 'pending' })
    await pay(id, 100_000, '2026-12-02')
    const [after] = await listDebts('2026-12', '2026-12-11')
    expect(after).toMatchObject({ remaining: 0, state: 'paid' })
  })

  it('lo que me deben entra como ingreso a la cuenta', async () => {
    const id = await created(createDebt(loan))
    await pay(id, 50_000, '2026-12-03', NEQUI)
    const [d] = await listDebts('2026-12', '2026-12-11')
    expect(d).toMatchObject({ remaining: 150_000, state: 'none' })
    const nequi = (await listAccounts()).find((a) => a.id === NEQUI)
    expect(nequi?.balance).toBe(50_000)
  })

  it('resumen para repartir el mes', async () => {
    await created(createDebt(card))
    const rentId = await created(createDebt(rent))
    await created(createDebt(loan))
    await pay(rentId, 800_000, '2026-12-01')
    const summary = summarizeDebts(await listDebts('2026-12', '2026-12-11'))
    expect(summary).toEqual({ toPayMonth: 300_000, toCollectMonth: 0, owedByMe: 1_200_000, owedToMe: 200_000 })
  })

  it('no cobra el mes en que se registró si ya había pasado el día de pago', async () => {
    const id = await created(createDebt(card), '2026-12-11 09:00:00') // día de pago: 5
    expect((await listDebts('2026-12', '2026-12-11'))[0]).toMatchObject({ expected: null, state: 'none' })
    expect((await listDebts('2027-01', '2027-01-02'))[0]).toMatchObject({ expected: 300_000, state: 'pending' })
    expect((await listDebts('2026-11', '2026-12-11'))[0].state).toBe('none')
    // Si igual paga ese mes, se ve el pago
    await pay(id, 300_000, '2026-12-11')
    expect((await listDebts('2026-12', '2026-12-11'))[0].state).toBe('paid')
  })

  it('valida categoría, tipo y día de pago', async () => {
    await expect(createDebt({ ...card, category_id: ME_PAGARON })).rejects.toThrow(/categoría/)
    await expect(createDebt({ ...loan, kind: 'monthly', due_day: 3 })).rejects.toThrow(/solo para lo que tú pagas/)
    await expect(createDebt({ ...rent, due_day: null })).rejects.toThrow(/día del mes/)
    await expect(createDebt({ ...card, due_day: 32 })).rejects.toThrow(/entre 1 y 31/)
  })

  it('con pagos no se borra ni cambia de dirección', async () => {
    const id = await created(createDebt(card))
    await pay(id, 100_000)
    await expect(deleteDebt(id)).rejects.toThrow(/archívala/)
    await expect(updateDebt(id, { ...card, direction: 'owed', category_id: ME_PAGARON })).rejects.toThrow(/ya tiene pagos/)
    const empty = await created(createDebt(rent))
    await deleteDebt(empty)
    expect(await listDebts('2026-12', '2026-12-11')).toHaveLength(1)
  })

  it('si un pago se cambia a "entre cuentas", deja de contar para la deuda', async () => {
    const id = await created(createDebt(card))
    const txId = await pay(id, 100_000)
    await updateTransaction(txId, {
      date: '2026-12-03', kind: 'transfer', amount: 100_000, account_id: BANCOLOMBIA, to_account_id: NEQUI, category_id: null, description: null,
    })
    expect((await listDebts('2026-12', '2026-12-11'))[0].paid_total).toBe(0)
  })
})
