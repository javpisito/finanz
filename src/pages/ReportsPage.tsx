import { useState } from 'react'
import { compareByCategory, getMonthlyTotals, getPeriodTotals, getTotalsByCategory } from '../db/reports'
import { CategoryBars } from '../components/charts/CategoryBars'
import { IncomeExpenseChart } from '../components/charts/IncomeExpenseChart'
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons'
import { MonthPicker } from '../components/MonthPicker'
import { Card, CardTitle, ErrorText, Segmented, Tile } from '../components/ui'
import { currentMonth, formatCOP, formatMonth, shiftMonth } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { PeriodTotals } from '../types'

type Mode = 'month' | 'year'

const MODES: { id: Mode; label: string }[] = [
  { id: 'month', label: 'Un mes' },
  { id: 'year', label: 'Todo el año' },
]

const percentFormatter = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 0 })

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

const shortMonth = (m: string) => formatMonth(m).replace(/ de \d{4}$/, '')

export function ReportsPage() {
  const { dataVersion } = useAppState()
  const [mode, setMode] = useState<Mode>('month')
  const [month, setMonth] = useState(currentMonth())
  const [year, setYear] = useState(currentMonth().slice(0, 4))
  const period = mode === 'month' ? month : year
  const periodName = mode === 'month' ? shortMonth(month).toLowerCase() : year

  const { data, error } = useAsync(() => loadPeriod(period, mode), [period, mode, dataVersion])

  const [monthA, setMonthA] = useState(shiftMonth(currentMonth(), -1))
  const [monthB, setMonthB] = useState(currentMonth())
  const { data: comparison } = useAsync(() => loadComparison(monthA, monthB), [monthA, monthB, dataVersion])

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented label="Periodo" items={MODES} value={mode} onChange={setMode} />
        {mode === 'month' ? <MonthPicker month={month} onChange={setMonth} /> : <YearPicker year={year} onChange={setYear} />}
      </div>
      <ErrorText>{error}</ErrorText>

      {data && (
        <div className="space-y-4">
          <Totals key={period} totals={data.totals} periodName={periodName} />

          {data.months && (
            <Card i={1}>
              <CardTitle>Mes a mes en {year}</CardTitle>
              <IncomeExpenseChart months={data.months} height={220} />
              <table className="mt-5 w-full text-sm max-lg:text-xs">
                <thead className="text-left text-xs text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2 font-semibold">Mes</th>
                    <th className="py-2 text-right font-semibold">Te entró</th>
                    <th className="py-2 text-right font-semibold">Gastaste</th>
                    <th className="py-2 text-right font-semibold">Te sobró</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line tabular-nums">
                  {data.months.map((m) => {
                    const empty = m.income === 0 && m.expense === 0
                    return (
                      <tr key={m.month} className={empty ? 'text-faint' : ''}>
                        <td className="py-1.5">{shortMonth(m.month)}</td>
                        <td className="py-1.5 text-right">{empty ? '—' : formatCOP(m.income)}</td>
                        <td className="py-1.5 text-right">{empty ? '—' : formatCOP(m.expense)}</td>
                        <td className={`py-1.5 text-right ${empty ? '' : 'font-semibold'} ${m.income - m.expense < 0 ? 'text-expense' : ''}`}>
                          {empty ? '—' : formatCOP(m.income - m.expense)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="border-t border-line-strong font-semibold tabular-nums">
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

          <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-1">
            <Card i={2} className="col-span-2 max-lg:col-span-1">
              <CardTitle>¿En qué gastaste en {periodName}?</CardTitle>
              {data.expenses.length > 0 ? (
                <CategoryBars rows={data.expenses} />
              ) : (
                <p className="py-6 text-center text-sm text-muted">No hay gastos en {periodName}.</p>
              )}
            </Card>
            <Card i={3}>
              <CardTitle>¿De dónde te entró?</CardTitle>
              {data.incomes.length > 0 ? (
                <ul className="divide-y divide-line text-sm">
                  {data.incomes.map((r) => (
                    <li key={r.category_id} className="flex justify-between gap-3 py-2.5">
                      <span className="truncate font-semibold">{r.name}</span>
                      <span className="font-semibold tabular-nums">{formatCOP(r.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted">No te entró nada en {periodName}.</p>
              )}
            </Card>
          </div>
        </div>
      )}

      <Card i={4} className="mt-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-[15px] font-semibold">Comparar dos meses</h2>
          <div className="flex items-center gap-2 max-lg:w-full max-lg:justify-between">
            <MonthPicker month={monthA} onChange={setMonthA} />
            <span className="text-sm text-muted">
              <span className="max-lg:hidden">contra</span>
              <span className="lg:hidden">y</span>
            </span>
            <MonthPicker month={monthB} onChange={setMonthB} />
          </div>
        </div>
        {comparison && (
          <table className="w-full text-sm max-lg:text-xs max-lg:[&_td+td]:pl-2 max-lg:[&_th+th]:pl-2">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-semibold" />
                <th className="py-2 text-right font-semibold">{shortMonth(monthA)}</th>
                <th className="py-2 text-right font-semibold">{shortMonth(monthB)}</th>
                <th className="w-52 py-2 text-right font-semibold max-lg:w-auto">¿Qué cambió?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              <CompareRow label="Te entró" a={comparison.totalsA.income} b={comparison.totalsB.income} upIsGood strong />
              <CompareRow label="Gastaste" a={comparison.totalsA.expense} b={comparison.totalsB.expense} strong />
              <CompareRow
                label="Te sobró"
                a={comparison.totalsA.income - comparison.totalsA.expense}
                b={comparison.totalsB.income - comparison.totalsB.expense}
                upIsGood
                strong
              />
              {comparison.rows.length > 0 && (
                <tr>
                  <td colSpan={4} className="pb-1 pt-4 text-xs font-semibold text-muted">
                    Gastos por categoría
                  </td>
                </tr>
              )}
              {comparison.rows.map((r) => (
                <CompareRow key={r.category_id} label={r.name} a={r.a} b={r.b} />
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}

function Totals({ totals, periodName }: { totals: PeriodTotals; periodName: string }) {
  const left = totals.income - totals.expense
  const savingsRate = totals.income > 0 ? left / totals.income : null
  return (
    <section aria-label="Resumen" className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-lg:gap-3">
      <Tile i={0} label={`Te entró en ${periodName}`} value={totals.income} format={formatCOP} valueClassName="text-income" />
      <Tile i={1} label={`Gastaste en ${periodName}`} value={totals.expense} format={formatCOP} valueClassName="text-expense" />
      <Tile
        i={2}
        label={left < 0 ? 'Gastaste de más' : 'Te sobró'}
        value={Math.abs(left)}
        format={formatCOP}
        valueClassName={left < 0 ? 'text-expense' : ''}
      />
      <Tile
        i={3}
        tone="ink"
        label="Ahorraste"
        value={savingsRate === null ? 0 : Math.round(savingsRate * 100)}
        format={(v) => (savingsRate === null ? '—' : percentFormatter.format(v / 100))}
        note={savingsRate === null ? 'Aún no te ha entrado plata' : 'De cada $100 que te entraron'}
      />
    </section>
  )
}

// Explica la diferencia en palabras. Para gastos, subir es malo (rojo); para lo demás, subir es bueno (verde).
function CompareRow({ label, a, b, upIsGood = false, strong = false }: { label: string; a: number; b: number; upIsGood?: boolean; strong?: boolean }) {
  const diff = b - a
  const good = diff === 0 ? null : upIsGood ? diff > 0 : diff < 0
  const tone = good === null ? 'text-faint' : good ? 'text-income' : 'text-expense'
  const text = diff === 0 ? 'Igual' : `${formatCOP(Math.abs(diff))} ${diff > 0 ? 'más' : 'menos'}`
  return (
    <tr className={strong ? 'font-semibold' : ''}>
      <td className="py-1.5">{label}</td>
      <td className="whitespace-nowrap py-1.5 text-right">{formatCOP(a)}</td>
      <td className="whitespace-nowrap py-1.5 text-right">{formatCOP(b)}</td>
      <td className={`whitespace-nowrap py-1.5 text-right ${tone}`}>
        <span className="max-lg:hidden">{text}</span>
        {/* Celular: con signo, para que quepa en una línea */}
        <span className="lg:hidden">{diff === 0 ? text : `${diff > 0 ? '+' : '−'} ${formatCOP(Math.abs(diff))}`}</span>
      </td>
    </tr>
  )
}

function YearPicker({ year, onChange }: { year: string; onChange: (y: string) => void }) {
  const arrow = 'grid h-8 w-8 max-lg:h-10 max-lg:w-10 place-items-center rounded-full text-muted transition-colors hover:bg-well hover:text-fg'
  return (
    <div className="flex h-10 items-center rounded-full bg-glass px-1 shadow-[inset_0_0_0_1px_var(--cb-line-2)]">
      <button type="button" className={arrow} aria-label="Año anterior" onClick={() => onChange(String(Number(year) - 1))}>
        <ChevronLeftIcon />
      </button>
      <span className="min-w-20 text-center text-[13.5px] font-semibold">{year}</span>
      <button type="button" className={arrow} aria-label="Año siguiente" onClick={() => onChange(String(Number(year) + 1))}>
        <ChevronRightIcon />
      </button>
    </div>
  )
}
