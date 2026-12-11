import { getDb } from './client'
import { shiftMonth } from '../lib/format'
import type { BudgetLevel, BudgetStatus } from '../types'

interface BudgetRow extends Omit<BudgetStatus, 'archived'> {
  archived: number
}

// Estado de presupuesto de cada categoría de gasto en un mes.
// Incluye las categorías archivadas solo si tienen presupuesto en ese mes.
// Lo gastado = suma de gastos (las transferencias no cuentan).
export async function listBudgetStatus(month: string): Promise<BudgetStatus[]> {
  const db = await getDb()
  const rows = await db.select<BudgetRow[]>(
    `SELECT c.id AS category_id, c.name, c.color, c.icon, c.archived,
            b.id AS budget_id, b.amount AS budget,
            COALESCE((SELECT SUM(t.amount) FROM transactions t
                      WHERE t.kind = 'expense' AND t.category_id = c.id
                        AND substr(t.date, 1, 7) = $1), 0) AS spent
     FROM categories c
     LEFT JOIN budgets b ON b.category_id = c.id AND b.month = $1
     WHERE c.kind = 'expense' AND (c.archived = 0 OR b.id IS NOT NULL)
     ORDER BY c.id`,
    [month],
  )
  return rows.map((r) => ({ ...r, archived: r.archived === 1 }))
}

// Define el tope de una categoría en un mes. Un tope de 0 elimina el presupuesto.
export async function setBudget(categoryId: number, month: string, amount: number): Promise<void> {
  if (!Number.isInteger(amount) || amount < 0) throw new Error('El tope debe ser un número entero positivo.')
  const db = await getDb()
  if (amount === 0) {
    await db.execute('DELETE FROM budgets WHERE category_id = $1 AND month = $2', [categoryId, month])
    return
  }
  const rows = await db.select<{ kind: string }[]>('SELECT kind FROM categories WHERE id = $1', [categoryId])
  if (rows[0]?.kind !== 'expense') throw new Error('Solo las categorías de gasto llevan presupuesto.')
  await db.execute(
    `INSERT INTO budgets (category_id, month, amount) VALUES ($1, $2, $3)
     ON CONFLICT (category_id, month) DO UPDATE SET amount = excluded.amount`,
    [categoryId, month, amount],
  )
}

// Copia los topes del mes anterior a las categorías activas que aún no tienen tope este mes.
// Devuelve cuántos se copiaron.
export async function copyBudgetsFromPreviousMonth(month: string): Promise<number> {
  const db = await getDb()
  const result = await db.execute(
    `INSERT INTO budgets (category_id, month, amount)
     SELECT b.category_id, $1, b.amount
     FROM budgets b JOIN categories c ON c.id = b.category_id
     WHERE b.month = $2 AND c.archived = 0
     ON CONFLICT (category_id, month) DO NOTHING`,
    [month, shiftMonth(month, -1)],
  )
  return result.rowsAffected
}

// Verde < 80 %, amarillo 80–100 %, rojo > 100 %
export function budgetLevel(spent: number, budget: number): BudgetLevel {
  if (budget <= 0) return 'ok'
  const ratio = spent / budget
  if (ratio > 1) return 'over'
  if (ratio >= 0.8) return 'warning'
  return 'ok'
}
