import { useState } from 'react'
import { compareByCategory, getMonthlyTotals, getPeriodTotals, getTotalsByCategory } from '../db/reports'
import { CategoryBars } from '../components/charts/CategoryBars'
import { IncomeExpenseChart } from '../components/charts/IncomeExpenseChart'
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons'
import { MonthPicker } from '../components/MonthPicker'
import { Card, ErrorText, PageHeader } from '../components/ui'
import { currentMonth, formatCOP, formatMonth, shiftMonth } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { PeriodTotals } from '../types'

type Mode = 'month' | 'year'

const percentFormatter = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 1 })

async function loadPeriod(period: string, mode: Mode) {
  const year = period.slice(0, 4)
  const [totals, expenses, incomes, months] = await Promise.all([
    getPeriodTotals(period),
    getTotalsByCategory(period, 'expense'),
    getTotalsByCategory(period, 'income'),
    mode === 'year' ? getMonthlyTotals(`${year}-01`, `${year}-12`) : Promise.resolve(null),
  ])
  return { totals, expenses, incomes, months }
}

async function loadComparison(a: string, b: string) {
  const [totalsA, totalsB, catA, catB] = await Promise.all([
    getPeriodTotals(a),
    getPeriodTotals(b),
    getTotalsByCategory(a),
    getTotalsByCategory(b),
  ])
  return { totalsA, totalsB, rows: compareByCategory(catA, catB) }
}

