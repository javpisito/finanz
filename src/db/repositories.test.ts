import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Db } from './client'
import { createTestDb } from './test-utils'

let db: Db
vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  getDb: async () => db,
}))

const { listAccounts, createAccount, deleteAccount, setAccountArchived, updateAccount, getTotalBalance } =
  await import('./accounts')
const { listCategories, createCategory, deleteCategory } = await import('./categories')
const { listTransactions, createTransaction, updateTransaction, deleteTransaction, summarize } =
  await import('./transactions')

// Ids del seed
const RAPPI = 1
const BANCOLOMBIA = 2
const NEQUI = 3
const SALARIO = 1
const COMIDA = 4
const TRANSPORTE = 5

const base = { description: null, to_account_id: null, category_id: null }

beforeEach(() => {
  db = createTestDb()
})

describe('cuentas', () => {
  it('lista el seed con saldo 0', async () => {
    const accounts = await listAccounts()
    expect(accounts.map((a) => a.name)).toEqual(['RappiPay', 'Bancolombia', 'Nequi', 'Efectivo'])
    expect(accounts.every((a) => a.balance === 0 && a.archived === false)).toBe(true)
  })

  it('calcula el saldo con ingresos, gastos y transferencias', async () => {
    await updateAccount(BANCOLOMBIA, { name: 'Bancolombia', type: 'bank', initial_balance: 100_000 })
    await createTransaction({ ...base, date: '2026-12-01', kind: 'income', amount: 2_000_000, account_id: BANCOLOMBIA, category_id: SALARIO })
    await createTransaction({ ...base, date: '2026-12-02', kind: 'expense', amount: 50_000, account_id: BANCOLOMBIA, category_id: COMIDA })
    await createTransaction({ ...base, date: '2026-12-03', kind: 'transfer', amount: 300_000, account_id: BANCOLOMBIA, to_account_id: NEQUI })
    await createTransaction({ ...base, date: '2026-12-04', kind: 'expense', amount: 20_000, account_id: NEQUI, category_id: TRANSPORTE })

    const byId = Object.fromEntries((await listAccounts()).map((a) => [a.id, a]))
    expect(byId[BANCOLOMBIA].balance).toBe(100_000 + 2_000_000 - 50_000 - 300_000)
    expect(byId[NEQUI].balance).toBe(300_000 - 20_000)
    expect(byId[NEQUI].transaction_count).toBe(2)
    // La transferencia no cambia el total
    expect(await getTotalBalance()).toBe(100_000 + 2_000_000 - 50_000 - 20_000)
  })

  it('no borra cuentas con movimientos, pero sí las archiva', async () => {
    await createTransaction({ ...base, date: '2026-12-03', kind: 'transfer', amount: 1, account_id: RAPPI, to_account_id: NEQUI })
    await expect(deleteAccount(NEQUI)).rejects.toThrow(/archívala/)
    await setAccountArchived(NEQUI, true)
    expect((await listAccounts()).map((a) => a.id)).not.toContain(NEQUI)
    expect((await listAccounts({ includeArchived: true })).find((a) => a.id === NEQUI)?.archived).toBe(true)
  })

  it('borra una cuenta sin movimientos', async () => {
    const id = await createAccount({ name: '  Davivienda ', type: 'bank', initial_balance: 0 })
    expect((await listAccounts()).find((a) => a.id === id)?.name).toBe('Davivienda')
    await deleteAccount(id)
    expect((await listAccounts()).find((a) => a.id === id)).toBeUndefined()
  })

  it('exige nombre', async () => {
    await expect(createAccount({ name: '  ', type: 'cash', initial_balance: 0 })).rejects.toThrow(/nombre/)
  })
})

describe('categorías', () => {
  it('filtra por tipo', async () => {
    expect(await listCategories({ kind: 'income' })).toHaveLength(4)
    // La categoría de salario es genérica, sin nombre de empresa
    expect((await listCategories({ kind: 'income' })).map((c) => c.name)).toContain('Salario')
    expect(await listCategories({ kind: 'expense' })).toHaveLength(11)
  })

  it('no borra categorías en uso', async () => {
    await createTransaction({ ...base, date: '2026-12-02', kind: 'expense', amount: 1, account_id: RAPPI, category_id: COMIDA })
    await expect(deleteCategory(COMIDA)).rejects.toThrow(/archívala/)
    const id = await createCategory({ name: 'Mascotas', kind: 'expense', color: '#000000', icon: '🐶' })
    await deleteCategory(id)
    expect((await listCategories()).find((c) => c.id === id)).toBeUndefined()
  })
})

