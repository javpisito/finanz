import { getDb, nowLocal } from './client'
import type { Debt, DebtInput, DebtMonthState, DebtPaymentInput, DebtWithStatus, TransactionRow } from '../types'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-\d{2}$/

type DebtRow = Omit<DebtWithStatus, 'remaining' | 'expected' | 'due_date' | 'state'>

// Fecha de pago dentro de un mes; si el mes es más corto (día 31 en febrero), el último día
export function dueDateIn(month: string, dueDay: number): string {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${month}-${String(Math.min(dueDay, last)).padStart(2, '0')}`
}

// Calcula lo que toca pagar en el mes y si ya está al día.
// `today` decide si un pago pendiente ya está vencido.
export function monthStatus(d: DebtRow, month: string, today: string): Pick<DebtWithStatus, 'remaining' | 'expected' | 'due_date' | 'state'> {
  const remaining = d.kind === 'balance' ? Math.max(d.amount - d.paid_total, 0) : null
  const due_date = d.due_day ? dueDateIn(month, d.due_day) : null

  let expected: number | null
  if (d.kind === 'monthly') expected = d.amount
  else if (d.installment) {
    // La cuota de este mes nunca es mayor que lo que faltaba al empezar el mes
    expected = Math.min(d.installment, (remaining ?? 0) + d.paid_month)
    if (expected === 0) expected = null
  } else expected = null

  let state: DebtMonthState
  if (expected === null) state = 'none'
  else if (d.paid_month >= expected) state = 'paid'
  else if (due_date && due_date < today) state = 'late'
  else state = 'pending'

  // No se cobra nada antes de registrar la deuda: ni en meses anteriores ni en el mismo mes si se
  // registró después del día de pago (lo más probable es que ese mes ya estuviera pagado).
  // Si igual se paga algo ese mes, se muestra como pagado.
  const createdDay = d.created_at.slice(0, 10)
  const createdMonth = createdDay.slice(0, 7)
  const beforeStart = month < createdMonth || (month === createdMonth && due_date !== null && createdDay > due_date)
  if (beforeStart && d.paid_month === 0) return { remaining, expected: null, due_date, state: 'none' }
  return { remaining, expected, due_date, state }
}

export async function listDebts(month: string, today: string, { includeArchived = false } = {}): Promise<DebtWithStatus[]> {
  if (!MONTH.test(month)) throw new Error('Mes no válido.')
  const db = await getDb()
  const rows = await db.select<DebtRow[]>(
    `SELECT d.*,
            c.name AS category_name,
            c.icon AS category_icon,
            c.color AS category_color,
            COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.debt_id = d.id), 0) AS paid_total,
            COALESCE((SELECT SUM(t.amount) FROM transactions t
                      WHERE t.debt_id = d.id AND substr(t.date, 1, 7) = $1), 0) AS paid_month,
            (SELECT COUNT(*) FROM transactions t WHERE t.debt_id = d.id) AS payment_count
     FROM debts d
     JOIN categories c ON c.id = d.category_id
     ${includeArchived ? '' : 'WHERE d.archived = 0'}
     ORDER BY d.archived, d.direction, d.kind DESC, COALESCE(d.due_day, 99), d.name`,
    [month],
  )
  return rows.map((d) => ({ ...d, ...monthStatus(d, month, today) }))
}

async function validate(input: DebtInput): Promise<DebtInput> {
  const name = input.name.trim()
  if (!name) throw new Error('Ponle un nombre a la deuda.')
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('El monto debe ser mayor que cero.')
  if (input.kind === 'monthly' && input.direction === 'owed')
    throw new Error('Los pagos fijos de cada mes son solo para lo que tú pagas.')
  const installment = input.kind === 'balance' && input.installment ? input.installment : null
  if (installment !== null && (!Number.isInteger(installment) || installment <= 0)) throw new Error('La cuota no es válida.')
  const due_day = input.due_day || null
  if (due_day !== null && (!Number.isInteger(due_day) || due_day < 1 || due_day > 31))
    throw new Error('El día de pago debe estar entre 1 y 31.')
  if (input.kind === 'monthly' && due_day === null) throw new Error('Elige el día del mes en que lo pagas.')

  const db = await getDb()
  const rows = await db.select<{ kind: string }[]>('SELECT kind FROM categories WHERE id = $1', [input.category_id])
  const wanted = input.direction === 'owe' ? 'expense' : 'income'
  if (rows[0]?.kind !== wanted) throw new Error('La categoría no corresponde.')
  return { ...input, name, installment, due_day, note: input.note?.trim() || null }
}

export async function createDebt(input: DebtInput): Promise<number> {
  const d = await validate(input)
  const db = await getDb()
  const result = await db.execute(
    `INSERT INTO debts (name, direction, kind, amount, installment, due_day, category_id, note, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [d.name, d.direction, d.kind, d.amount, d.installment, d.due_day, d.category_id, d.note, nowLocal()],
  )
  return result.lastInsertId as number
}

