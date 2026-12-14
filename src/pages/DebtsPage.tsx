import { useState, type ReactNode } from 'react'
import { dueDateIn, listDebts, summarizeDebts } from '../db/debts'
import { PlusIcon } from '../components/Icons'
import { MonthPicker } from '../components/MonthPicker'
import { ProgressBar } from '../components/ProgressBar'
import { Button, Card, CardTitle, EmptyState, ErrorText, PageHeader, Tile } from '../components/ui'
import { currentMonth, formatCOP, formatMonth, todayISO } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { DebtWithStatus } from '../types'
import { DebtFormModal, HistoryModal, PayModal } from './debts/DebtModals'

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
  const [month, setMonth] = useState(currentMonth())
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
      <PageHeader
        title="Deudas"
        subtitle="Lo que debes, tus pagos fijos de cada mes y lo que te deben."
        actions={
          <>
            <MonthPicker month={month} onChange={setMonth} />
            <Button onClick={add}>
              <PlusIcon /> Agregar
            </Button>
          </>
        }
      />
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
          <section aria-label="Resumen" className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-lg:gap-3 max-lg:[&>*:first-child]:col-span-2">
            <Tile
              i={0}
              tone="ink"
              label={`Te falta pagar en ${monthName}`}
              value={summary.toPayMonth}
              format={formatCOP}
              note={summary.toPayMonth === 0 ? 'Estás al día con los pagos del mes' : 'Suma de cuotas y pagos fijos pendientes'}
            />
            <Tile i={1} label="Debes en total" value={summary.owedByMe} format={formatCOP} valueClassName={summary.owedByMe ? 'text-expense' : ''} />
            <Tile i={2} label="Te deben en total" value={summary.owedToMe} format={formatCOP} valueClassName={summary.owedToMe ? 'text-income' : ''} />
          </section>

          {monthPayments.length > 0 && (
            <Card i={1} className="p-0">
              <div className="px-5 pt-5">
                <CardTitle>Pagos fijos y cuotas de {monthName}</CardTitle>
              </div>
              <ul className="divide-y divide-line border-t border-line">
                {monthPayments.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-5 py-3 max-lg:flex-wrap max-lg:gap-y-2 max-lg:px-4">
                    <DebtIcon debt={d} />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate font-semibold">{d.name}</b>
                      <small className="block text-xs text-faint">
                        {d.kind === 'monthly' ? 'Pago fijo' : 'Cuota'}
                        {d.expected === null
                          ? ` · el día ${d.due_day} de cada mes`
                          : d.due_date
                            ? ` · se paga el ${formatDay(d.due_date)}`
                            : ''}
                      </small>
                    </span>
                    {/* En el celular: nombre y monto arriba; estado y botones en una segunda fila */}
                    <span className="max-lg:order-2 max-lg:ml-[52px]">
                      {d.expected === null ? (
                        <span className="rounded-full bg-well px-2.5 py-1 text-xs font-semibold text-muted">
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
            </Card>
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
                  <li key={d.id} className="flex items-center gap-3 px-5 py-3">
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

      {dialog?.type === 'form' && <DebtFormModal debt={dialog.debt} onClose={close} onSaved={saved} />}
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

function Section({ title, i, children }: { title: string; i: number; children: ReactNode }) {
  return (
    <Card i={i} className="p-0">
      <div className="px-5 pt-5">
        <CardTitle>{title}</CardTitle>
      </div>
      <ul className="divide-y divide-line border-t border-line">{children}</ul>
    </Card>
  )
}

function DebtIcon({ debt }: { debt: DebtWithStatus }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-well text-base" aria-hidden="true">
      {debt.direction === 'owed' ? '🤝' : (debt.category_icon ?? '💳')}
    </span>
  )
}

function StatePill({ debt }: { debt: DebtWithStatus }) {
  const styles = {
    paid: 'bg-income-soft text-income',
    pending: 'bg-well text-muted',
    late: 'bg-expense-soft text-expense',
    none: '',
  }
  const text =
    debt.state === 'paid' ? 'Pagado' : debt.state === 'late' ? 'Atrasado' : debt.paid_month > 0 ? `Faltan ${formatCOP((debt.expected ?? 0) - debt.paid_month)}` : 'Pendiente'
  if (debt.state === 'none') return null
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles[debt.state]}`}>{text}</span>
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
    <li className="flex items-center gap-4 px-5 py-3.5 max-lg:flex-wrap max-lg:gap-3 max-lg:px-4">
      <DebtIcon debt={debt} />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-3 max-lg:flex-col max-lg:gap-0.5">
          <b className="truncate font-semibold">{debt.name}</b>
          <span className="text-sm tabular-nums text-muted">
            {done ? (
              <b className="text-income">{incoming ? 'Ya te pagó todo' : 'Saldada'}</b>
            ) : (
              <>
                {incoming ? 'Te falta recibir' : 'Te falta'} <b className="text-fg">{formatCOP(remaining)}</b> de {formatCOP(debt.amount)}
              </>
            )}
          </span>
        </div>
        <ProgressBar percent={percent} className={incoming ? 'bg-income' : 'bg-ink'} label={`Pagado de ${debt.name}`} />
        <p className="mt-1.5 text-xs text-faint">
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
