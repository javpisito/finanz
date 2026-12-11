import { useState, type FormEvent } from 'react'
import { addContribution, createGoal, deleteContribution, deleteGoal, listContributions, updateGoal } from '../../db/goals'
import { TrashIcon } from '../../components/Icons'
import { AmountInput, Button, ErrorText, Field, Input, Modal, Select } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { confirmAction } from '../../lib/confirm'
import { formatCOP, formatDate, todayISO } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import type { GoalInput, GoalStatus, GoalWithSaved } from '../../types'

const STATUS_LABELS: Record<GoalStatus, string> = { active: 'Activa', done: 'Cumplida', archived: 'Archivada' }

function FormActions({ onClose, saving, extra }: { onClose: () => void; saving: boolean; extra?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 pt-2">
      {extra}
      <div className="ml-auto flex gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          Guardar
        </Button>
      </div>
    </div>
  )
}

export function GoalFormModal({
  goal,
  defaultColor,
  onClose,
  onSaved,
}: {
  goal: GoalWithSaved | null
  defaultColor: string
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<GoalInput>(
    goal
      ? { name: goal.name, target_amount: goal.target_amount, target_date: goal.target_date, color: goal.color, status: goal.status }
      : { name: '', target_amount: 0, target_date: null, color: defaultColor, status: 'active' },
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (goal) await updateGoal(goal.id, form)
      else await createGoal(form)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  async function remove() {
    if (!goal) return
    if (!(await confirmAction(`¿Eliminar la meta "${goal.name}"? Esta acción no se puede deshacer.`, 'Eliminar meta'))) return
    try {
      await deleteGoal(goal.id)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Modal open title={goal ? 'Editar meta' : 'Nueva meta'} onClose={onClose} width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre">
          <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Monto objetivo">
            <AmountInput value={form.target_amount} onChange={(target_amount) => setForm({ ...form, target_amount })} />
          </Field>
          <Field label="Fecha objetivo (opcional)">
            <Input
              type="date"
              value={form.target_date ?? ''}
              onChange={(e) => setForm({ ...form, target_date: e.target.value || null })}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Color">
            <input
              type="color"
              className="h-[38px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
              value={form.color ?? defaultColor}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
            />
          </Field>
          {goal && (
            <Field label="Estado">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as GoalStatus })}>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
        <ErrorText>{error}</ErrorText>
        <FormActions
          onClose={onClose}
          saving={saving}
          extra={
            goal &&
            goal.contribution_count === 0 && (
              <Button variant="danger" onClick={remove}>
                <TrashIcon /> Eliminar
              </Button>
            )
          }
        />
      </form>
    </Modal>
  )
}

export function ContributionModal({
  goal,
  mode,
  onClose,
  onSaved,
}: {
  goal: GoalWithSaved
  mode: 'add' | 'withdraw'
  onClose: () => void
  onSaved: () => void
}) {
  const [amount, setAmount] = useState(0)
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (amount <= 0) {
      setError('Escribe un monto mayor que cero.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await addContribution(goal.id, { date, amount: mode === 'add' ? amount : -amount, note })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Modal open title={`${mode === 'add' ? 'Aportar a' : 'Retirar de'} "${goal.name}"`} onClose={onClose} width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-500">
          Ahorrado hasta hoy: <b className="tabular-nums text-slate-800 dark:text-slate-200">{formatCOP(goal.saved)}</b>
        </p>
        <div className="grid grid-cols-2 gap-4">
          <Field label={mode === 'add' ? 'Monto del aporte' : 'Monto a retirar'}>
            <AmountInput autoFocus value={amount} onChange={setAmount} />
          </Field>
          <Field label="Fecha">
            <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Nota (opcional)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'add' ? 'Ej: parte de la prima' : 'Ej: reparación de la moto'} />
        </Field>
        <ErrorText>{error}</ErrorText>
        <FormActions onClose={onClose} saving={saving} />
      </form>
    </Modal>
  )
}

export function HistoryModal({
  goal,
  onClose,
  onChanged,
}: {
  goal: GoalWithSaved
  onClose: () => void
  onChanged: () => void
}) {
  const [version, setVersion] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const { data: items } = useAsync(() => listContributions(goal.id), [goal.id, version])

  async function remove(id: number, amount: number) {
    const what = amount > 0 ? 'aporte' : 'retiro'
    if (!(await confirmAction(`¿Eliminar este ${what} de ${formatCOP(Math.abs(amount))}?`, `Eliminar ${what}`))) return
    setError(null)
    try {
      await deleteContribution(id)
      setVersion((v) => v + 1)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Modal open title={`Historial de "${goal.name}"`} onClose={onClose}>
      <ErrorText>{error}</ErrorText>
      {items && items.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Esta meta aún no tiene aportes.</p>}
      {items && items.length > 0 && (
        <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-24 tabular-nums text-slate-500">{formatDate(c.date)}</span>
              <span className="flex-1 truncate text-slate-600 dark:text-slate-300">{c.note ?? (c.amount > 0 ? 'Aporte' : 'Retiro')}</span>
              <span className={`font-medium tabular-nums ${c.amount > 0 ? 'text-income' : 'text-expense'}`}>
                {c.amount > 0 ? '+' : '−'}
                {formatCOP(Math.abs(c.amount))}
              </span>
              <Button variant="danger" size="sm" title="Eliminar" aria-label="Eliminar registro" onClick={() => remove(c.id, c.amount)}>
                <TrashIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