export async function updateDebt(id: number, input: DebtInput): Promise<void> {
  const d = await validate(input)
  const db = await getDb()
  const [current] = await db.select<Debt[]>('SELECT * FROM debts WHERE id = $1', [id])
  if (!current) throw new Error('La deuda ya no existe.')
  // Con pagos registrados no se cambia hacia dónde va la plata: los movimientos dejarían de cuadrar
  if (current.direction !== d.direction && (await paymentCount(id)) > 0)
    throw new Error('Esta deuda ya tiene pagos: no se puede cambiar entre "debo" y "me deben".')
  await db.execute(
    `UPDATE debts SET name = $1, direction = $2, kind = $3, amount = $4, installment = $5, due_day = $6,
                      category_id = $7, note = $8
     WHERE id = $9`,
    [d.name, d.direction, d.kind, d.amount, d.installment, d.due_day, d.category_id, d.note, id],
  )
}

async function paymentCount(id: number): Promise<number> {
  const db = await getDb()
  const [{ n }] = await db.select<{ n: number }[]>('SELECT COUNT(*) AS n FROM transactions WHERE debt_id = $1', [id])
  return n
}

export async function setDebtArchived(id: number, archived: boolean): Promise<void> {
  const db = await getDb()
  await db.execute('UPDATE debts SET archived = $1 WHERE id = $2', [archived ? 1 : 0, id])
}

// Solo se borran deudas sin pagos; las demás se archivan, como las cuentas y categorías
export async function deleteDebt(id: number): Promise<void> {
  if ((await paymentCount(id)) > 0) throw new Error('Esta deuda tiene pagos registrados: archívala en lugar de borrarla.')
  const db = await getDb()
  await db.execute('DELETE FROM debts WHERE id = $1', [id])
}

// Registra un pago (lo que debo) o un abono recibido (lo que me deben) como un movimiento de la cuenta
export async function payDebt(debtId: number, input: DebtPaymentInput): Promise<number> {
  if (!ISO_DATE.test(input.date)) throw new Error('La fecha no es válida.')
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('El monto debe ser mayor que cero.')
  if (!input.account_id) throw new Error('Elige una cuenta.')
  const db = await getDb()
  const [debt] = await db.select<Debt[]>('SELECT * FROM debts WHERE id = $1', [debtId])
  if (!debt) throw new Error('La deuda ya no existe.')

  if (debt.kind === 'balance') {
    const [{ paid }] = await db.select<{ paid: number }[]>(
      'SELECT COALESCE(SUM(amount), 0) AS paid FROM transactions WHERE debt_id = $1',
      [debtId],
    )
    const remaining = debt.amount - paid
    if (remaining <= 0) throw new Error('Esta deuda ya está saldada.')
    if (input.amount > remaining)
      throw new Error(`Es más de lo que falta. Solo quedan ${new Intl.NumberFormat('es-CO').format(remaining)} pesos.`)
  }

  const result = await db.execute(
    `INSERT INTO transactions (date, kind, amount, account_id, category_id, description, debt_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      input.date,
      debt.direction === 'owe' ? 'expense' : 'income',
      input.amount,
      input.account_id,
      debt.category_id,
      input.description?.trim() || null,
      debtId,
      nowLocal(),
    ],
  )
  return result.lastInsertId as number
}

export async function listDebtPayments(debtId: number): Promise<TransactionRow[]> {
  const db = await getDb()
  return db.select<TransactionRow[]>(
    `SELECT t.*, a.name AS account_name, NULL AS to_account_name, c.name AS category_name,
            c.color AS category_color, c.icon AS category_icon, d.name AS debt_name
     FROM transactions t
     JOIN accounts a ON a.id = t.account_id
     LEFT JOIN categories c ON c.id = t.category_id
     JOIN debts d ON d.id = t.debt_id
     WHERE t.debt_id = $1
     ORDER BY t.date DESC, t.id DESC`,
    [debtId],
  )
}

// Resumen para repartir la plata del mes: lo que falta pagar y cobrar, y el total pendiente
export function summarizeDebts(debts: DebtWithStatus[]) {
  let toPayMonth = 0
  let toCollectMonth = 0
  let owedByMe = 0
  let owedToMe = 0
  for (const d of debts) {
    if (d.archived) continue
    const pendingMonth = d.expected !== null ? Math.max(d.expected - d.paid_month, 0) : 0
    if (d.direction === 'owe') {
      toPayMonth += pendingMonth
      owedByMe += d.remaining ?? 0
    } else {
      toCollectMonth += pendingMonth
      owedToMe += d.remaining ?? 0
    }
  }
  return { toPayMonth, toCollectMonth, owedByMe, owedToMe }
}
