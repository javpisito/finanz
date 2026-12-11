import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { listAccounts } from '../db/accounts'
import { budgetLevel, listBudgetStatus } from '../db/budgets'
import { goalProgress, listGoals } from '../db/goals'
import { getPeriodTotals, getTotalsByCategory, groupSmallest } from '../db/reports'
import { countTransactions } from '../db/transactions'
import { listDebts, summarizeDebts } from '../db/debts'
import { CategoryBars } from '../components/charts/CategoryBars'
import { MonthPicker } from '../components/MonthPicker'
import { ProgressBar } from '../components/ProgressBar'
import { Button, Card, CardTitle, ErrorText, PageHeader, Tile } from '../components/ui'
import { ACCOUNT_TYPE_LABELS, currentMonth, formatCOP, formatMonth, todayISO } from '../lib/format'
import { LEVEL_BAR, LEVEL_TEXT } from '../lib/levels'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'

async function loadDashboard(month: string) {
  const [accounts, totals, categories, goals, budgets, count, debts] = await Promise.all([
    listAccounts(),
    getPeriodTotals(month),
    getTotalsByCategory(month),
    listGoals(),
    listBudgetStatus(month),
    countTransactions(),
    listDebts(month, todayISO()),
  ])
  return {
    accounts,
    totals,
    categories: groupSmallest(categories, 6),
    // Solo las metas con un monto objetivo dicen algo en el inicio
    goals: goals.filter((g) => g.status === 'active' && g.target_amount > 0),
    budgetAlerts: budgets
      .filter((b) => b.budget !== null)
      .map((b) => ({ ...b, budget: b.budget as number, level: budgetLevel(b.spent, b.budget as number) }))
      .filter((b) => b.level !== 'ok')
      .sort((x, y) => y.spent / y.budget - x.spent / x.budget),
    isEmpty: count === 0,
    // Pagos del mes que aún faltan, por fecha
    duePayments: debts
      .filter((d) => d.direction === 'owe' && d.expected !== null && d.state !== 'paid')
      .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')),
    debtSummary: summarizeDebts(debts),
  }
}

