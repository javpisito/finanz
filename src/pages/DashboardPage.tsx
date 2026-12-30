import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { listAccounts } from '../db/accounts'
import { budgetLevel, listBudgetStatus } from '../db/budgets'
import { goalProgress, listGoals } from '../db/goals'
import { getPeriodTotals, getTotalsByCategory, groupSmallest } from '../db/reports'
import { countTransactions } from '../db/transactions'
import { listDebts, summarizeDebts } from '../db/debts'
import { listPendingIncomes, sumPending } from '../db/incomes'
import { ConfirmIncomeModal } from '../components/ConfirmIncomeModal'
import type { PendingIncome } from '../types'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { MonthPicker } from '../components/MonthPicker'
import { ProgressBar } from '../components/ProgressBar'
import { IconTile } from '../components/IconTile'
import { Button, Card, Count, ErrorText, LinkButton, SectionLabel } from '../components/ui'
import { categoryVisual } from '../lib/categoryVisual'
import { useIsDark } from '../lib/chartTheme'
import { currentMonth, formatCOP, formatDate, formatMonth, todayISO } from '../lib/format'
import { LEVEL_BAR, LEVEL_TEXT } from '../lib/levels'
import { monthSummary } from '../lib/monthSummary'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'

async function loadDashboard(month: string) {
  const [accounts, totals, categories, goals, budgets, count, debts, pendingIncomes] = await Promise.all([
    listAccounts(),
    getPeriodTotals(month),
    getTotalsByCategory(month),
    listGoals(),
    listBudgetStatus(month),
    countTransactions(),
    listDebts(month, todayISO()),
    // Ingresos fijos sin confirmar hasta el final del mes (incluye los atrasados de meses anteriores)
    listPendingIncomes(month, todayISO()),
  ])
  return {
    accounts,
    totals,
    categories: groupSmallest(categories, 5),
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
    pendingIncomes,
  }
}

