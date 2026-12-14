import { useState, type FormEvent } from 'react'
import { listAccounts } from '../../db/accounts'
import { listCategories } from '../../db/categories'
import { createDebt, deleteDebt, listDebtPayments, payDebt, setDebtArchived, updateDebt } from '../../db/debts'
import { AmountInput, Button, Chip, ChipGroup, ErrorText, Field, Input, Modal, Segmented, Select } from '../../components/ui'
import { confirmAction } from '../../lib/confirm'
import { errorMessage } from '../../lib/errors'
import { formatCOP, formatDate, todayISO } from '../../lib/format'
import { getLastAccountId, setLastAccountId } from '../../lib/prefs'
import { useAsync } from '../../lib/useAsync'
import type { DebtDirection, DebtInput, DebtKind, DebtWithStatus } from '../../types'

// Categorías creadas por la migración de deudas: se usan por defecto
const DEFAULT_CATEGORY: Record<DebtDirection, string> = { owe: 'Pago de deudas', owed: 'Me pagaron una deuda' }

type Mode = 'owe-balance' | 'owe-monthly' | 'owed'

const MODES: { id: Mode; label: string }[] = [
  { id: 'owe-balance', label: 'Una deuda' },
  { id: 'owe-monthly', label: 'Un pago fijo' },
  { id: 'owed', label: 'Alguien me debe' },
]

const MODE_HELP: Record<Mode, string> = {
  'owe-balance': 'Plata que debes y vas pagando hasta llegar a cero: tarjeta de crédito, préstamo, plata que te prestaron.',
  'owe-monthly': 'Algo que pagas todos los meses: arriendo, servicios, celular, una suscripción.',
  owed: 'Plata que le prestaste a alguien y te va devolviendo.',
}

const toMode = (d: { direction: DebtDirection; kind: DebtKind }): Mode =>
  d.direction === 'owed' ? 'owed' : d.kind === 'monthly' ? 'owe-monthly' : 'owe-balance'

