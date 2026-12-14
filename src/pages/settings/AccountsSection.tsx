import { useState, type FormEvent } from 'react'
import { createAccount, deleteAccount, listAccounts, setAccountArchived, updateAccount } from '../../db/accounts'
import { PlusIcon } from '../../components/Icons'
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
      <div className="mb-4 flex items-center justify-between gap-3 max-lg:flex-col max-lg:items-start">
        <div>
          <h2 className="text-[17px] font-semibold">Tus cuentas</h2>
          <p className="text-xs text-muted">Si una cuenta ya tenía plata antes de usar la app, ponla en “Saldo inicial”.</p>
        </div>
        <Button variant="secondary" onClick={() => setEditing('new')}>
          <PlusIcon /> Agregar cuenta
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
        <table className="w-full text-sm max-lg:block">
          <thead className="text-left text-xs text-muted max-lg:hidden">
            <tr>
              <th className="py-2 font-medium">Nombre</th>
              <th className="py-2 font-medium">Tipo</th>
              <th className="py-2 text-right font-medium">Saldo inicial</th>
              <th className="py-2 text-right font-medium">Tienes hoy</th>
              <th className="w-56" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line max-lg:block">
            {accounts.map((a) => (
              <tr key={a.id} className={`max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:gap-x-3 max-lg:py-2 ${a.archived ? 'text-faint' : ''}`}>
                <td className="py-2.5 font-semibold max-lg:col-start-1 max-lg:row-start-1 max-lg:py-0">
                  {a.name}
                  {a.archived && (
                    <span className="ml-2 rounded-full bg-well px-2 py-0.5 text-[11px] font-medium">archivada</span>
                  )}
                </td>
                <td className="py-2 max-lg:col-start-1 max-lg:row-start-2 max-lg:py-0 max-lg:text-xs max-lg:text-faint">{ACCOUNT_TYPE_LABELS[a.type]}</td>
                <td className="py-2 text-right tabular-nums max-lg:hidden">{formatCOP(a.initial_balance)}</td>
                <td className={`py-2 text-right font-medium tabular-nums max-lg:col-start-2 max-lg:row-span-2 max-lg:row-start-1 max-lg:self-center max-lg:py-0 ${a.balance < 0 ? 'text-expense' : ''}`}>
                  {formatCOP(a.balance)}
                </td>
                <td className="py-1 text-right max-lg:col-span-2 max-lg:pt-1.5">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>
                      Editar
                    </Button>
                    {a.archived ? (
                      <Button variant="ghost" size="sm" onClick={() => run(() => setAccountArchived(a.id, false))}>
                        Volver a usar
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        title="La cuenta se oculta del registro, pero sus movimientos se conservan"
                        onClick={() => run(() => setAccountArchived(a.id, true))}
                      >
                        Archivar
                      </Button>
                    )}
                    {a.transaction_count === 0 && (
                      <Button variant="danger" size="sm" onClick={() => remove(a)}>
                        Eliminar
                      </Button>
                    )}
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
