import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { listAccounts } from '../db/accounts'
import { budgetLevel, listBudgetStatus } from '../db/budgets'
import { goalProgress, listGoals } from '../db/goals'
import { getLastMonths, getPeriodTotals, getTotalsByCategory, groupSmallest } from '../db/reports'
import { countTransactions } from '../db/transactions'
import { CategoryDonut } from '../components/charts/CategoryDonut'
import { IncomeExpenseChart } from '../components/charts/IncomeExpenseChart'
import { MonthPicker } from '../components/MonthPicker'
import { ProgressBar } from '../components/ProgressBar'
import { Button, Card, ErrorText, PageHeader } from '../components/ui'
import { ACCOUNT_TYPE_LABELS, currentMonth, formatCOP, formatMonth, todayISO } from '../lib/format'
import { LEVEL_BAR, LEVEL_TEXT } from '../lib/levels'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'

async function loadDashboard(month: string) {
  const [accounts, totals, categories, lastMonths, goals, budgets, count] = await Promise.all([
    listAccounts(),
    getPeriodTotals(month),
    getTotalsByCategory(month),
    getLastMonths(month, 6),
    listGoals(),
    listBudgetStatus(month),
    countTransactions(),
  ])
  const budgeted = budgets.filter((b) => b.budget !== null)
  return {
    accounts,
    totals,
    categories: groupSmallest(categories, 6),
    lastMonths,
    goals: goals.filter((g) => g.status === 'active'),
    budgetAlerts: budgeted
      .map((b) => ({ ...b, level: budgetLevel(b.spent, b.budget as number) }))
      .filter((b) => b.level !== 'ok')
      .sort((x, y) => y.spent / (y.budget as number) - x.spent / (x.budget as number)),
    hasBudgets: budgeted.length > 0,
    isEmpty: count === 0,
  }
}

export function DashboardPage() {
  const { dataVersion, openNewTransaction } = useAppState()
  const [month, setMonth] = useState(currentMonth())
  const { data, error } = useAsync(() => loadDashboard(month), [month, dataVersion])

  const totalBalance = data?.accounts.reduce((s, a) => s + a.balance, 0) ?? 0
  const balance = data ? data.totals.income - data.totals.expense : 0
  const monthName = formatMonth(month).toLowerCase()

  return (
    <>
      <PageHeader title="Inicio" actions={<MonthPicker month={month} onChange={setMonth} />} />
      <ErrorText>{error}</ErrorText>

      {data && (
        <div className="space-y-4">
          {data.isEmpty && (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-300 px-6 py-5 dark:border-slate-700">
              <div>
                <p className="font-semibold">Bienvenido a Mis Finanzas</p>
                <p className="mt-0.5 text-sm text-slate-500">
                  Registra tu primer movimiento para ver aquí tus gráficas. Primero puedes ajustar los saldos iniciales en Configuración.
                </p>
              </div>
              <Button className="whitespace-nowrap" onClick={openNewTransaction}>
                Registrar movimiento
              </Button>
            </div>
          )}

          <div className="grid grid-cols-4 gap-4">
            <Stat label="Ingresos del mes" value={data.totals.income} className="text-income" />
            <Stat label="Gastos del mes" value={data.totals.expense} className="text-expense" />
            <Stat label="Balance del mes" value={balance} className={balance < 0 ? 'text-expense' : ''} />
            <Stat label="Saldo total hoy" value={totalBalance} className={totalBalance < 0 ? 'text-expense' : ''} />
          </div>

          <div className="grid grid-cols-5 gap-4">
            <Panel title="Gastos por categoría" className="col-span-3">
              {data.categories.length > 0 ? (
                <CategoryDonut rows={data.categories} />
              ) : (
                <Empty>No hay gastos en {monthName}.</Empty>
              )}
            </Panel>

            <Panel title="Saldo por cuenta" className="col-span-2" link={{ to: '/configuracion', label: 'Gestionar' }}>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {a.name} <span className="text-xs text-slate-400">· {ACCOUNT_TYPE_LABELS[a.type]}</span>
                    </span>
                    <span className={`font-medium tabular-nums ${a.balance < 0 ? 'text-expense' : ''}`}>{formatCOP(a.balance)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="grid grid-cols-5 gap-4">
            <Panel title="Ingresos vs gastos · últimos 6 meses" className="col-span-3">
              {data.lastMonths.some((m) => m.income > 0 || m.expense > 0) ? (
                <IncomeExpenseChart months={data.lastMonths} />
              ) : (
                <Empty>Aún no hay ingresos ni gastos en los últimos 6 meses.</Empty>
              )}
            </Panel>

            <div className="col-span-2 space-y-4">
              <Panel title="Presupuestos en alerta" link={{ to: '/presupuestos', label: 'Ver todos' }}>
                {data.budgetAlerts.length > 0 ? (
                  <ul className="space-y-3">
                    {data.budgetAlerts.map((b) => (
                      <li key={b.category_id} className="text-sm">
                        <div className="mb-1 flex justify-between">
                          <span>{b.name}</span>
                          <span className={`text-xs font-medium tabular-nums ${LEVEL_TEXT[b.level]}`}>
                            {b.level === 'over'
                              ? `Te pasaste ${formatCOP(b.spent - (b.budget as number))}`
                              : `${Math.floor((b.spent / (b.budget as number)) * 100)} %`}
                          </span>
                        </div>
                        <ProgressBar percent={(b.spent / (b.budget as number)) * 100} className={LEVEL_BAR[b.level]} label={`Presupuesto de ${b.name}`} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>
                    {data.hasBudgets ? (
                      'Todo bajo control: ningún presupuesto pasa del 80 %.'
                    ) : (
                      <>
                        No hay presupuestos para este mes. <Link className="text-indigo-600 underline dark:text-indigo-400" to="/presupuestos">Definir topes</Link>
                      </>
                    )}
                  </Empty>
                )}
              </Panel>

              <Panel title="Metas de ahorro" link={{ to: '/metas', label: 'Ver metas' }}>
                {data.goals.length > 0 ? (
                  <ul className="space-y-3">
                    {data.goals.map((g) => {
                      const p = goalProgress(g, todayISO())
                      return (
                        <li key={g.id} className="text-sm">
                          <div className="mb-1 flex justify-between gap-2">
                            <span className="truncate">{g.name}</span>
                            <span className="text-xs tabular-nums text-slate-500">
                              {g.target_amount > 0 ? `${formatCOP(p.saved)} · ${p.percent} %` : 'sin monto objetivo'}
                            </span>
                          </div>
                          <ProgressBar percent={p.percent} color={g.color ?? '#6366f1'} label={`Progreso de ${g.name}`} />
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <Empty>
                    No tienes metas activas. <Link className="text-indigo-600 underline dark:text-indigo-400" to="/metas">Crear una meta</Link>
                  </Empty>
                )}
              </Panel>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Stat({ label, value, className = '' }: { label: string; value: number; className?: string }) {
  return (
    <Card>
      <p className="truncate text-sm text-slate-500" title={label}>
        {label}
      </p>
      <p className={`mt-1 text-2xl font-semibold ${className}`}>{formatCOP(value)}</p>
    </Card>
  )
}

function Panel({
  title,
  children,
  className = '',
  link,
}: {
  title: string
  children: ReactNode
  className?: string
  link?: { to: string; label: string }
}) {
  return (
    <Card className={className}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {link && (
          <Link to={link.to} className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </Card>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-slate-500">{children}</p>
}
