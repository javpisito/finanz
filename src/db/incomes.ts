import { getDb, nowLocal } from './client'
import { dueDateIn } from './debts'
import type { PendingIncome, RecurringIncome, RecurringIncomeInput } from '../types'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-\d{2}$/

const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}

// Fechas en que se espera el ingreso, desde start_date hasta el final de `untilMonth`.
// Un día que no existe en el mes (31 en febrero) cae en el último día del mes.
export function scheduledDates(r: Pick<RecurringIncome, 'frequency' | 'day1' | 'day2' | 'start_date'>, untilMonth: string): string[] {
  const days = r.frequency === 'biweekly' && r.day2 ? [r.day1, r.day2] : [r.day1]
  const dates: string[] = []
  for (let month = r.start_date.slice(0, 7); month <= untilMonth; month = nextMonth(month)) {
    const inMonth = [...new Set(days.map((d) => dueDateIn(month, d)))].sort()
    for (const date of inMonth) if (date >= r.start_date) dates.push(date)
  }
  return dates
}

export async function listRecurringIncomes(): Promise<RecurringIncome[]> {
  const db = await getDb()
  return db.select<RecurringIncome[]>('SELECT * FROM recurring_incomes ORDER BY id')
}

// Fechas esperadas hasta el final de `untilMonth` que todavía no se han confirmado ni descartado.
// Las de meses anteriores siguen pendientes hasta que se confirmen: no desaparecen solas.
export async function listPendingIncomes(untilMonth: string, today: string): Promise<PendingIncome[]> {
  if (!MONTH.test(untilMonth)) throw new Error('Mes no válido.')
  const db = await getDb()
  const schedules = await db.select<(RecurringIncome & { name: string; icon: string | null })[]>(
    `SELECT r.*, c.name AS name, c.icon AS icon
     FROM recurring_incomes r
     JOIN categories c ON c.id = r.category_id
     WHERE r.active = 1 AND c.archived = 0`,
  )
  const done = await db.select<{ recurring_income_id: number; scheduled_date: string }[]>(
    `SELECT recurring_income_id, scheduled_date FROM transactions WHERE recurring_income_id IS NOT NULL
     UNION
     SELECT recurring_income_id, scheduled_date FROM recurring_income_skips`,
  )
  const closed = new Set(done.map((d) => `${d.recurring_income_id}|${d.scheduled_date}`))

  const pending: PendingIncome[] = []
  for (const r of schedules) {
    for (const date of scheduledDates(r, untilMonth)) {
      if (closed.has(`${r.id}|${date}`)) continue
      pending.push({
        recurring_income_id: r.id,
        category_id: r.category_id,
        name: r.name,
        icon: r.icon,
        amount: r.amount,
        account_id: r.account_id,
        scheduled_date: date,
        late: date < today,
      })
    }
  }
  return pending.sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date) || a.name.localeCompare(b.name))
}

async function validate(input: RecurringIncomeInput): Promise<RecurringIncomeInput> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('Escribe cuánto te llega.')
  if (!input.account_id) throw new Error('Elige la cuenta a la que te llega.')
  const okDay = (d: number | null) => d !== null && Number.isInteger(d) && d >= 1 && d <= 31
  if (!okDay(input.day1)) throw new Error('El día debe estar entre 1 y 31.')
  const day2 = input.frequency === 'biweekly' ? input.day2 : null
  if (input.frequency === 'biweekly') {
    if (!okDay(day2)) throw new Error('Escribe los dos días de la quincena, entre 1 y 31.')
    if (day2 === input.day1) throw new Error('Los dos días de la quincena deben ser distintos.')
  }
  if (!ISO_DATE.test(input.start_date)) throw new Error('La fecha de inicio no es válida.')
  const db = await getDb()
  const rows = await db.select<{ kind: string }[]>('SELECT kind FROM categories WHERE id = $1', [input.category_id])
  if (rows[0]?.kind !== 'income') throw new Error('Solo las fuentes de ingreso pueden ser ingresos fijos.')
  // Quincena en orden: el día más temprano primero
  const [day1, d2] = day2 !== null && day2 < input.day1 ? [day2, input.day1] : [input.day1, day2]
  return { ...input, day1, day2: d2 }
}

// Crea o actualiza el ingreso fijo de una fuente (hay uno por fuente)
export async function saveRecurringIncome(input: RecurringIncomeInput): Promise<void> {
  const r = await validate(input)
  const db = await getDb()
  await db.execute(
    `INSERT INTO recurring_incomes (category_id, amount, account_id, frequency, day1, day2, start_date, active, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 1, $8)
     ON CONFLICT (category_id) DO UPDATE SET
       amount = excluded.amount, account_id = excluded.account_id, frequency = excluded.frequency,
       day1 = excluded.day1, day2 = excluded.day2, start_date = excluded.start_date, active = 1`,
    [r.category_id, r.amount, r.account_id, r.frequency, r.day1, r.day2, r.start_date, nowLocal()],
  )
}

// Deja de esperar un ingreso fijo (o lo vuelve a esperar). Lo ya confirmado se conserva.
export async function setRecurringIncomeActive(id: number, active: boolean): Promise<void> {
  const db = await getDb()
  await db.execute('UPDATE recurring_incomes SET active = $1 WHERE id = $2', [active ? 1 : 0, id])
}

// "Ya me llegó": registra el ingreso y cierra esa fecha esperada
export async function confirmIncome(
  recurringIncomeId: number,
  scheduledDate: string,
  input: { date: string; amount: number; account_id: number; description: string | null },
): Promise<number> {
  if (!ISO_DATE.test(input.date) || !ISO_DATE.test(scheduledDate)) throw new Error('La fecha no es válida.')
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('El monto debe ser mayor que cero.')
  if (!input.account_id) throw new Error('Elige la cuenta a la que llegó.')
  const db = await getDb()
  const [r] = await db.select<RecurringIncome[]>('SELECT * FROM recurring_incomes WHERE id = $1', [recurringIncomeId])
  if (!r) throw new Error('Ese ingreso fijo ya no existe.')
  const [{ n }] = await db.select<{ n: number }[]>(
    'SELECT COUNT(*) AS n FROM transactions WHERE recurring_income_id = $1 AND scheduled_date = $2',
    [recurringIncomeId, scheduledDate],
  )
  if (n > 0) throw new Error('Ese pago ya estaba confirmado.')
  const result = await db.execute(
    `INSERT INTO transactions (date, kind, amount, account_id, category_id, description, recurring_income_id, scheduled_date, created_at)
     VALUES ($1, 'income', $2, $3, $4, $5, $6, $7, $8)`,
    [input.date, input.amount, input.account_id, r.category_id, input.description?.trim() || null, r.id, scheduledDate, nowLocal()],
  )
  return result.lastInsertId as number
}

// "No va a llegar": esa fecha deja de estar pendiente sin registrar plata
export async function skipIncome(recurringIncomeId: number, scheduledDate: string): Promise<void> {
  const db = await getDb()
  await db.execute(
    'INSERT OR IGNORE INTO recurring_income_skips (recurring_income_id, scheduled_date) VALUES ($1, $2)',
    [recurringIncomeId, scheduledDate],
  )
}

export function sumPending(pending: PendingIncome[]): number {
  return pending.reduce((s, p) => s + p.amount, 0)
}
