import { useState, type FormEvent } from 'react'
import { listAccounts } from '../db/accounts'
import { confirmIncome, skipIncome } from '../db/incomes'
import { confirmAction } from '../lib/confirm'
import { errorMessage } from '../lib/errors'
import { formatCOP, formatDate, todayISO } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import type { PendingIncome } from '../types'
import { AmountInput, Button, Chip, ChipGroup, ErrorText, Field, Input, Modal } from './ui'

// "Ya me llegó": confirma un ingreso fijo con el monto y la cuenta reales
export function ConfirmIncomeModal({ income, onClose, onSaved }: { income: PendingIncome; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState(income.amount)
  const [accountId, setAccountId] = useState(income.account_id)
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
      await confirmIncome(income.recurring_income_id, income.scheduled_date, { date, amount, account_id: selected, description: note })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  async function skip() {
    const ok = await confirmAction(
      `¿El pago de ${income.name} del ${formatDate(income.scheduled_date)} no va a llegar? Deja de aparecer como pendiente y no se registra plata.`,
      'No va a llegar',
    )
    if (!ok) return
    try {
      await skipIncome(income.recurring_income_id, income.scheduled_date)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Modal open title={`Llegó: ${income.name}`} onClose={onClose} width="max-w-lg">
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
        <p className="text-sm text-muted">
          Esperabas <b className="text-fg">{formatCOP(income.amount)}</b> el {formatDate(income.scheduled_date)}. Si llegó otro monto,
          cámbialo.
        </p>
        <Field label="¿Cuánto te llegó?">
          <AmountInput autoFocus value={amount} onChange={setAmount} className="h-14 text-2xl font-semibold" />
        </Field>
        <ChipGroup label="¿A qué cuenta llegó?">
          {accounts?.map((a) => (
            <Chip key={a.id} selected={selected === a.id} onClick={() => setAccountId(a.id)}>
              {a.name}
            </Chip>
          ))}
        </ChipGroup>
        <div className="grid grid-cols-[11rem_1fr] gap-4 max-lg:grid-cols-[10rem_1fr] max-lg:gap-3">
          <Field label="¿Cuándo llegó?">
            <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Nota (opcional)">
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={skip}>
            No va a llegar
          </Button>
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              Ya me llegó
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
