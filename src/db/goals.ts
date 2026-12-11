import { getDb, nowLocal } from './client'
import type { GoalContribution, GoalInput, GoalProgress, GoalWithSaved } from '../types'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export async function listGoals(): Promise<GoalWithSaved[]> {
  const db = await getDb()
  return db.select<GoalWithSaved[]>(
    `SELECT g.*,
            COALESCE((SELECT SUM(amount) FROM goal_contributions gc WHERE gc.goal_id = g.id), 0) AS saved,
            (SELECT COUNT(*) FROM goal_contributions gc WHERE gc.goal_id = g.id) AS contribution_count
     FROM goals g
     ORDER BY CASE g.status WHEN 'active' THEN 0 WHEN 'done' THEN 1 ELSE 2 END, g.id`,
  )
}

function validate(input: GoalInput): GoalInput {
  const name = input.name.trim()
  if (!name) throw new Error('La meta necesita un nombre.')
  if (!Number.isInteger(input.target_amount) || input.target_amount < 0)
    throw new Error('El monto objetivo debe ser un número entero positivo.')
  const target_date = input.target_date || null
  if (target_date && !ISO_DATE.test(target_date)) throw new Error('La fecha objetivo no es válida.')
  return { ...input, name, target_date, color: input.color || null }
}

export async function createGoal(input: GoalInput): Promise<number> {
  const g = validate(input)
  const db = await getDb()
  const result = await db.execute(
    `INSERT INTO goals (name, target_amount, target_date, color, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [g.name, g.target_amount, g.target_date, g.color, g.status, nowLocal()],
  )
  return result.lastInsertId as number
}

export async function updateGoal(id: number, input: GoalInput): Promise<void> {
  const g = validate(input)
  const db = await getDb()
  await db.execute(
    'UPDATE goals SET name = $1, target_amount = $2, target_date = $3, color = $4, status = $5 WHERE id = $6',
    [g.name, g.target_amount, g.target_date, g.color, g.status, id],
  )
}

// Solo se borran metas sin aportes; las demás se archivan
export async function deleteGoal(id: number): Promise<void> {
  const db = await getDb()
  const [{ n }] = await db.select<{ n: number }[]>('SELECT COUNT(*) AS n FROM goal_contributions WHERE goal_id = $1', [id])
  if (n > 0) throw new Error('Esta meta tiene aportes: archívala en lugar de borrarla.')
  await db.execute('DELETE FROM goals WHERE id = $1', [id])
}

export async function listContributions(goalId: number): Promise<GoalContribution[]> {
  const db = await getDb()
  return db.select<GoalContribution[]>(
    'SELECT * FROM goal_contributions WHERE goal_id = $1 ORDER BY date DESC, id DESC',
    [goalId],
  )
}

async function savedFor(goalId: number): Promise<number> {
  const db = await getDb()
  const [{ saved }] = await db.select<{ saved: number }[]>(
    'SELECT COALESCE(SUM(amount), 0) AS saved FROM goal_contributions WHERE goal_id = $1',
    [goalId],
  )
  return saved
}

// Monto positivo = aporte; negativo = retiro. No se puede retirar más de lo ahorrado.
export async function addContribution(
  goalId: number,
  input: { date: string; amount: number; note: string | null },
): Promise<number> {
  if (!ISO_DATE.test(input.date)) throw new Error('La fecha no es válida.')
  if (!Number.isInteger(input.amount) || input.amount === 0) throw new Error('El monto debe ser distinto de cero.')
  if (input.amount < 0 && (await savedFor(goalId)) + input.amount < 0)
    throw new Error('No puedes retirar más de lo que hay ahorrado en la meta.')
  const db = await getDb()
  const result = await db.execute('INSERT INTO goal_contributions (goal_id, date, amount, note) VALUES ($1, $2, $3, $4)', [
    goalId,
    input.date,
    input.amount,
    input.note?.trim() || null,
  ])
  return result.lastInsertId as number
}

export async function deleteContribution(id: number): Promise<void> {
  const db = await getDb()
  const rows = await db.select<{ goal_id: number; amount: number }[]>(
    'SELECT goal_id, amount FROM goal_contributions WHERE id = $1',
    [id],
  )
  if (!rows[0]) return
  // Borrar un aporte no puede dejar la meta en negativo
  if (rows[0].amount > 0 && (await savedFor(rows[0].goal_id)) - rows[0].amount < 0)
    throw new Error('Si borras este aporte la meta quedaría en negativo: borra primero el retiro.')
  await db.execute('DELETE FROM goal_contributions WHERE id = $1', [id])
}

// Meses que quedan hasta la fecha objetivo, contando el mes en curso
// (ej.: hoy 11/12 y meta 30/06 → 7 aportes mensuales). 0 o menos = vencida.
export function monthsUntil(targetDate: string, today: string): number {
  const [ty, tm, td] = targetDate.split('-').map(Number)
  const [cy, cm, cd] = today.split('-').map(Number)
  return (ty - cy) * 12 + (tm - cm) + (td >= cd ? 1 : 0)
}

export function goalProgress(goal: Pick<GoalWithSaved, 'saved' | 'target_amount' | 'target_date'>, today: string): GoalProgress {
  const { saved, target_amount } = goal
  const remaining = Math.max(target_amount - saved, 0)
  const percent = target_amount > 0 ? Math.min(Math.floor((saved / target_amount) * 100), 999) : 0
  const reached = target_amount > 0 && saved >= target_amount
  let monthsLeft: number | null = null
  let perMonth: number | null = null
  let overdue = false
  if (goal.target_date && target_amount > 0 && !reached) {
    monthsLeft = monthsUntil(goal.target_date, today)
    if (monthsLeft <= 0) overdue = true
    else perMonth = Math.ceil(remaining / monthsLeft)
  }
  return { saved, remaining, percent, reached, monthsLeft, perMonth, overdue }
}
