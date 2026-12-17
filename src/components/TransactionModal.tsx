import { useEffect, useState, type FormEvent } from 'react'
import { Ellipsis } from 'lucide-react'
import { listAccounts } from '../db/accounts'
import { listCategories } from '../db/categories'
import { createTransaction, deleteTransaction, updateTransaction } from '../db/transactions'
import { confirmAction } from '../lib/confirm'
import { formatCOP, formatDate, todayISO } from '../lib/format'
import { getLastAccountId, setLastAccountId } from '../lib/prefs'
import { useAppState } from '../state/AppState'
import type { AccountWithBalance, CategoryWithUsage, TransactionInput, TransactionKind, TransactionRow } from '../types'
import { AmountInput, Button, Chip, ChipGroup, ErrorText, Input, Modal, Segmented } from './ui'
import { IconTile } from './IconTile'
import { categoryVisual } from '../lib/categoryVisual'
import { useIsDark } from '../lib/chartTheme'
import { dateChoice, saveLabel, visibleCategoryTiles, yesterdayISO } from '../lib/registerHelpers'
import { errorMessage } from '../lib/errors'

const KINDS: { id: TransactionKind; label: string }[] = [
  { id: 'expense', label: 'Gasto' },
  { id: 'income', label: 'Ingreso' },
  { id: 'transfer', label: 'Entre cuentas' },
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
  const [moreCategories, setMoreCategories] = useState(false)
  const today = todayISO()
  const [pickDate, setPickDate] = useState(() => dateChoice(form.date, today) === 'other')
  const dark = useIsDark()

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

  // Al editar se puede eliminar desde aquí (en el celular no hay botones al pasar el mouse)
  async function remove() {
    if (!editing) return
    const ok = await confirmAction(
      `¿Eliminar este movimiento de ${formatCOP(editing.amount)} del ${formatDate(editing.date)}? No se puede deshacer.`,
      'Eliminar movimiento',
    )
    if (!ok) return
    try {
      await deleteTransaction(editing.id)
      refreshData()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    }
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
  const fromLabel = isTransfer ? '¿De dónde sale?' : form.kind === 'income' ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'
  const { tiles, showMore } = visibleCategoryTiles(kindCategories, form.category_id, moreCategories)
  const chosenDate = pickDate ? 'other' : dateChoice(form.date, today)

  return (
    <Modal open title={editing ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={onClose} width="max-w-xl">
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

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold uppercase text-muted">¿Cuánto?</span>
          <AmountInput
            autoFocus
            value={form.amount}
            onChange={(amount) => set({ amount })}
            className="h-16 text-[36px] font-bold tracking-[-0.02em] max-lg:text-[34px]"
          />
        </label>

        {!isTransfer && (
          <div>
            <p className="mb-2 text-[13px] font-semibold uppercase text-muted">{form.kind === 'expense' ? '¿En qué?' : '¿De dónde vino?'}</p>
            <div role="radiogroup" aria-label={form.kind === 'expense' ? '¿En qué?' : '¿De dónde vino?'} className="grid grid-cols-4 gap-2">
              {tiles.map((c) => {
                const v = categoryVisual(c, dark)
                const on = form.category_id === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set({ category_id: c.id })}
                    className="flex min-w-0 flex-col items-center gap-1.5 rounded-[18px] px-1 py-2.5 transition-colors hover:bg-well"
                    style={on ? { boxShadow: `inset 0 0 0 1.5px ${v.color}`, backgroundColor: `${v.color}14` } : undefined}
                  >
                    <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} size={44} />
                    <span className="w-full truncate text-center text-[11px] font-semibold">{c.name}</span>
                  </button>
                )
              })}
              {showMore && (
                <button
                  type="button"
                  onClick={() => setMoreCategories(true)}
                  className="flex min-w-0 flex-col items-center gap-1.5 rounded-[18px] px-1 py-2.5 text-muted transition-colors hover:bg-well"
                >
                  <IconTile Icon={Ellipsis} color="#8e8e93" size={44} />
                  <span className="text-[11px] font-semibold">Más</span>
                </button>
              )}
            </div>
          </div>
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
          <ChipGroup label="¿A dónde va?">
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

        <ChipGroup label="Fecha">
          <Chip
            selected={chosenDate === 'today'}
            onClick={() => {
              setPickDate(false)
              set({ date: today })
            }}
          >
            Hoy
          </Chip>
          <Chip
            selected={chosenDate === 'yesterday'}
            onClick={() => {
              setPickDate(false)
              set({ date: yesterdayISO(today) })
            }}
          >
            Ayer
          </Chip>
          <Chip selected={chosenDate === 'other'} onClick={() => setPickDate(true)}>
            {chosenDate === 'other' && !pickDate ? formatDate(form.date) : 'Otra fecha'}
          </Chip>
        </ChipGroup>
        {pickDate && (
          <Input
            type="date"
            required
            aria-label="Fecha del movimiento"
            value={form.date}
            onChange={(e) => set({ date: e.target.value })}
            className="w-44"
          />
        )}

        <Input
          aria-label="Nota (opcional)"
          value={form.description ?? ''}
          placeholder={isTransfer ? 'Nota (opcional): plata para la semana' : 'Nota (opcional): almuerzo con el equipo'}
          onChange={(e) => set({ description: e.target.value })}
        />

        <ErrorText>{error}</ErrorText>

        <div className="flex items-center gap-2 pt-1">
          {editing && (
            <Button variant="danger" size="sm" onClick={remove}>
              Eliminar
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} className="max-lg:hidden">
            Cancelar
          </Button>
          <Button type="submit" disabled={saving} className="ml-auto min-w-0 flex-1 lg:max-w-sm lg:h-12">
            <span className="truncate">{saveLabel(form.kind, form.amount)}</span>
          </Button>
        </div>
        {!editing && <p className="-mt-2 text-center text-xs text-faint max-lg:hidden">Enter guarda · Esc cierra</p>}
      </form>
    </Modal>
  )
}
