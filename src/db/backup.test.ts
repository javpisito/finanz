import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Db } from './client'
import { createTestDb } from './test-utils'

let db: Db
vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  getDb: async () => db,
}))

const { backupFileName, createBackup, parseBackup, restoreBackup, summarizeBackup, BACKUP_FORMAT, SCHEMA_VERSION } = await import('./backup')
const { createDebt, payDebt } = await import('./debts')
const { saveRecurringIncome, skipIncome } = await import('./incomes')

const BANCOLOMBIA = 2
const SALARIO = 1
const PAGO_DEUDAS = 14

async function seedSomeData() {
  await db.execute(`UPDATE accounts SET initial_balance = 500000 WHERE id = ${BANCOLOMBIA}`)
  await db.execute(
    `INSERT INTO transactions (date, kind, amount, account_id, category_id, description, created_at)
     VALUES ('2026-12-01', 'expense', 32000, 2, 4, 'Almuerzo de O''Brien', '2026-12-01 12:00:00')`,
  )
  const debt = await createDebt({
    name: 'Tarjeta', direction: 'owe', kind: 'balance', amount: 900_000, installment: 300_000,
    due_day: 5, category_id: PAGO_DEUDAS, note: null,
  })
  await payDebt(debt, { date: '2026-12-05', amount: 300_000, account_id: BANCOLOMBIA, description: null })
  await saveRecurringIncome({
    category_id: SALARIO, amount: 1_500_000, account_id: BANCOLOMBIA, frequency: 'biweekly',
    day1: 15, day2: 30, start_date: '2026-12-01',
  })
  const [r] = await db.select<{ id: number }[]>('SELECT id FROM recurring_incomes')
  await skipIncome(r.id, '2026-12-15')
}

beforeEach(() => {
  db = createTestDb()
})

describe('respaldo', () => {
  it('pasa todos los datos de un equipo a otro, aunque el otro tenga datos distintos', async () => {
    await seedSomeData()
    const text = JSON.stringify(await createBackup())

    // "Otro equipo": base nueva con un movimiento propio que debe desaparecer
    db = createTestDb()
    await db.execute(
      `INSERT INTO transactions (date, kind, amount, account_id, category_id, created_at)
       VALUES ('2026-11-01', 'expense', 999, 1, 4, '2026-11-01 00:00:00')`,
    )
    await restoreBackup(parseBackup(text))

    const after = await createBackup()
    const before = parseBackup(text)
    for (const t of Object.keys(before.tables) as (keyof typeof before.tables)[]) {
      expect(after.tables[t], t).toEqual(before.tables[t])
    }
    const [tx] = await db.select<{ description: string }[]>("SELECT description FROM transactions WHERE kind = 'expense'")
    expect(tx.description).toBe("Almuerzo de O'Brien")
  })

  it('resume el respaldo antes de restaurar', async () => {
    await seedSomeData()
    const s = summarizeBackup(parseBackup(JSON.stringify(await createBackup())))
    expect(s).toMatchObject({ accounts: 4, transactions: 2, debts: 1, goals: 3 })
  })

  it('rechaza archivos que no son respaldos o vienen de una versión más nueva', async () => {
    expect(() => parseBackup('hola')).toThrow('no es un respaldo')
    expect(() => parseBackup('{"format":"otra-cosa"}')).toThrow('no es un respaldo')
    const b = await createBackup()
    expect(() => parseBackup(JSON.stringify({ ...b, schema_version: SCHEMA_VERSION + 1 }))).toThrow('más nueva')
    const bad = { ...b, tables: { ...b.tables, accounts: [{ id: 1, name: { x: 1 } }] } }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('dañado')
  })

  it('si el respaldo falla a mitad, los datos quedan como estaban', async () => {
    await seedSomeData()
    const b = await createBackup()
    // Un movimiento que apunta a una cuenta que no existe rompe la restauración
    b.tables.transactions.push({ ...b.tables.transactions[0], id: 999, account_id: 12345 })
    await expect(restoreBackup(parseBackup(JSON.stringify(b)))).rejects.toThrow('no cambiaron')
    const [{ n }] = await db.select<{ n: number }[]>('SELECT COUNT(*) AS n FROM transactions')
    expect(n).toBe(2)
  })
})

describe('nombre Finanz', () => {
  it('el archivo de respaldo se llama finanz-respaldo-fecha.json', () => {
    expect(backupFileName('2026-12-17')).toBe('finanz-respaldo-2026-12-17.json')
  })

  it('la marca interna no cambia, así la versión vieja y la nueva se entienden', async () => {
    expect(BACKUP_FORMAT).toBe('mis-finanzas-respaldo')
    const text = JSON.stringify(await createBackup())
    expect(parseBackup(text).format).toBe('mis-finanzas-respaldo')
  })

  it('un archivo ajeno dice que no es un respaldo de Finanz', () => {
    expect(() => parseBackup('{"format":"otro"}')).toThrow('no es un respaldo de Finanz')
  })
})
