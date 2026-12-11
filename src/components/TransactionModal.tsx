import { useEffect, useState, type FormEvent } from 'react'
import { listAccounts } from '../db/accounts'
import { listCategories } from '../db/categories'
import { createTransaction, updateTransaction } from '../db/transactions'
import { todayISO } from '../lib/format'
import { getLastAccountId, setLastAccountId } from '../lib/prefs'
import { useAppState } from '../state/AppState'
import type { AccountWithBalance, CategoryWithUsage, TransactionInput, TransactionKind, TransactionRow } from '../types'
import { AmountInput, Button, ErrorText, Field, Input, Modal, Select } from './ui'
import { errorMessage } from '../lib/errors'

const KINDS: { value: TransactionKind; label: string; active: string }[] = [
  { value: 'expense', label: 'Gasto', active: 'bg-expense text-white' },
  { value: 'income', label: 'Ingreso', active: 'bg-income text-white' },
  { value: 'transfer', label: 'Transferencia', active: 'bg-transfer text-white' },
]

// Modal de movimiento: registro rápido (Ctrl+N) o edición desde la tabla
export function TransactionModal() {
  const { transactionModal, closeTransactionModal } = useAppState()
  if (!transactionModal.open) return null
  // La key reinicia el formulario cada vez que se abre con otro movimiento
  return (
    <TransactionForm
      key={transactionModal.editing?.id ?? 'new'}
      editing={transactionModal.editing}
      onClose={closeTransactionModal}
    />
  )
}

function initialForm(editing: TransactionRow | null): TransactionInput {
  if (editing) {
    const { date, kind, amount, account_id, to_account_id, category_id, description } = editing
    return { date, kind, amount, account_id, to_account_id, category_id, description }
  }
  return {
    date: todayISO(),
    kind: 'expense',
    amount: 0,
    account_id: getLastAccountId() ?? 0,
    to_account_id: null,
    category_id: null,
    description: '',
  }
}

function TransactionForm({ editing, onClose }: { editing: TransactionRow | null; onClose: () => void }) {
  const { refreshData } = useAppState()
  const [form, setForm] = useState<TransactionInput>(() => initialForm(editing))
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([])
  const [categories, setCategories] = useState<CategoryWithUsage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    // Se incluyen archivadas para poder editar movimientos viejos, pero solo se ofrecen las activas
    // (más la que ya tenga el movimiento).
    Promise.all([listAccounts({ includeArchived: true }), listCategories({ includeArchived: true })]).then(
      ([allAccounts, allCategories]) => {
        const keepAccount = (a: AccountWithBalance) =>
          !a.archived || a.id === editing?.account_id || a.id === editing?.to_account_id
        const active = allAccounts.filter(keepAccount)
        setAccounts(active)
        setCategories(allCategories.filter((c) => !c.archived || c.id === editing?.category_id))
        // Si la última cuenta usada ya no existe o está archivada, usar la primera disponible
        setForm((f) => (active.some((a) => a.id === f.account_id && !a.archived) || editing ? f : { ...f, account_id: active[0]?.id ?? 0 }))
      },
      (e) => setError(errorMessage(e)),
    )
  }, [editing])

  const set = (patch: Partial<TransactionInput>) => setForm((f) => ({ ...f, ...patch }))

  function changeKind(kind: TransactionKind) {
    const category = categories.find((c) => c.id === form.category_id)
    set({
      kind,
      category_id: kind !== 'transfer' && category?.kind === kind ? form.category_id : null,
      to_account_id: kind === 'transfer' ? form.to_account_id : null,
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      if (editing) await updateTransaction(editing.id, form)
      else {
        await createTransaction(form)
        setLastAccountId(form.account_id)
      }
      refreshData()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  const kindCategories = categories.filter((c) => c.kind === form.kind)
  const isTransfer = form.kind === 'transfer'

  return (
    <Modal open title={editing ? 'Editar movimiento' : 'Registro rápido'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              role="radio"
              aria-checked={form.kind === k.value}
              onClick={() => changeKind(k.value)}
              className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
                form.kind === k.value ? k.active : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        <Field label="Monto">
          <AmountInput autoFocus value={form.amount} onChange={(amount) => set({ amount })} className="text-lg" />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label={isTransfer ? 'Desde la cuenta' : 'Cuenta'}>
            <Select value={form.account_id || ''} onChange={(e) => set({ account_id: Number(e.target.value) })}>
              <option value="" disabled>
                Elige una cuenta…
              </option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>

          {isTransfer ? (
            <Field label="Hacia la cuenta">
              <Select value={form.to_account_id ?? ''} onChange={(e) => set({ to_account_id: Number(e.target.value) || null })}>
                <option value="" disabled>
                  Elige el destino…
                </option>
                {accounts
                  .filter((a) => a.id !== form.account_id)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
            </Field>
          ) : (
            <Field label="Categoría">
              <Select value={form.category_id ?? ''} onChange={(e) => set({ category_id: Number(e.target.value) || null })}>
                <option value="" disabled>
                  Elige una categoría…
                </option>
                {kindCategories.map((c) => (
                  // Sin emoji al inicio: así se puede buscar escribiendo las primeras letras
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        <div className="grid grid-cols-[10rem_1fr] gap-4">
          <Field label="Fecha">
            <Input type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="Descripción (opcional)">
            <Input
              value={form.description ?? ''}
              placeholder={isTransfer ? 'Ej: paso para gastos de la semana' : 'Ej: almuerzo con el equipo'}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
        </div>

        <ErrorText>{error}</ErrorText>

        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-slate-400">Enter guarda · Esc cierra</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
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
