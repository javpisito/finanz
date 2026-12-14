import { useState, type FormEvent } from 'react'
import { listAccounts } from '../../db/accounts'
import { saveRecurringIncome, setRecurringIncomeActive } from '../../db/incomes'
import { AmountInput, Button, Chip, ChipGroup, ErrorText, Field, Input, Modal, Segmented } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { formatCOP, todayISO } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import type { CategoryWithUsage, IncomeFrequency, RecurringIncome } from '../../types'

const FREQUENCIES: { id: IncomeFrequency; label: string }[] = [
  { id: 'biweekly', label: 'Cada quincena' },
  { id: 'monthly', label: 'Cada mes' },
]

// Texto corto para mostrar debajo de la fuente: "Quincenal: 15 y 30 · $ 1.500.000"
export function describeRecurring(r: RecurringIncome): string {
  const when = r.frequency === 'biweekly' ? `Quincenal: días ${r.day1} y ${r.day2}` : `Mensual: día ${r.day1}`
  return `${when} · ${formatCOP(r.amount)}`
}

export function RecurringIncomeModal({
  category,
  current,
  onClose,
  onSaved,
}: {
  category: CategoryWithUsage
  current: RecurringIncome | null
  onClose: () => void
  onSaved: () => void
}) {
  const [frequency, setFrequency] = useState<IncomeFrequency>(current?.frequency ?? 'biweekly')
  const [amount, setAmount] = useState(current?.amount ?? 0)
  const [accountId, setAccountId] = useState(current?.account_id ?? 0)
  const [day1, setDay1] = useState(String(current?.day1 ?? 15))
  const [day2, setDay2] = useState(String(current?.day2 ?? 30))
  const [startDate, setStartDate] = useState(current?.start_date ?? todayISO())
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { data: accounts } = useAsync(() => listAccounts(), [])
  const selected = accounts?.some((a) => a.id === accountId) ? accountId : (accounts?.[0]?.id ?? 0)
  const stopped = current !== null && !current.active

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      await saveRecurringIncome({
        category_id: category.id,
        amount,
        account_id: selected,
        frequency,
        day1: Number(day1),
        day2: frequency === 'biweekly' ? Number(day2) : null,
        start_date: startDate,
      })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  async function stop() {
    if (!current) return
    await setRecurringIncomeActive(current.id, false)
    onSaved()
  }

  return (
    <Modal open title={`${category.name}: ingreso fijo`} onClose={onClose} width="max-w-lg">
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
          En cada fecha te aparece en Inicio con el botón <b className="text-fg">“Ya me llegó”</b>, y se queda ahí hasta que
          confirmes que la plata llegó.
        </p>
        {stopped && (
          <p className="rounded-[14px] bg-well px-4 py-2.5 text-sm">
            Ahora mismo no lo estás esperando. Al guardar, vuelve a aparecer en las próximas fechas.
          </p>
        )}

        <Segmented label="Cada cuánto te llega" items={FREQUENCIES} value={frequency} onChange={setFrequency} />

        <div className="grid grid-cols-2 items-end gap-4">
          <Field label={frequency === 'biweekly' ? 'Primer día' : 'Día del mes'}>
            <Input type="number" min={1} max={31} value={day1} onChange={(e) => setDay1(e.target.value)} />
          </Field>
          {frequency === 'biweekly' && (
            <Field label="Segundo día">
              <Input type="number" min={1} max={31} value={day2} onChange={(e) => setDay2(e.target.value)} />
            </Field>
          )}
        </div>
        {frequency === 'biweekly' && (
          <p className="-mt-3 text-xs text-faint">Si el mes no tiene ese día (por ejemplo, el 30 en febrero), cuenta el último día del mes.</p>
        )}

        <Field label={frequency === 'biweekly' ? '¿Cuánto te llega cada quincena?' : '¿Cuánto te llega cada mes?'}>
          <AmountInput autoFocus value={amount} onChange={setAmount} />
        </Field>

        <ChipGroup label="¿A qué cuenta te llega?">
          {accounts?.map((a) => (
            <Chip key={a.id} selected={selected === a.id} onClick={() => setAccountId(a.id)}>
              {a.name}
            </Chip>
          ))}
        </ChipGroup>

        <Field label="Esperarlo desde">
          <Input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-48" />
        </Field>

        <ErrorText>{error}</ErrorText>

        <div className="flex items-center gap-2">
          {current && !stopped && (
            <Button variant="ghost" size="sm" onClick={stop}>
              Dejar de esperarlo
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
