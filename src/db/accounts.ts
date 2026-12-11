import { getDb, nowLocal } from './client'
import type { AccountInput, AccountWithBalance } from '../types'

// Saldo = inicial + ingresos − gastos − transferencias que salen + transferencias que entran
const BALANCE_SQL = `
  a.initial_balance
  + COALESCE((SELECT SUM(CASE WHEN t.kind = 'income' THEN t.amount ELSE -t.amount END)
              FROM transactions t WHERE t.account_id = a.id), 0)
  + COALESCE((SELECT SUM(t.amount) FROM transactions t
              WHERE t.kind = 'transfer' AND t.to_account_id = a.id), 0)`

const COUNT_SQL = `
  (SELECT COUNT(*) FROM transactions t WHERE t.account_id = a.id OR t.to_account_id = a.id)`

interface AccountRow extends Omit<AccountWithBalance, 'archived'> {
  archived: number
}

function toAccount<T extends { archived: number }>(row: T): Omit<T, 'archived'> & { archived: boolean } {
  return { ...row, archived: row.archived === 1 }
}

export async function listAccounts(options: { includeArchived?: boolean } = {}): Promise<AccountWithBalance[]> {
  const db = await getDb()
  const where = options.includeArchived ? '' : 'WHERE a.archived = 0'
  const rows = await db.select<AccountRow[]>(
    `SELECT a.*, ${BALANCE_SQL} AS balance, ${COUNT_SQL} AS transaction_count
     FROM accounts a ${where}
     ORDER BY a.archived, a.id`,
  )
  return rows.map(toAccount)
}

export async function getTotalBalance(): Promise<number> {
  const accounts = await listAccounts()
  return accounts.reduce((sum, a) => sum + a.balance, 0)
}

function validate(input: AccountInput): AccountInput {
  const name = input.name.trim()
  if (!name) throw new Error('La cuenta necesita un nombre.')
  if (!Number.isInteger(input.initial_balance)) throw new Error('El saldo inicial debe ser un número entero.')
  return { ...input, name }
}

export async function createAccount(input: AccountInput): Promise<number> {
  const { name, type, initial_balance } = validate(input)
  const db = await getDb()
  const result = await db.execute(
    'INSERT INTO accounts (name, type, initial_balance, created_at) VALUES ($1, $2, $3, $4)',
    [name, type, initial_balance, nowLocal()],
  )
  return result.lastInsertId as number
}

export async function updateAccount(id: number, input: AccountInput): Promise<void> {
  const { name, type, initial_balance } = validate(input)
  const db = await getDb()
  await db.execute('UPDATE accounts SET name = $1, type = $2, initial_balance = $3 WHERE id = $4', [
    name,
    type,
    initial_balance,
    id,
  ])
}

export async function setAccountArchived(id: number, archived: boolean): Promise<void> {
  const db = await getDb()
  await db.execute('UPDATE accounts SET archived = $1 WHERE id = $2', [archived ? 1 : 0, id])
}

// Solo se borran cuentas sin movimientos; las demás se archivan
export async function deleteAccount(id: number): Promise<void> {
  const db = await getDb()
  const [{ n }] = await db.select<{ n: number }[]>(
    'SELECT COUNT(*) AS n FROM transactions WHERE account_id = $1 OR to_account_id = $1',
    [id],
  )
  if (n > 0) throw new Error('Esta cuenta tiene movimientos: archívala en lugar de borrarla.')
  await db.execute('DELETE FROM accounts WHERE id = $1', [id])
}