export function ReportsPage() {
  const { dataVersion } = useAppState()
  const [mode, setMode] = useState<Mode>('month')
  const [month, setMonth] = useState(currentMonth())
  const [year, setYear] = useState(currentMonth().slice(0, 4))
  const period = mode === 'month' ? month : year
  const periodName = mode === 'month' ? formatMonth(month).toLowerCase() : year

  const { data, error } = useAsync(() => loadPeriod(period, mode), [period, mode, dataVersion])

  const [monthA, setMonthA] = useState(shiftMonth(currentMonth(), -1))
  const [monthB, setMonthB] = useState(currentMonth())
  const { data: comparison } = useAsync(() => loadComparison(monthA, monthB), [monthA, monthB, dataVersion])

  return (
    <>
      <PageHeader
        title="Reportes"
        actions={
          <>
            <div role="radiogroup" aria-label="Periodo" className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['month', 'year'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`rounded-md px-3 py-1 text-sm font-medium ${
                    mode === m ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {m === 'month' ? 'Mes' : 'Año'}
                </button>
              ))}
            </div>
            {mode === 'month' ? <MonthPicker month={month} onChange={setMonth} /> : <YearPicker year={year} onChange={setYear} />}
          </>
        }
      />
      <ErrorText>{error}</ErrorText>

      {data && (
        <div className="space-y-4">
          <Totals totals={data.totals} />

          {data.months && (
            <Card>
              <h2 className="mb-4 text-sm font-semibold">Resumen por mes · {year}</h2>
              <IncomeExpenseChart months={data.months} height={220} />
              <table className="mt-5 w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 font-medium">Mes</th>
                    <th className="py-2 text-right font-medium">Ingresos</th>
                    <th className="py-2 text-right font-medium">Gastos</th>
                    <th className="py-2 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                  {data.months.map((m) => (
                    <tr key={m.month} className={m.income === 0 && m.expense === 0 ? 'text-slate-400' : ''}>
                      <td className="py-1.5">{formatMonth(m.month).replace(/ de \d{4}$/, '')}</td>
                      <td className="py-1.5 text-right">{formatCOP(m.income)}</td>
                      <td className="py-1.5 text-right">{formatCOP(m.expense)}</td>
                      <td
                        className={`py-1.5 text-right ${m.income === 0 && m.expense === 0 ? '' : 'font-medium'} ${m.income - m.expense < 0 ? 'text-expense' : ''}`}
                      >
                        {formatCOP(m.income - m.expense)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-200 font-semibold tabular-nums dark:border-slate-800">
                  <tr>
                    <td className="py-2">Total {year}</td>
                    <td className="py-2 text-right text-income">{formatCOP(data.totals.income)}</td>
                    <td className="py-2 text-right text-expense">{formatCOP(data.totals.expense)}</td>
                    <td className={`py-2 text-right ${data.totals.income - data.totals.expense < 0 ? 'text-expense' : ''}`}>
                      {formatCOP(data.totals.income - data.totals.expense)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </Card>
          )}

          <div className="grid grid-cols-3 gap-4">
            <Card className="col-span-2">
              <h2 className="mb-4 text-sm font-semibold">Gastos por categoría · {periodName}</h2>
              {data.expenses.length > 0 ? (
                <CategoryBars rows={data.expenses} />
              ) : (
                <p className="py-6 text-center text-sm text-slate-500">No hay gastos en este periodo.</p>
              )}
            </Card>
            <Card>
              <h2 className="mb-4 text-sm font-semibold">Ingresos por fuente · {periodName}</h2>
              {data.incomes.length > 0 ? (
                <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {data.incomes.map((r) => (
                    <li key={r.category_id} className="flex justify-between py-2">
                      <span>{r.name}</span>
                      <span className="font-medium tabular-nums">{formatCOP(r.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-slate-500">No hay ingresos en este periodo.</p>
              )}
            </Card>
          </div>
        </div>
      )}

      <Card className="mt-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold">Comparar meses</h2>
          <div className="flex items-center gap-2">
            <MonthPicker month={monthA} onChange={setMonthA} />
            <span className="text-sm text-slate-500">contra</span>
            <MonthPicker month={monthB} onChange={setMonthB} />
          </div>
        </div>
        {comparison && (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="py-2 font-medium">Concepto</th>
                <th className="py-2 text-right font-medium">{formatMonth(monthA)}</th>
                <th className="py-2 text-right font-medium">{formatMonth(monthB)}</th>
                <th className="py-2 text-right font-medium">Diferencia</th>
                <th className="w-20 py-2 text-right font-medium">Cambio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
              <CompareRow label="Ingresos" a={comparison.totalsA.income} b={comparison.totalsB.income} upIsGood strong />
              <CompareRow label="Gastos" a={comparison.totalsA.expense} b={comparison.totalsB.expense} strong />
              <CompareRow
                label="Balance"
                a={comparison.totalsA.income - comparison.totalsA.expense}
                b={comparison.totalsB.income - comparison.totalsB.expense}
                upIsGood
                strong
              />
              {comparison.rows.length > 0 && (
                <tr>
                  <td colSpan={5} className="pb-1 pt-4 text-xs font-medium text-slate-500">
                    Gastos por categoría
                  </td>
                </tr>
              )}
              {comparison.rows.map((r) => (
                <CompareRow key={r.category_id} label={r.name} color={r.color} a={r.a} b={r.b} />
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}

function Totals({ totals }: { totals: PeriodTotals }) {
  const balance = totals.income - totals.expense
  const savingsRate = totals.income > 0 ? balance / totals.income : null
  return (
    <div className="grid grid-cols-4 gap-4">
      <Tile label="Ingresos" value={formatCOP(totals.income)} className="text-income" />
      <Tile label="Gastos" value={formatCOP(totals.expense)} className="text-expense" />
      <Tile label="Balance" value={formatCOP(balance)} className={balance < 0 ? 'text-expense' : ''} />
      <Tile
        label="Tasa de ahorro"
        value={savingsRate === null ? '—' : percentFormatter.format(savingsRate)}
        hint="Balance ÷ ingresos"
        className={savingsRate !== null && savingsRate < 0 ? 'text-expense' : ''}
      />
    </div>
  )
}

function Tile({ label, value, className = '', hint }: { label: string; value: string; className?: string; hint?: string }) {
  return (
    <Card>
      <p className="text-sm text-slate-500" title={hint}>
        {label}
      </p>
      <p className={`mt-1 text-2xl font-semibold ${className}`}>{value}</p>
    </Card>
  )
}

// Para gastos, subir es malo (rojo); para ingresos y balance, subir es bueno (verde)
function CompareRow({
  label,
  a,
  b,
  upIsGood = false,
  strong = false,
  color,
}: {
  label: string
  a: number
  b: number
  upIsGood?: boolean
  strong?: boolean
  color?: string | null
}) {
  const diff = b - a
  const good = diff === 0 ? null : upIsGood ? diff > 0 : diff < 0
  const tone = good === null ? 'text-slate-400' : good ? 'text-income' : 'text-expense'
  const change = a !== 0 ? percentFormatter.format(diff / Math.abs(a)) : b !== 0 ? 'nuevo' : '—'
  return (
    <tr className={strong ? 'font-medium' : ''}>
      <td className="py-1.5">
        <span className="flex items-center gap-2">
          {color !== undefined && <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color ?? '#94a3b8' }} />}
          {label}
        </span>
      </td>
      <td className="py-1.5 text-right">{formatCOP(a)}</td>
      <td className="py-1.5 text-right">{formatCOP(b)}</td>
      <td className={`py-1.5 text-right ${tone}`}>
        {diff > 0 ? '+' : ''}
        {formatCOP(diff)}
      </td>
      <td className={`py-1.5 text-right text-xs ${tone}`}>{diff > 0 && change !== 'nuevo' ? `+${change}` : change}</td>
    </tr>
  )
}

function YearPicker({ year, onChange }: { year: string; onChange: (y: string) => void }) {
  const arrow = 'px-2 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white'
  return (
    <div className="flex items-center rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
      <button type="button" className={arrow} aria-label="Año anterior" onClick={() => onChange(String(Number(year) - 1))}>
        <ChevronLeftIcon />
      </button>
      <span className="min-w-20 text-center text-sm">{year}</span>
      <button type="button" className={arrow} aria-label="Año siguiente" onClick={() => onChange(String(Number(year) + 1))}>
        <ChevronRightIcon />
      </button>
    </div>
  )
}