export function DashboardPage() {
  const { dataVersion, openNewTransaction } = useAppState()
  const [month, setMonth] = useState(currentMonth())
  const { data, error } = useAsync(() => loadDashboard(month), [month, dataVersion])

  const totalBalance = data?.accounts.reduce((s, a) => s + a.balance, 0) ?? 0
  const left = data ? data.totals.income - data.totals.expense : 0
  const monthName = formatMonth(month).replace(/ de \d{4}$/, '').toLowerCase()

  return (
    <>
      <PageHeader title="Inicio" actions={<MonthPicker month={month} onChange={setMonth} />} />
      <ErrorText>{error}</ErrorText>

      {data && (
        <div className="space-y-4">
          {data.isEmpty && (
            <Card className="flex items-center justify-between gap-6">
              <div>
                <p className="text-lg font-semibold">Empieza registrando lo que gastas y lo que te entra</p>
                <p className="mt-1 text-sm text-muted">
                  Con cada registro, esta pantalla te muestra en qué se va tu plata. Si tus cuentas ya tienen saldo, ponlo en
                  Configuración.
                </p>
              </div>
              <Button onClick={openNewTransaction}>Registrar el primero</Button>
            </Card>
          )}

          <section aria-label="Resumen" className="grid grid-cols-4 gap-4">
            <Tile i={0} tone="ink" label="Tienes en total" value={totalBalance} format={formatCOP} note={`Sumando tus ${data.accounts.length} cuentas`} />
            <Tile i={1} label={`Te entró en ${monthName}`} value={data.totals.income} format={formatCOP} valueClassName="text-income" />
            <Tile i={2} label={`Gastaste en ${monthName}`} value={data.totals.expense} format={formatCOP} valueClassName="text-expense" />
            <Tile
              i={3}
              label={left < 0 ? 'Gastaste de más' : 'Te sobró'}
              value={Math.abs(left)}
              format={formatCOP}
              valueClassName={left < 0 ? 'text-expense' : ''}
              note={left < 0 ? 'Gastaste más de lo que te entró' : 'Lo que te entró menos lo que gastaste'}
            />
          </section>

          {data.duePayments.length > 0 && (
            <Card i={1}>
              <CardTitle action={<SmallLink to="/deudas">Ver deudas</SmallLink>}>Te falta pagar en {monthName}</CardTitle>
              <div className="grid grid-cols-[1fr_17rem] gap-8">
                <ul className="divide-y divide-line">
                  {data.duePayments.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0">
                        <b className="font-semibold">{d.name}</b>
                        {d.due_date && (
                          <span className={`ml-2 text-xs ${d.state === 'late' ? 'font-semibold text-expense' : 'text-faint'}`}>
                            {d.state === 'late' ? 'atrasado, ' : ''}día {Number(d.due_date.slice(8))}
                          </span>
                        )}
                      </span>
                      <span className="font-semibold tabular-nums">{formatCOP((d.expected ?? 0) - d.paid_month)}</span>
                    </li>
                  ))}
                </ul>
                <div className="rounded-[18px] bg-well p-4 text-sm">
                  <p className="text-muted">Tienes {formatCOP(totalBalance)}.</p>
                  <p className="text-muted">
                    Si pagas todo esto ({formatCOP(data.debtSummary.toPayMonth)}), te quedan:
                  </p>
                  <p className={`mt-1 text-[24px] font-semibold tracking-[-0.02em] ${totalBalance - data.debtSummary.toPayMonth < 0 ? 'text-expense' : ''}`}>
                    {formatCOP(totalBalance - data.debtSummary.toPayMonth)}
                  </p>
                </div>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-12 gap-4">
            <Card i={1} className="col-span-7">
              <CardTitle action={<SmallLink to="/movimientos">Ver movimientos</SmallLink>}>¿En qué se te fue la plata?</CardTitle>
              {data.categories.length > 0 ? (
                <CategoryBars rows={data.categories} compact />
              ) : (
                <Empty>Aún no hay gastos en {monthName}.</Empty>
              )}
            </Card>

            <Card i={2} className="col-span-5">
              <CardTitle action={<SmallLink to="/configuracion">Editar</SmallLink>}>Tus cuentas</CardTitle>
              <ul className="divide-y divide-line">
                {data.accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <b className="block truncate font-semibold">{a.name}</b>
                      <small className="text-xs text-faint">{ACCOUNT_TYPE_LABELS[a.type]}</small>
                    </span>
                    <span className={`font-semibold tabular-nums ${a.balance < 0 ? 'text-expense' : ''}`}>{formatCOP(a.balance)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {(data.budgetAlerts.length > 0 || data.goals.length > 0) && (
            <div className="grid grid-cols-2 gap-4">
              {data.budgetAlerts.length > 0 && (
                <Card i={3}>
                  <CardTitle action={<SmallLink to="/presupuestos">Ver presupuestos</SmallLink>}>Ojo con estos gastos</CardTitle>
                  <ul className="space-y-4">
                    {data.budgetAlerts.map((b) => (
                      <li key={b.category_id} className="text-sm">
                        <div className="mb-1.5 flex justify-between gap-2">
                          <span className="font-semibold">{b.name}</span>
                          <span className={`text-xs font-semibold tabular-nums ${LEVEL_TEXT[b.level]}`}>
                            {b.level === 'over'
                              ? `Te pasaste ${formatCOP(b.spent - b.budget)}`
                              : `Te quedan ${formatCOP(b.budget - b.spent)}`}
                          </span>
                        </div>
                        <ProgressBar percent={(b.spent / b.budget) * 100} className={LEVEL_BAR[b.level]} label={`Presupuesto de ${b.name}`} />
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {data.goals.length > 0 && (
                <Card i={4}>
                  <CardTitle action={<SmallLink to="/metas">Ver metas</SmallLink>}>Tus metas de ahorro</CardTitle>
                  <ul className="space-y-4">
                    {data.goals.map((g) => {
                      const p = goalProgress(g, todayISO())
                      return (
                        <li key={g.id} className="text-sm">
                          <div className="mb-1.5 flex justify-between gap-2">
                            <span className="truncate font-semibold">{g.name}</span>
                            <span className="text-xs tabular-nums text-muted">
                              {formatCOP(p.saved)} de {formatCOP(g.target_amount)}
                            </span>
                          </div>
                          <ProgressBar percent={p.percent} color={g.color ?? undefined} label={`Progreso de ${g.name}`} />
                        </li>
                      )
                    })}
                  </ul>
                </Card>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}

function SmallLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="text-[12.5px] font-semibold text-muted underline decoration-line-strong underline-offset-[3px] hover:text-fg hover:decoration-current"
    >
      {children}
    </Link>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted">{children}</p>
}