export function DebtFormModal({
  debt,
  onClose,
  onSaved,
}: {
  debt: DebtWithStatus | null
  onClose: () => void
  onSaved: () => void
}) {
  const [mode, setMode] = useState<Mode>(debt ? toMode(debt) : 'owe-balance')
  const [form, setForm] = useState({
    name: debt?.name ?? '',
    amount: debt?.amount ?? 0,
    installment: debt?.installment ?? 0,
    due_day: debt?.due_day ? String(debt.due_day) : '',
    category_id: debt?.category_id ?? 0,
    note: debt?.note ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { data: categories } = useAsync(() => listCategories(), [])

  const direction: DebtDirection = mode === 'owed' ? 'owed' : 'owe'
  const kind: DebtKind = mode === 'owe-monthly' ? 'monthly' : 'balance'
  const kindCategories = categories?.filter((c) => c.kind === (direction === 'owe' ? 'expense' : 'income')) ?? []
  // Si la categoría elegida no sirve para este tipo, se usa la de por defecto
  const categoryId = kindCategories.some((c) => c.id === form.category_id)
    ? form.category_id
    : (kindCategories.find((c) => c.name === DEFAULT_CATEGORY[direction])?.id ?? kindCategories[0]?.id ?? 0)

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const locked = Boolean(debt && debt.payment_count > 0) // con pagos no se cambia entre "debo" y "me deben"

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    const input: DebtInput = {
      name: form.name,
      direction,
      kind,
      amount: form.amount,
      installment: kind === 'balance' && form.installment ? form.installment : null,
      due_day: form.due_day ? Number(form.due_day) : null,
      category_id: categoryId,
      note: form.note,
    }
    try {
      if (debt) await updateDebt(debt.id, input)
      else await createDebt(input)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  async function remove() {
    if (!debt) return
    if (!(await confirmAction(`¿Eliminar "${debt.name}"? No se puede deshacer.`, 'Eliminar'))) return
    try {
      await deleteDebt(debt.id)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function archive() {
    if (!debt) return
    await setDebtArchived(debt.id, !debt.archived)
    onSaved()
  }

  const amountLabel =
    mode === 'owe-monthly' ? '¿Cuánto pagas cada mes?' : mode === 'owed' ? '¿Cuánto te debe?' : debt ? '¿Cuánto debías al registrarla?' : '¿Cuánto debes hoy?'

  return (
    <Modal open title={debt ? 'Editar' : 'Agregar'} onClose={onClose} width="max-w-xl">
      <form onSubmit={submit} className="space-y-5">
        <div>
          <Segmented
            label="Qué quieres agregar"
            items={locked ? MODES.filter((m) => (direction === 'owed' ? m.id === 'owed' : m.id !== 'owed')) : MODES}
            value={mode}
            onChange={setMode}
          />
          <p className="mt-2 text-xs text-muted">{MODE_HELP[mode]}</p>
        </div>

        <Field label={mode === 'owed' ? '¿Quién te debe?' : '¿Qué es?'}>
          <Input
            autoFocus
            value={form.name}
            placeholder={mode === 'owe-balance' ? 'Ej: Tarjeta RappiPay' : mode === 'owe-monthly' ? 'Ej: Arriendo' : 'Ej: Camilo'}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>

        <div className="grid grid-cols-2 items-end gap-4">
          <Field label={amountLabel}>
            <AmountInput value={form.amount} onChange={(amount) => set({ amount })} />
          </Field>
          {kind === 'balance' ? (
            <Field label={mode === 'owed' ? 'Te paga cada mes (opcional)' : 'Cuota de cada mes (opcional)'}>
              <AmountInput value={form.installment} onChange={(installment) => set({ installment })} />
            </Field>
          ) : (
            <Field label="Día del mes en que pagas">
              <Input type="number" min={1} max={31} placeholder="Ej: 5" value={form.due_day} onChange={(e) => set({ due_day: e.target.value })} />
            </Field>
          )}
        </div>

        {kind === 'balance' && (
          <div className="grid grid-cols-2 items-end gap-4">
            <Field label="Día de pago (opcional)">
              <Input type="number" min={1} max={31} placeholder="Ej: 5" value={form.due_day} onChange={(e) => set({ due_day: e.target.value })} />
            </Field>
            <Field label={direction === 'owe' ? 'Los pagos cuentan como' : 'Lo que te devuelven cuenta como'}>
              <Select value={categoryId} onChange={(e) => set({ category_id: Number(e.target.value) })}>
                {kindCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}
        {kind === 'monthly' && (
          <Field label="El pago cuenta como gasto en">
            <Select value={categoryId} onChange={(e) => set({ category_id: Number(e.target.value) })}>
              {kindCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <Field label="Nota (opcional)">
          <Input value={form.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>

        <ErrorText>{error}</ErrorText>

        <div className="flex items-center gap-2 pt-1">
          {debt && debt.payment_count === 0 && (
            <Button variant="danger" size="sm" onClick={remove}>
              Eliminar
            </Button>
          )}
          {debt && (
            <Button variant="ghost" size="sm" onClick={archive}>
              {debt.archived ? 'Volver a usar' : 'Archivar'}
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              Guardar
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

// Lo que se sugiere pagar: lo que falta del mes; si no hay cuota, lo que falta de la deuda
function suggestedPayment(d: DebtWithStatus): number {
  if (d.expected !== null && d.paid_month < d.expected) return d.expected - d.paid_month
  return d.remaining ?? d.amount
}

export function PayModal({ debt, onClose, onSaved }: { debt: DebtWithStatus; onClose: () => void; onSaved: () => void }) {
  const incoming = debt.direction === 'owed'
  const [amount, setAmount] = useState(suggestedPayment(debt))
  const [accountId, setAccountId] = useState(getLastAccountId() ?? 0)
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { data: accounts } = useAsync(() => listAccounts(), [])
  const selected = accounts?.some((a) => a.id === accountId) ? accountId : (accounts?.[0]?.id ?? 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      await payDebt(debt.id, { date, amount, account_id: selected, description: note })
      setLastAccountId(selected)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Modal open title={incoming ? `${debt.name} te pagó` : `Pagar ${debt.name}`} onClose={onClose} width="max-w-lg">
      <form
        onSubmit={submit}
        className="space-y-5"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.target as HTMLElement).getAttribute('role') === 'radio') {
            e.preventDefault()
            e.currentTarget.requestSubmit()
          }
        }}
      >
        {debt.remaining !== null && (
          <p className="text-sm text-muted">
            {incoming ? 'Te falta que te paguen' : 'Te falta pagar'} <b className="text-fg">{formatCOP(debt.remaining)}</b>.
          </p>
        )}
        <Field label={incoming ? '¿Cuánto te pagó?' : '¿Cuánto pagas?'}>
          <AmountInput autoFocus value={amount} onChange={setAmount} className="h-14 text-2xl font-semibold" />
        </Field>
        <ChipGroup label={incoming ? '¿A qué cuenta entró?' : '¿De qué cuenta sale?'}>
          {accounts?.map((a) => (
            <Chip key={a.id} selected={selected === a.id} onClick={() => setAccountId(a.id)}>
              {a.name}
            </Chip>
          ))}
        </ChipGroup>
        <div className="grid grid-cols-[11rem_1fr] gap-4 max-lg:grid-cols-[10rem_1fr] max-lg:gap-3">
          <Field label="Fecha">
            <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Nota (opcional)">
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <p className="text-xs text-faint">
          Queda registrado en Movimientos como {incoming ? 'ingreso' : 'gasto'} en “{debt.category_name}”.
        </p>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {incoming ? 'Guardar abono' : 'Guardar pago'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function HistoryModal({ debt, onClose }: { debt: DebtWithStatus; onClose: () => void }) {
  const { data: payments } = useAsync(() => listDebtPayments(debt.id), [debt.id])
  return (
    <Modal open title={`Pagos de "${debt.name}"`} onClose={onClose}>
      {payments && payments.length === 0 && <p className="py-6 text-center text-sm text-muted">Aún no hay pagos.</p>}
      {payments && payments.length > 0 && (
        <ul className="scroll-thin max-h-96 divide-y divide-line overflow-y-auto">
          {payments.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-24 tabular-nums text-faint">{formatDate(p.date)}</span>
              <span className="flex-1 truncate text-muted">
                {p.account_name}
                {p.description ? ` · ${p.description}` : ''}
              </span>
              <span className="font-semibold tabular-nums">{formatCOP(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-faint">Para corregir o borrar un pago, búscalo en Movimientos.</p>
    </Modal>
  )
}
