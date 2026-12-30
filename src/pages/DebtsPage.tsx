import { useState, type ReactNode } from 'react'
import { HandCoins } from 'lucide-react'
import { dueDateIn, listDebts, summarizeDebts } from '../db/debts'
import { PlusIcon } from '../components/Icons'
import { IconTile } from '../components/IconTile'
import { ProgressBar } from '../components/ProgressBar'
import { Button, Card, Count, EmptyState, ErrorText, SectionLabel } from '../components/ui'
import { categoryVisual } from '../lib/categoryVisual'
import { useIsDark } from '../lib/chartTheme'
import { formatCOP, formatMonth, todayISO } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { DebtWithStatus } from '../types'
import { DebtFlow } from '../components/DebtFlow'
import { DebtFormModal, HistoryModal, PayModal } from './debts/DebtModals'
import { usePlanMonth } from './PlanPage'

type Dialog =
  | { type: 'form'; debt: DebtWithStatus | null }
  | { type: 'pay'; debt: DebtWithStatus }
  | { type: 'history'; debt: DebtWithStatus }

const dayFormatter = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' })
const formatDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return dayFormatter.format(new Date(y, m - 1, d))
}

export function DebtsPage() {
  const { dataVersion, refreshData } = useAppState()
  const { month } = usePlanMonth()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const { data: debts, error } = useAsync(() => listDebts(month, todayISO(), { includeArchived: true }), [month, dataVersion])

  const active = debts?.filter((d) => !d.archived) ?? []
  const archived = debts?.filter((d) => d.archived) ?? []
  // Pagos del mes: las cuotas que tocan este mes y TODOS los pagos fijos. Un pago fijo que todavía
  // no se cobra este mes (por ejemplo, se registró después de su día de pago) se muestra igual,
  // con la fecha en que empieza, para que no parezca que no se guardó.
  const monthPayments = active
    .filter((d) => d.direction === 'owe' && (d.expected !== null || d.kind === 'monthly'))
    .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.name.localeCompare(b.name))
  const owe = active.filter((d) => d.direction === 'owe' && d.kind === 'balance')
  const owed = active.filter((d) => d.direction === 'owed')
  const summary = summarizeDebts(active)
  const monthName = formatMonth(month).replace(/ de \d{4}$/, '').toLowerCase()

  const close = () => setDialog(null)
  const saved = () => {
    setDialog(null)
    refreshData()
  }
  const add = () => setDialog({ type: 'form', debt: null })

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={add}>
          <PlusIcon /> Agregar
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>

      {debts && active.length === 0 && (
        <EmptyState
          title="No tienes deudas ni pagos fijos registrados"
          message="Agrega tu tarjeta de crédito, un préstamo, el arriendo o la plata que alguien te debe. Así sabes cuánto te toca pagar cada mes."
          action={<Button onClick={add}>Agregar la primera</Button>}
        />
      )}

      {active.length > 0 && (
        <div className="space-y-4">
          <Card>
            <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-4 max-lg:grid-cols-2">
              <div className="min-w-0 max-lg:col-span-2">
                <p className="text-[13px] text-muted">Te falta pagar en {monthName}</p>
                <p className="truncate text-[32px] font-bold tabular-nums tracking-[-0.03em]">
                  <Count value={summary.toPayMonth} format={formatCOP} />
                </p>
                <p className="text-[13px] text-muted">
                  {summary.toPayMonth === 0 ? 'Estás al día con los pagos del mes' : 'Cuotas y pagos fijos pendientes'}
                </p>
              </div>
              <div className="min-w-0 self-end">
                <p className="text-[13px] text-muted">Debes en total</p>
                <p className={`truncate text-[20px] font-bold tabular-nums ${summary.owedByMe ? 'text-expense' : ''}`}>{formatCOP(summary.owedByMe)}</p>
              </div>
              <div className="min-w-0 self-end">
                <p className="text-[13px] text-muted">Te deben en total</p>
                <p className={`truncate text-[20px] font-bold tabular-nums ${summary.owedToMe ? 'text-income' : ''}`}>{formatCOP(summary.owedToMe)}</p>
              </div>
            </div>
          </Card>

          {monthPayments.length > 0 && (
            <section aria-label="Pagos del mes">
              <SectionLabel>Pagos fijos y cuotas de {monthName}</SectionLabel>
              <ul className="pane divide-y divide-line overflow-hidden">
                {monthPayments.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-4 py-3 max-lg:flex-wrap max-lg:gap-y-2">
                    <DebtIcon debt={d} />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[15px] font-semibold">{d.name}</b>
                      <small className="block text-[13px] text-muted">
                        {d.kind === 'monthly' ? 'Pago fijo' : 'Cuota'}
                        {d.expected === null
                          ? ` · el día ${d.due_day} de cada mes`
                          : d.due_date
                            ? ` · se paga el ${formatDay(d.due_date)}`
                            : ''}
                      </small>
                    </span>
                    {/* En el celular: nombre y monto arriba; estado y botones en una segunda fila */}
                    <span className="max-lg:order-2 max-lg:ml-[48px]">
                      {d.expected === null ? (
                        <span className="rounded-full bg-well px-2.5 py-1 text-[12px] font-semibold text-muted">
                          Empieza el {formatDay(firstDueDate(d, month))}
                        </span>
                      ) : (
                        <StatePill debt={d} />
                      )}
                    </span>
                    <span className={`w-32 text-right font-semibold tabular-nums max-lg:order-1 max-lg:w-auto ${d.expected === null ? 'text-faint' : ''}`}>
                      {formatCOP(d.expected ?? d.amount)}
                    </span>
                    <span className="hidden max-lg:order-1 max-lg:block max-lg:basis-full" aria-hidden="true" />
                    <span className="flex w-44 justify-end gap-1 max-lg:order-3 max-lg:ml-auto max-lg:w-auto">
                      {d.state !== 'paid' && (
                        <Button size="sm" onClick={() => setDialog({ type: 'pay', debt: d })}>
                          Pagar
                        </Button>
                      )}
                      {d.kind === 'monthly' && (
                        <Button variant="ghost" size="sm" onClick={() => setDialog({ type: 'form', debt: d })}>
                          Editar
                        </Button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {owe.length > 0 && (
            <Section title="Lo que debes" i={2}>
              {owe.map((d) => (
                <BalanceRow key={d.id} debt={d} onPay={() => setDialog({ type: 'pay', debt: d })} onEdit={() => setDialog({ type: 'form', debt: d })} onHistory={() => setDialog({ type: 'history', debt: d })} />
              ))}
            </Section>
          )}

          {owed.length > 0 && (
            <Section title="Lo que te deben" i={3}>
              {owed.map((d) => (
                <BalanceRow key={d.id} debt={d} onPay={() => setDialog({ type: 'pay', debt: d })} onEdit={() => setDialog({ type: 'form', debt: d })} onHistory={() => setDialog({ type: 'history', debt: d })} />
              ))}
            </Section>
          )}
        </div>
      )}

      {archived.length > 0 && (
        <section className="mt-6">
          <button type="button" className="mb-3 text-sm font-semibold text-muted hover:text-fg" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? '▾' : '▸'} Archivadas ({archived.length})
          </button>
          {showArchived && (
            <Card className="p-0 opacity-80">
              <ul className="divide-y divide-line">
                {archived.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                    <DebtIcon debt={d} />
                    <span className="flex-1 truncate font-semibold">{d.name}</span>
                    <Button variant="ghost" size="sm" onClick={() => setDialog({ type: 'form', debt: d })}>
                      Ver
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>
      )}

      {dialog?.type === 'form' &&
        (dialog.debt ? <DebtFormModal debt={dialog.debt} onClose={close} onSaved={saved} /> : <DebtFlow onClose={close} />)}
      {dialog?.type === 'pay' && <PayModal debt={dialog.debt} onClose={close} onSaved={saved} />}
      {dialog?.type === 'history' && <HistoryModal debt={dialog.debt} onClose={close} />}
    </>
  )
}

const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}

// Primera fecha en que se cobra un pago fijo que no se cobra en `month`: el mes en que se
// registró (o el siguiente, si ya había pasado el día de pago), y nunca antes del mes siguiente al que se ve
function firstDueDate(d: DebtWithStatus, month: string): string {
  const day = d.due_day ?? 1
  const created = d.created_at.slice(0, 10)
  let first = created.slice(0, 7)
  if (dueDateIn(first, day) < created) first = nextMonth(first)
  if (first <= month) first = nextMonth(month)
  return dueDateIn(first, day)
}

function Section({ title, children }: { title: string; i?: number; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <SectionLabel>{title}</SectionLabel>
      <ul className="pane divide-y divide-line overflow-hidden">{children}</ul>
    </section>
  )
}

function DebtIcon({ debt }: { debt: DebtWithStatus }) {
  const dark = useIsDark()
  if (debt.direction === 'owed') return <IconTile Icon={HandCoins} color={dark ? '#4ade80' : '#12a150'} />
  const v = categoryVisual({ icon: debt.category_icon, color: debt.category_color, kind: 'expense' }, dark)
  return <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} />
}

function StatePill({ debt }: { debt: DebtWithStatus }) {
  const styles = {
    paid: 'bg-income-soft text-income',
    pending: 'bg-well text-muted',
    late: 'bg-danger-soft text-danger',
    none: '',
  }
  const text =
    debt.state === 'paid' ? 'Pagado' : debt.state === 'late' ? 'Atrasado' : debt.paid_month > 0 ? `Faltan ${formatCOP((debt.expected ?? 0) - debt.paid_month)}` : 'Pendiente'
  if (debt.state === 'none') return null
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${styles[debt.state]}`}>{text}</span>
}

function BalanceRow({
  debt,
  onPay,
  onEdit,
  onHistory,
}: {
  debt: DebtWithStatus
  onPay: () => void
  onEdit: () => void
  onHistory: () => void
}) {
  const incoming = debt.direction === 'owed'
  const remaining = debt.remaining ?? 0
  const done = remaining === 0
  const percent = (debt.paid_total / debt.amount) * 100
  return (
    <li className="flex items-center gap-3 px-4 py-3.5 max-lg:flex-wrap">
      <DebtIcon debt={debt} />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-3 max-lg:flex-col max-lg:gap-0.5">
          <b className="truncate text-[15px] font-semibold">{debt.name}</b>
          <span className="text-[13px] tabular-nums text-muted">
            {done ? (
              <b className="text-income">{incoming ? 'Ya te pagó todo' : 'Saldada'}</b>
            ) : (
              <>
                {incoming ? 'Te falta recibir' : 'Te falta'} <b className="text-fg">{formatCOP(remaining)}</b> de {formatCOP(debt.amount)}
              </>
            )}
          </span>
        </div>
        <ProgressBar percent={percent} className={incoming ? 'bg-income' : 'bg-link'} label={`Pagado de ${debt.name}`} />
        <p className="mt-1.5 text-[13px] text-muted">
          {debt.installment ? `Cuota de ${formatCOP(debt.installment)} al mes` : 'Sin cuota fija'}
          {debt.due_day ? ` · se paga el día ${debt.due_day}` : ''}
          {debt.note ? ` · ${debt.note}` : ''}
        </p>
      </div>
      <span className="flex shrink-0 gap-1 max-lg:basis-full max-lg:justify-end">
        {!done && (
          <Button size="sm" onClick={onPay}>
            {incoming ? 'Me pagó' : 'Abonar'}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onHistory}>
          Pagos ({debt.payment_count})
        </Button>
        <Button variant="ghost" size="sm" onClick={onEdit}>
          {done ? 'Archivar…' : 'Editar'}
        </Button>
      </span>
    </li>
  )
}