describe('movimientos', () => {
  beforeEach(async () => {
    await createTransaction({ ...base, date: '2026-11-30', kind: 'expense', amount: 10_000, account_id: RAPPI, category_id: COMIDA, description: 'Almuerzo' })
    await createTransaction({ ...base, date: '2026-12-01', kind: 'income', amount: 500_000, account_id: BANCOLOMBIA, category_id: SALARIO })
    await createTransaction({ ...base, date: '2026-12-05', kind: 'expense', amount: 30_000, account_id: NEQUI, category_id: TRANSPORTE, description: 'Gasolina 100%' })
    await createTransaction({ ...base, date: '2026-12-06', kind: 'transfer', amount: 200_000, account_id: BANCOLOMBIA, to_account_id: NEQUI })
  })

  it('ordena del más reciente al más antiguo', async () => {
    expect((await listTransactions()).map((t) => t.date)).toEqual(['2026-12-06', '2026-12-05', '2026-12-01', '2026-11-30'])
  })

  it('filtra por mes, tipo, cuenta (incluye transferencias que entran) y categoría', async () => {
    expect(await listTransactions({ month: '2026-12' })).toHaveLength(3)
    expect(await listTransactions({ kind: 'expense' })).toHaveLength(2)
    expect((await listTransactions({ accountId: NEQUI })).map((t) => t.kind).sort()).toEqual(['expense', 'transfer'])
    expect(await listTransactions({ categoryId: COMIDA })).toHaveLength(1)
  })

  it('busca texto en descripción, categoría y cuenta, tratando % como literal', async () => {
    expect((await listTransactions({ text: 'almu' }))[0].description).toBe('Almuerzo')
    expect(await listTransactions({ text: 'salario' })).toHaveLength(1)
    expect(await listTransactions({ text: '100%' })).toHaveLength(1)
    expect(await listTransactions({ text: '%' })).toHaveLength(1)
  })

  it('trae los nombres resueltos', async () => {
    const [transfer] = await listTransactions({ kind: 'transfer' })
    expect(transfer.account_name).toBe('Bancolombia')
    expect(transfer.to_account_name).toBe('Nequi')
    expect(transfer.category_name).toBeNull()
  })

  it('el resumen no cuenta transferencias como ingreso ni gasto', async () => {
    expect(summarize(await listTransactions({ month: '2026-12' }))).toEqual({
      income: 500_000,
      expense: 30_000,
      transfer: 200_000,
      net: 470_000,
    })
  })

  it('edita y elimina', async () => {
    const [t] = await listTransactions({ text: 'Almuerzo' })
    await updateTransaction(t.id, { ...t, amount: 12_000, description: '  Almuerzo y jugo  ' })
    const [edited] = await listTransactions({ text: 'jugo' })
    expect(edited.amount).toBe(12_000)
    expect(edited.description).toBe('Almuerzo y jugo')
    await deleteTransaction(t.id)
    expect(await listTransactions()).toHaveLength(3)
  })

  it('al cambiar un gasto a transferencia limpia la categoría', async () => {
    const [t] = await listTransactions({ text: 'Almuerzo' })
    await updateTransaction(t.id, { ...t, kind: 'transfer', to_account_id: NEQUI })
    const [edited] = await listTransactions({ text: 'Almuerzo' })
    expect(edited.category_id).toBeNull()
    expect(edited.to_account_id).toBe(NEQUI)
  })

  it('rechaza datos inválidos', async () => {
    const ok = { ...base, date: '2026-12-01', kind: 'expense' as const, amount: 1000, account_id: RAPPI, category_id: COMIDA }
    await expect(createTransaction({ ...ok, amount: 0 })).rejects.toThrow(/mayor que cero/)
    await expect(createTransaction({ ...ok, amount: 10.5 })).rejects.toThrow(/mayor que cero/)
    await expect(createTransaction({ ...ok, date: '01/12/2026' })).rejects.toThrow(/fecha/)
    await expect(createTransaction({ ...ok, category_id: SALARIO })).rejects.toThrow(/no corresponde/)
    await expect(createTransaction({ ...ok, category_id: null })).rejects.toThrow(/categoría/)
    await expect(
      createTransaction({ ...ok, kind: 'transfer', category_id: null, to_account_id: RAPPI }),
    ).rejects.toThrow(/distinta/)
  })
})
