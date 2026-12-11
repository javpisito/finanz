import { getDb } from './client'
import type { CategoryInput, CategoryKind, CategoryWithUsage } from '../types'

interface CategoryRow extends Omit<CategoryWithUsage, 'archived'> {
  archived: number
}

// Uso = movimientos + presupuestos que la referencian (si tiene alguno, no se puede borrar)
const USAGE_SQL = `
  (SELECT COUNT(*) FROM transactions t WHERE t.category_id = c.id)
  + (SELECT COUNT(*) FROM budgets b WHERE b.category_id = c.id)`

export async function listCategories(
  options: { kind?: CategoryKind; includeArchived?: boolean } = {},
): Promise<CategoryWithUsage[]> {
  const db = await getDb()
  const conditions: string[] = []
  const params: unknown[] = []
  if (!options.includeArchived) conditions.push('c.archived = 0')
  if (options.kind) {
    params.push(options.kind)
    conditions.push(`c.kind = $${params.length}`)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const rows = await db.select<CategoryRow[]>(
    `SELECT c.*, ${USAGE_SQL} AS usage_count FROM categories c ${where}
     ORDER BY c.archived, c.kind DESC, c.id`,
    params,
  )
  return rows.map((r) => ({ ...r, archived: r.archived === 1 }))
}

function validate(input: CategoryInput): CategoryInput {
  const name = input.name.trim()
  if (!name) throw new Error('La categoría necesita un nombre.')
  return { ...input, name, icon: input.icon?.trim() || null, color: input.color || null }
}

export async function createCategory(input: CategoryInput): Promise<number> {
  const { name, kind, color, icon } = validate(input)
  const db = await getDb()
  const result = await db.execute('INSERT INTO categories (name, kind, color, icon) VALUES ($1, $2, $3, $4)', [
    name,
    kind,
    color,
    icon,
  ])
  return result.lastInsertId as number
}

// El tipo (ingreso/gasto) no se cambia: los movimientos existentes dependen de él
export async function updateCategory(id: number, input: Omit<CategoryInput, 'kind'>): Promise<void> {
  const { name, color, icon } = validate({ ...input, kind: 'expense' })
  const db = await getDb()
  await db.execute('UPDATE categories SET name = $1, color = $2, icon = $3 WHERE id = $4', [name, color, icon, id])
}

export async function setCategoryArchived(id: number, archived: boolean): Promise<void> {
  const db = await getDb()
  await db.execute('UPDATE categories SET archived = $1 WHERE id = $2', [archived ? 1 : 0, id])
}

export async function deleteCategory(id: number): Promise<void> {
  const db = await getDb()
  const [{ n }] = await db.select<{ n: number }[]>(
    `SELECT (SELECT COUNT(*) FROM transactions WHERE category_id = $1)
          + (SELECT COUNT(*) FROM budgets WHERE category_id = $1)
          + (SELECT COUNT(*) FROM debts WHERE category_id = $1) AS n`,
    [id],
  )
  if (n > 0) throw new Error('Esta categoría tiene movimientos, presupuestos o deudas: archívala en lugar de borrarla.')
  // Su ingreso fijo (si lo tiene) no tiene movimientos confirmados, así que se borra con ella
  await db.execute(
    'DELETE FROM recurring_income_skips WHERE recurring_income_id IN (SELECT id FROM recurring_incomes WHERE category_id = $1)',
    [id],
  )
  await db.execute('DELETE FROM recurring_incomes WHERE category_id = $1', [id])
  await db.execute('DELETE FROM categories WHERE id = $1', [id])
}
