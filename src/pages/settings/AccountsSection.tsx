import { useState, type FormEvent } from 'react'
import { createAccount, deleteAccount, listAccounts, setAccountArchived, updateAccount } from '../../db/accounts'
import { ArchiveIcon, EditIcon, PlusIcon, RestoreIcon, TrashIcon } from '../../components/Icons'
import { AmountInput, Button, Card, EmptyState, ErrorText, Field, Input, Modal, Select } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { confirmAction } from '../../lib/confirm'
import { ACCOUNT_TYPE_LABELS, formatCOP } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import { useAppState } from '../../state/AppState'
import type { AccountInput, AccountType, AccountWithBalance } from '../../types'

const EMPTY: AccountInput = { name: '', type: 'bank', initial_balance: 0 }

export function AccountsSection() {
  const { dataVersion, refreshData } = useAppState()
  const { data: accounts, error: loadError } = useAsync(() => listAccounts({ includeArchived: true }), [dataVersion])
  const [editing, setEditing] = useState<AccountWithBalance | 'new' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setActionError(null)
    try {
      await action()
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function remove(a: AccountWithBalance) {
    if (await confirmAction(`¿Eliminar la cuenta "${a.name}"? Esta acción no se puede deshacer.`, 'Eliminar cuenta')) {
      await run(() => deleteAccount(a.id))
    }
  }

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Cuentas</h2>
          <p className="text-xs text-slate-500">Las cuentas con movimientos no se borran: se archivan.</p>
        </div>
        <Button variant="secondary" onClick={() => setEditing('new')}>
          <PlusIcon /> Nueva cuenta
        </Button>
      </div>

      <ErrorText>{loadError ?? actionError}</ErrorText>

      {accounts && accounts.length === 0 && (
        <EmptyState
          title="No hay cuentas"
          message="Crea una cuenta para empezar a registrar movimientos."
          action={<Button onClick={() => setEditing('new')}>Crear la primera cuenta</Button>}
        />
      )}

      {accounts && accounts.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="py-2 font-medium">Nombre</th>
              <th className="py-2 font-medium">Tipo</th>
              <th className="py-2 text-right font-medium">Saldo inicial</th>
              <th className="py-2 text-right font-medium">Saldo actual</th>
              <th className="w-32" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {accounts.map((a) => (
              <tr key={a.id} className={a.archived ? 'text-slate-400' : ''}>
                <td className="py-2">
                  {a.name}
                  {a.archived && (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">archivada</span>
                  )}
                </td>
                <td className="py-2">{ACCOUNT_TYPE_LABELS[a.type]}</td>
                <td className="py-2 text-right tabular-nums">{formatCOP(a.initial_balance)}</td>
                <td className={`py-2 text-right font-medium tabular-nums ${a.balance < 0 ? 'text-expense' : ''}`}>
                  {formatCOP(a.balance)}
                </td>
                <td className="py-1 text-right">
                  <div className="flex justify-end gap-0.5">
                    <Button variant="ghost" size="sm" title="Editar" aria-label={`Editar ${a.name}`} onClick={() => setEditing(a)}>
                      <EditIcon />
                    </Button>
                    {a.archived ? (
                      <Button variant="ghost" size="sm" title="Restaurar" aria-label={`Restaurar ${a.name}`} onClick={() => run(() => setAccountArchived(a.id, false))}>
                        <RestoreIcon />
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" title="Archivar" aria-label={`Archivar ${a.name}`} onClick={() => run(() => setAccountArchived(a.id, true))}>
                        <ArchiveIcon />
                      </Button>
                    )}
                    {/* Con movimientos no se puede borrar; se deja el espacio para que los botones queden alineados */}
                    <Button
                      variant="danger"
                      size="sm"
                      title="Eliminar"
                      aria-label={`Eliminar ${a.name}`}
                      className={a.transaction_count > 0 ? 'invisible' : ''}
                      disabled={a.transaction_count > 0}
                      onClick={() => remove(a)}
                    >
                      <TrashIcon />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
    </Card>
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
        <Field label="Saldo inicial">
          <AmountInput
            allowNegative
            value={form.initial_balance}
            onChange={(initial_balance) => setForm({ ...form, initial_balance })}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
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
