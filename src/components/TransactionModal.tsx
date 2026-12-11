import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { listAccounts } from '../db/accounts'
import { listCategories } from '../db/categories'
import { createTransaction, updateTransaction } from '../db/transactions'
import { todayISO } from '../lib/format'
import { getLastAccountId, setLastAccountId } from '../lib/prefs'
import { useAppState } from '../state/AppState'
import type { AccountWithBalance, CategoryWithUsage, TransactionInput, TransactionKind, TransactionRow } from '../types'
import { AmountInput, Button, ErrorText, Field, Input, Modal, Segmented } from './ui'
import { errorMessage } from '../lib/errors'

const KINDS: { id: TransactionKind; label: string }[] = [
  { id: 'expense', label: 'Gasto' },
  { id: 'income', label: 'Ingreso' },
  { id: 'transfer', label: 'Entre mis cuentas' },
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

// Botón de opción (categoría o cuenta): se elige con un clic, sin abrir listas
function Chip({
  selected,
  onClick,
  children,
  disabled,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-30 ${
        selected ? 'bg-ink text-on-ink' : 'bg-glass text-fg shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-glass-strong'
      }`}
    >
      {children}
    </button>
  )
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[12.5px] font-semibold text-muted">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {children}
      </div>
    </div>
  )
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
  const fromLabel = isTransfer ? 'Sale de' : form.kind === 'income' ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'

  return (
    <Modal open title={editing ? 'Editar movimiento' : 'Registrar'} onClose={onClose} width="max-w-xl">
      <form
        onSubmit={submit}
        className="space-y-5"
        onKeyDown={(e) => {
          // Enter guarda aunque el foco esté en un botón de opción (categoría, cuenta o tipo)
          const target = e.target as HTMLElement
          if (e.key === 'Enter' && target.getAttribute('role') === 'radio') {
            e.preventDefault()
            e.currentTarget.requestSubmit()
          }
        }}
      >
        <Segmented label="Tipo de movimiento" items={KINDS} value={form.kind} onChange={changeKind} />

        <Field label="¿Cuánto?">
          <AmountInput autoFocus value={form.amount} onChange={(amount) => set({ amount })} className="h-14 text-2xl font-semibold" />
        </Field>

        {!isTransfer && (
          <ChipGroup label={form.kind === 'expense' ? '¿En qué?' : '¿De dónde vino?'}>
            {kindCategories.map((c) => (
              <Chip key={c.id} selected={form.category_id === c.id} onClick={() => set({ category_id: c.id })}>
                <span aria-hidden="true">{c.icon}</span>
                {c.name}
              </Chip>
            ))}
          </ChipGroup>
        )}

        <ChipGroup label={fromLabel}>
          {accounts.map((a) => (
            <Chip
              key={a.id}
              selected={form.account_id === a.id}
              onClick={() =>
                set({ account_id: a.id, to_account_id: form.to_account_id === a.id ? null : form.to_account_id })
              }
            >
              {a.name}
            </Chip>
          ))}
        </ChipGroup>

        {isTransfer && (
          <ChipGroup label="Entra a">
            {accounts.map((a) => (
              <Chip
                key={a.id}
                selected={form.to_account_id === a.id}
                disabled={a.id === form.account_id}
                onClick={() => set({ to_account_id: a.id })}
              >
                {a.name}
              </Chip>
            ))}
          </ChipGroup>
        )}

        <div className="grid grid-cols-[11rem_1fr] gap-4">
          <Field label="Fecha">
            <Input type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="Nota (opcional)">
            <Input
              value={form.description ?? ''}
              placeholder={isTransfer ? 'Ej: plata para la semana' : 'Ej: almuerzo con el equipo'}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
        </div>

        <ErrorText>{error}</ErrorText>

        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-faint">Enter guarda · Esc cierra</p>
          <div className="flex gap-2">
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
