import { getDb, nowLocal } from './client'
import type { TransactionFilters, TransactionInput, TransactionRow } from '../types'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export async function listTransactions(filters: TransactionFilters = {}): Promise<TransactionRow[]> {
  const db = await getDb()
  const conditions: string[] = []
  const params: unknown[] = []
  const add = (sql: (p: string) => string, value: unknown) => {
    params.push(value)
    conditions.push(sql(`$${params.length}`))
  }

  if (filters.month) add((p) => `substr(t.date, 1, 7) = ${p}`, filters.month)
  if (filters.kind) add((p) => `t.kind = ${p}`, filters.kind)
  // Una cuenta incluye también las transferencias que entran a ella
  if (filters.accountId) add((p) => `(t.account_id = ${p} OR t.to_account_id = ${p})`, filters.accountId)
  if (filters.categoryId) add((p) => `t.category_id = ${p}`, filters.categoryId)
  const text = filters.text?.trim()
  if (text) {
    add(
      (p) => `(t.description LIKE ${p} ESCAPE '\\' OR c.name LIKE ${p} ESCAPE '\\' OR a.name LIKE ${p} ESCAPE '\\')`,
      `%${text.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`,
    )
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  return db.select<TransactionRow[]>(
    `SELECT t.*,
            a.name  AS account_name,
            ta.name AS to_account_name,
            c.name  AS category_name,
            c.color AS category_color,
            c.icon  AS category_icon,
            d.name  AS debt_name
     FROM transactions t
     JOIN accounts a       ON a.id = t.account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN debts d      ON d.id = t.debt_id
     ${where}
     ORDER BY t.date DESC, t.id DESC`,
    params,
  )
}

// Normaliza y valida antes de guardar; los CHECK de la base son la última línea de defensa
async function validate(input: TransactionInput): Promise<TransactionInput> {
  if (!ISO_DATE.test(input.date)) throw new Error('La fecha no es válida.')
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('El monto debe ser mayor que cero.')
  if (!input.account_id) throw new Error('Elige una cuenta.')
  const description = input.description?.trim() || null

  if (input.kind === 'transfer') {
    if (!input.to_account_id) throw new Error('Elige la cuenta destino.')
    if (input.to_account_id === input.account_id) throw new Error('La cuenta destino debe ser distinta a la de origen.')
    return { ...input, category_id: null, description }
  }

  if (!input.category_id) throw new Error('Elige una categoría.')
  const db = await getDb()
  const rows = await db.select<{ kind: string }[]>('SELECT kind FROM categories WHERE id = $1', [input.category_id])
  if (rows[0]?.kind !== input.kind) throw new Error('La categoría no corresponde al tipo de movimiento.')
  return { ...input, to_account_id: null, description }
}

export async function createTransaction(input: TransactionInput): Promise<number> {
  const t = await validate(input)
  const db = await getDb()
  const result = await db.execute(
    `INSERT INTO transactions (date, kind, amount, account_id, to_account_id, category_id, description, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [t.date, t.kind, t.amount, t.account_id, t.to_account_id, t.category_id, t.description, nowLocal()],
  )
  return result.lastInsertId as number
}

export async function updateTransaction(id: number, input: TransactionInput): Promise<void> {
  const t = await validate(input)
  const db = await getDb()
  await db.execute(
    `UPDATE transactions
     SET date = $1, kind = $2, amount = $3, account_id = $4, to_account_id = $5, category_id = $6, description = $7,
         -- un movimiento entre cuentas no paga deudas
         debt_id = CASE WHEN $2 = 'transfer' THEN NULL ELSE debt_id END,
         -- si deja de ser ingreso, ya no confirma un ingreso fijo (vuelve a quedar pendiente)
         recurring_income_id = CASE WHEN $2 = 'income' THEN recurring_income_id END,
         scheduled_date = CASE WHEN $2 = 'income' THEN scheduled_date END
     WHERE id = $8`,
    [t.date, t.kind, t.amount, t.account_id, t.to_account_id, t.category_id, t.description, id],
  )
}

export async function deleteTransaction(id: number): Promise<void> {
  const db = await getDb()
  await db.execute('DELETE FROM transactions WHERE id = $1', [id])
}

export async function countTransactions(): Promise<number> {
  const db = await getDb()
  const [{ n }] = await db.select<{ n: number }[]>('SELECT COUNT(*) AS n FROM transactions')
  return n
}

// Totales de una lista de movimientos. Las transferencias no suman como ingreso ni gasto.
export function summarize(rows: Pick<TransactionRow, 'kind' | 'amount'>[]) {
  let income = 0
  let expense = 0
  let transfer = 0
  for (const r of rows) {
    if (r.kind === 'income') income += r.amount
    else if (r.kind === 'expense') expense += r.amount
    else transfer += r.amount
  }
  return { income, expense, transfer, net: income - expense }
}
