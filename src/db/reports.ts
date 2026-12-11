import { getDb } from './client'
import { shiftMonth } from '../lib/format'
import type { CategoryComparison, CategoryKind, CategoryTotal, MonthTotals, PeriodTotals } from '../types'

// Todas las consultas excluyen las transferencias: no son ingreso ni gasto.
// Un "periodo" es un prefijo de fecha: 'YYYY' (año) o 'YYYY-MM' (mes).

const PERIOD = /^\d{4}(-\d{2})?$/

function checkPeriod(period: string): void {
  if (!PERIOD.test(period)) throw new Error(`Periodo no válido: ${period}`)
}

export async function getPeriodTotals(period: string): Promise<PeriodTotals> {
  checkPeriod(period)
  const db = await getDb()
  const [row] = await db.select<PeriodTotals[]>(
    `SELECT COALESCE(SUM(CASE WHEN kind = 'income'  THEN amount END), 0) AS income,
            COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount END), 0) AS expense
     FROM transactions
     WHERE kind <> 'transfer' AND substr(date, 1, length($1)) = $1`,
    [period],
  )
  return row
}

// Ingresos y gastos por mes entre dos meses (inclusive); los meses sin movimientos salen en 0
export async function getMonthlyTotals(fromMonth: string, toMonth: string): Promise<MonthTotals[]> {
  const db = await getDb()
  const rows = await db.select<MonthTotals[]>(
    `SELECT substr(date, 1, 7) AS month,
            COALESCE(SUM(CASE WHEN kind = 'income'  THEN amount END), 0) AS income,
            COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount END), 0) AS expense
     FROM transactions
     WHERE kind <> 'transfer' AND substr(date, 1, 7) BETWEEN $1 AND $2
     GROUP BY substr(date, 1, 7)`,
    [fromMonth, toMonth],
  )
  const byMonth = new Map(rows.map((r) => [r.month, r]))
  const result: MonthTotals[] = []
  for (let m = fromMonth; m <= toMonth; m = shiftMonth(m, 1)) {
    result.push(byMonth.get(m) ?? { month: m, income: 0, expense: 0 })
  }
  return result
}

// Los últimos n meses terminando en `month` (para la gráfica del inicio)
export function getLastMonths(month: string, count: number): Promise<MonthTotals[]> {
  return getMonthlyTotals(shiftMonth(month, -(count - 1)), month)
}

export async function getTotalsByCategory(period: string, kind: CategoryKind = 'expense'): Promise<CategoryTotal[]> {
  checkPeriod(period)
  const db = await getDb()
  return db.select<CategoryTotal[]>(
    `SELECT c.id AS category_id, c.name, c.color, c.icon, SUM(t.amount) AS amount
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE t.kind = $2 AND substr(t.date, 1, length($1)) = $1
     GROUP BY c.id
     ORDER BY amount DESC, c.name`,
    [period, kind],
  )
}

// Une los totales por categoría de dos periodos para compararlos
export function compareByCategory(a: CategoryTotal[], b: CategoryTotal[]): CategoryComparison[] {
  const map = new Map<number, CategoryComparison>()
  const entry = (r: CategoryTotal): CategoryComparison => ({
    category_id: r.category_id,
    name: r.name,
    color: r.color,
    icon: r.icon,
    a: 0,
    b: 0,
    diff: 0,
  })
  for (const row of a) map.set(row.category_id, { ...entry(row), a: row.amount })
  for (const row of b) {
    const current = map.get(row.category_id) ?? entry(row)
    map.set(row.category_id, { ...current, b: row.amount })
  }
  return [...map.values()]
    .map((r) => ({ ...r, diff: r.b - r.a }))
    .sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b) || x.name.localeCompare(y.name))
}

// Agrupa las categorías pequeñas en "Otros" para que la dona no tenga más de `max` porciones
export function groupSmallest(rows: CategoryTotal[], max = 6): CategoryTotal[] {
  if (rows.length <= max) return rows
  const top = rows.slice(0, max - 1)
  const rest = rows.slice(max - 1)
  return [
    ...top,
    { category_id: -1, name: `Otros (${rest.length})`, color: '#94a3b8', icon: null, amount: rest.reduce((s, r) => s + r.amount, 0) },
  ]
}