export function DashboardPage() {
  const { dataVersion, openNewTransaction, refreshData } = useAppState()
  const [month, setMonth] = useState(currentMonth())
  const [confirming, setConfirming] = useState<PendingIncome | null>(null)
  const { data, error } = useAsync(() => loadDashboard(month), [month, dataVersion])
  const dark = useIsDark()

  const totalBalance = data?.accounts.reduce((s, a) => s + a.balance, 0) ?? 0
  const monthName = formatMonth(month).replace(/ de \d{4}$/, '').toLowerCase()
  const available = data ? totalBalance + sumPending(data.pendingIncomes) - data.debtSummary.toPayMonth : 0
  const summary = monthSummary(data?.totals.income ?? 0, data?.totals.expense ?? 0)
  const maxCategory = Math.max(1, ...(data?.categories.map((c) => c.amount) ?? []))
  // Una cifra muy larga se achica en el celular para que quepa en una línea
  const totalText = formatCOP(totalBalance)

  return (
    <>
      <header className="mb-6 flex items-center justify-between max-lg:mb-5">
        <MonthPicker month={month} onChange={setMonth} />
        <h1 className="sr-only">Inicio</h1>
      </header>
      <ErrorText>{error}</ErrorText>

      {data && (
        <div className="space-y-5">
          {data.isEmpty && (
            <Card className="flex items-center justify-between gap-6 max-lg:flex-col max-lg:items-start max-lg:gap-4">
              <div>
                <p className="text-lg font-semibold">Empieza registrando lo que gastas y lo que te entra</p>
                <p className="mt-1 text-sm text-muted">
                  Con cada registro, esta pantalla te muestra en qué se va tu plata. Si tus cuentas ya tienen saldo, ponlo en
                  Cuentas.
                </p>
              </div>
              <Button onClick={openNewTransaction}>Registrar el primero</Button>
            </Card>
          )}

          <div className="grid grid-cols-12 items-center gap-5 max-lg:grid-cols-1">
            {/* Saldo total: la cifra grande, sin tarjeta */}
            <section aria-label="Saldo total" className="col-span-5 min-w-0 max-lg:col-span-1">
              <p className="text-[13px] text-muted">Tienes en total</p>
              <p
                className={`truncate font-bold tabular-nums leading-tight tracking-[-1.2px] ${
                  totalText.length > 12 ? 'text-[44px] max-lg:text-[34px]' : 'text-[44px]'
                } ${totalBalance < 0 ? 'text-danger' : ''}`}
              >
                <Count value={totalBalance} format={formatCOP} />
              </p>
              <p className="text-[13px] text-muted">
                Sumando tus {data.accounts.length} {data.accounts.length === 1 ? 'cuenta' : 'cuentas'}
              </p>
            </section>

            {/* Resumen del mes: lo que entró, lo que gastaste y cuánto queda */}
            <Card i={1} className="col-span-7 max-lg:col-span-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[13px] text-muted">
                    <ArrowDownLeft size={15} className="text-income" aria-hidden="true" /> Te entró
                  </p>
                  <p className="truncate text-[22px] font-bold tabular-nums text-income">
                    <Count value={data.totals.income} format={formatCOP} delay={0.15} />
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[13px] text-muted">
                    <ArrowUpRight size={15} className="text-expense" aria-hidden="true" /> Gastaste
                  </p>
                  <p className="truncate text-[22px] font-bold tabular-nums text-expense">
                    <Count value={data.totals.expense} format={formatCOP} delay={0.2} />
                  </p>
                </div>
              </div>
              <div className="mt-3">
                <ProgressBar
                  percent={summary.percent}
                  height={8}
                  className={summary.kind === 'over' ? 'bg-danger' : 'bg-expense'}
                  label="Parte de lo que te entró que ya gastaste"
                />
              </div>
              <p className="mt-3 text-[14px] text-body">
                {summary.kind === 'under' && (
                  <>
                    Has gastado el <b className="font-bold">{summary.percent} %</b> de lo que te entró. Te quedan{' '}
                    <b className="font-bold text-income">{formatCOP(summary.left)}</b>.
                  </>
                )}
                {summary.kind === 'over' && (
                  <>
                    Gastaste <b className="font-bold text-danger">{formatCOP(-summary.left)}</b> más de lo que te entró.
                  </>
                )}
                {summary.kind === 'none' &&
                  (data.totals.expense > 0 ? (
                    <>
                      Este mes no te ha entrado plata todavía. Llevas <b className="font-bold">{formatCOP(data.totals.expense)}</b> en
                      gastos.
                    </>
                  ) : (
                    'Todavía no hay movimientos este mes.'
                  ))}
              </p>
            </Card>
          </div>

          {(data.duePayments.length > 0 || data.pendingIncomes.length > 0) && (
            <Card i={2}>
              <SectionLabel action={<LinkButton to="/plan/deudas">Ver deudas</LinkButton>}>Para repartir en {monthName}</SectionLabel>
              <div className="grid grid-cols-[1fr_1fr_16rem] gap-8 max-lg:grid-cols-1 max-lg:gap-5">
                <div>
                  <h3 className="mb-1 text-[13px] font-semibold text-muted">Te falta recibir</h3>
                  {data.pendingIncomes.length === 0 ? (
                    <p className="py-2 text-sm text-faint">
                      Nada pendiente.{' '}
                      <Link to="/cuentas/categorias" className="font-semibold text-link">
                        Configura tus ingresos fijos
                      </Link>
                    </p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {data.pendingIncomes.map((p) => (
                        <li key={`${p.recurring_income_id}-${p.scheduled_date}`} className="flex items-center gap-3 py-2.5 text-sm">
                          <span className="min-w-0 flex-1">
                            <b className="block truncate text-[15px] font-semibold">{p.name}</b>
                            <span className={`text-[13px] ${p.late ? 'font-semibold text-danger' : 'text-muted'}`}>
                              {p.late ? 'Debía llegar el ' : 'Llega el '}
                              {formatDate(p.scheduled_date)} · {formatCOP(p.amount)}
                            </span>
                          </span>
                          <Button size="sm" className="shrink-0" onClick={() => setConfirming(p)}>
                            Ya me llegó
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="mb-1 text-[13px] font-semibold text-muted">Te falta pagar</h3>
                  {data.duePayments.length === 0 ? (
                    <p className="py-2 text-sm text-faint">Nada pendiente este mes.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {data.duePayments.map((d) => (
                        <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                          <span className="min-w-0">
                            <b className="block truncate text-[15px] font-semibold">{d.name}</b>
                            {d.due_date && (
                              <span className={`text-[13px] ${d.state === 'late' ? 'font-semibold text-danger' : 'text-muted'}`}>
                                {d.state === 'late' ? 'Atrasado, era el ' : 'Se paga el '}
                                {formatDate(d.due_date)}
                              </span>
                            )}
                          </span>
                          <span className="font-semibold tabular-nums">{formatCOP((d.expected ?? 0) - d.paid_month)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <dl className="self-start rounded-[18px] bg-well p-4 text-sm tabular-nums">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Tienes</dt>
                    <dd>{formatCOP(totalBalance)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">+ Por recibir</dt>
                    <dd className="text-income">{formatCOP(sumPending(data.pendingIncomes))}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">− Por pagar</dt>
                    <dd className="text-expense">{formatCOP(data.debtSummary.toPayMonth)}</dd>
                  </div>
                  <div className="mt-2 border-t border-line-strong pt-2">
                    <dt className="text-muted">Te queda libre</dt>
                    <dd className={`text-[24px] font-bold tracking-[-0.02em] ${available < 0 ? 'text-danger' : ''}`}>{formatCOP(available)}</dd>
                  </div>
                </dl>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-12 gap-5 max-lg:grid-cols-1">
            <section aria-label="Tus cuentas" className="col-span-5 min-w-0 max-lg:col-span-1">
              <SectionLabel action={<LinkButton to="/cuentas">Ver todas</LinkButton>}>Tus cuentas</SectionLabel>
              <ul className="no-scrollbar grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2.5 max-lg:-mx-5 max-lg:-mb-12 max-lg:-mt-4 max-lg:flex max-lg:snap-x max-lg:scroll-px-5 max-lg:overflow-x-auto max-lg:px-5 max-lg:pb-12 max-lg:pt-4">
                {data.accounts.map((a, i) => (
                  <li
                    key={a.id}
                    className={`liquid-rim relative grid min-w-0 snap-start gap-1.5 rounded-[20px] p-3.5 text-white shadow-[inset_0_-8px_20px_rgba(20,20,89,0.18),inset_0_1.5px_1px_rgba(255,255,255,0.6),0_14px_30px_rgba(46,107,255,0.32)] [background:var(--cb-account-card)] dark:text-fg dark:shadow-[inset_0_0_0_1px_var(--cb-rim)] max-lg:max-w-[230px] max-lg:shrink-0 ${
                      i === 0 ? 'max-lg:min-w-[148px]' : 'max-lg:min-w-[118px]'
                    }`}
                  >
                    <span className="truncate text-[13px] text-white/85 dark:text-faint">{a.name}</span>
                    <span className={`truncate text-[17px] font-semibold tabular-nums ${a.balance < 0 ? 'text-red-200 dark:text-danger' : ''}`}>
                      {formatCOP(a.balance)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <Card i={3} className="col-span-7 max-lg:col-span-1">
              <SectionLabel action={<LinkButton to="/cuentas/reportes">Detalle</LinkButton>}>¿En qué se te fue?</SectionLabel>
              {data.categories.length > 0 ? (
                <ul>
                  {data.categories.map((c) => {
                    const v = categoryVisual({ icon: c.icon, color: c.color, kind: 'expense' }, dark)
                    return (
                      <li key={c.category_id} className="flex items-center gap-3 py-[11px]">
                        <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-3 text-[15px] font-semibold">
                            <span className="truncate">{c.name}</span>
                            <span className="shrink-0 tabular-nums">{formatCOP(c.amount)}</span>
                          </div>
                          <div className="mt-[7px]">
                            <ProgressBar percent={(c.amount / maxCategory) * 100} color={v.color} label={`Gasto en ${c.name}`} />
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <Empty>Aún no hay gastos en {monthName}.</Empty>
              )}
            </Card>
          </div>

          {(data.budgetAlerts.length > 0 || data.goals.length > 0) && (
            <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
              {data.budgetAlerts.length > 0 && (
                <Card i={4}>
                  <SectionLabel action={<LinkButton to="/plan/presupuesto">Ver presupuesto</LinkButton>}>Ojo con estos gastos</SectionLabel>
                  <ul className="space-y-4">
                    {data.budgetAlerts.map((b) => (
                      <li key={b.category_id} className="text-sm">
                        <div className="mb-1.5 flex justify-between gap-2">
                          <span className="font-semibold">{b.name}</span>
                          <span className={`text-[13px] font-semibold tabular-nums ${LEVEL_TEXT[b.level]}`}>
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
                <Card i={5}>
                  <SectionLabel action={<LinkButton to="/plan/metas">Ver metas</LinkButton>}>Tus metas de ahorro</SectionLabel>
                  <ul className="space-y-4">
                    {data.goals.map((g) => {
                      const p = goalProgress(g, todayISO())
                      return (
                        <li key={g.id} className="text-sm">
                          <div className="mb-1.5 flex justify-between gap-2">
                            <span className="truncate font-semibold">{g.name}</span>
                            <span className="text-[13px] tabular-nums text-muted">
                              {formatCOP(p.saved)} de {formatCOP(g.target_amount)}
                            </span>
                          </div>
                          <ProgressBar percent={p.percent} color={g.color ?? undefined} className="bg-link" label={`Progreso de ${g.name}`} />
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

      {confirming && (
        <ConfirmIncomeModal
          income={confirming}
          onClose={() => setConfirming(null)}
          onSaved={() => {
            setConfirming(null)
            refreshData()
          }}
        />
      )}
    </>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted">{children}</p>
}
