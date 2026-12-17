import { useState, type FormEvent } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { createAccount, deleteAccount, listAccounts, setAccountArchived, updateAccount } from '../../db/accounts'
import { IconTile } from '../../components/IconTile'
import { AmountInput, Button, Card, Count, EmptyState, ErrorText, Field, Input, Modal, Select } from '../../components/ui'
import { accountVisual } from '../../lib/categoryVisual'
import { useIsDark } from '../../lib/chartTheme'
import { errorMessage } from '../../lib/errors'
import { confirmAction } from '../../lib/confirm'
import { ACCOUNT_TYPE_LABELS, formatCOP } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import { useAppState } from '../../state/AppState'
import type { AccountInput, AccountType, AccountWithBalance } from '../../types'

const EMPTY: AccountInput = { name: '', type: 'bank', initial_balance: 0 }

export function AccountsSection() {
  const { dataVersion, refreshData } = useAppState()
  const { data: accounts, error } = useAsync(() => listAccounts({ includeArchived: true }), [dataVersion])
  const [editing, setEditing] = useState<AccountWithBalance | 'new' | null>(null)
  const dark = useIsDark()

  const active = accounts?.filter((a) => !a.archived) ?? []
  // Las archivadas van al final
  const ordered = [...active, ...(accounts?.filter((a) => a.archived) ?? [])]
  const total = active.reduce((s, a) => s + a.balance, 0)

  return (
    <div className="space-y-4">
      <ErrorText>{error}</ErrorText>

      {accounts && (
        <Card>
          <p className="text-[13px] text-muted">Total en tus cuentas</p>
          <p className={`truncate text-[36px] font-bold tabular-nums tracking-[-0.03em] max-lg:text-[32px] ${total < 0 ? 'text-danger' : ''}`}>
            <Count value={total} format={formatCOP} />
          </p>
          <p className="text-[13px] text-muted">
            {active.length} {active.length === 1 ? 'cuenta' : 'cuentas'}
          </p>
        </Card>
      )}

      {accounts && accounts.length === 0 && (
        <EmptyState
          title="No hay cuentas"
          message="Crea una cuenta para empezar a registrar movimientos."
          action={<Button onClick={() => setEditing('new')}>Crear la primera cuenta</Button>}
        />
      )}

      {accounts && accounts.length > 0 && (
        <ul className="pane divide-y divide-line overflow-hidden">
          {ordered.map((a) => {
            const v = accountVisual(a.type, dark)
            return (
              <li key={a.id} className={a.archived ? 'opacity-50' : ''}>
                <button
                  type="button"
                  onClick={() => setEditing(a)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-glass"
                  aria-label={`Editar ${a.name}`}
                >
                  <IconTile Icon={v.Icon} color={v.color} size={40} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[15px] font-semibold">
                      {a.name}
                      {a.archived && <span className="ml-2 rounded-full bg-well px-2 py-0.5 text-[11px] font-medium text-muted">Archivada</span>}
                    </b>
                    <small className="block text-[13px] text-muted">{ACCOUNT_TYPE_LABELS[a.type]}</small>
                  </span>
                  <span className={`whitespace-nowrap text-[15px] font-semibold tabular-nums ${a.balance < 0 ? 'text-danger' : ''}`}>
                    {formatCOP(a.balance)}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-faint" aria-hidden="true" />
                </button>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="flex w-full items-center gap-2 px-4 py-3.5 text-left text-[15px] font-semibold text-link transition-colors hover:bg-glass"
            >
              <Plus size={18} aria-hidden="true" /> Agregar cuenta
            </button>
          </li>
        </ul>
      )}

      {editing && (
        <AccountForm
          account={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refreshData()
          }}
        />
      )}
    </div>
  )
}

function AccountForm({
  account,
  onClose,
  onSaved,
}: {
  account: AccountWithBalance | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<AccountInput>(
    account ? { name: account.name, type: account.type, initial_balance: account.initial_balance } : EMPTY,
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Archivar, volver a usar o eliminar: desde la misma ventana de la cuenta
  async function act(action: () => Promise<void>) {
    setError(null)
    try {
      await action()
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function remove() {
    if (!account) return
    if (await confirmAction(`¿Eliminar la cuenta "${account.name}"? Esta acción no se puede deshacer.`, 'Eliminar cuenta')) {
      await act(() => deleteAccount(account.id))
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (account) await updateAccount(account.id, form)
      else await createAccount(form)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Modal open title={account ? 'Editar cuenta' : 'Nueva cuenta'} onClose={onClose} width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre">
          <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Tipo">
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AccountType })}>
            {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Saldo inicial (lo que tenía antes de usar la app)">
          <AmountInput
            allowNegative
            value={form.initial_balance}
            onChange={(initial_balance) => setForm({ ...form, initial_balance })}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        {account && (
          <p className="text-[13px] text-muted">
            Saldo de hoy: <b className="tabular-nums text-fg">{formatCOP(account.balance)}</b>
          </p>
        )}
        <div className="flex items-center gap-2 pt-2">
          {account && (
            <>
              {account.archived ? (
                <Button variant="ghost" size="sm" onClick={() => act(() => setAccountArchived(account.id, false))}>
                  Volver a usar
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  title="La cuenta se oculta del registro, pero sus movimientos se conservan"
                  onClick={() => act(() => setAccountArchived(account.id, true))}
                >
                  Archivar
                </Button>
              )}
              {account.transaction_count === 0 && (
                <Button variant="danger" size="sm" onClick={remove}>
                  Eliminar
                </Button>
              )}
            </>
          )}
          <Button variant="secondary" className="ml-auto" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  )
}
