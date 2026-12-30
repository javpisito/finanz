import { useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Banknote, CreditCard, Smartphone, type LucideIcon } from 'lucide-react'
import { listAccounts } from '../db/accounts'
import { listCategories } from '../db/categories'
import { createTransaction, deleteTransaction } from '../db/transactions'
import { useIsDark } from '../lib/chartTheme'
import { PHONE } from '../lib/device'
import { errorMessage } from '../lib/errors'
import { formatCOP, formatDate, todayISO } from '../lib/format'
import { getLastAccountId, setLastAccountId } from '../lib/prefs'
import { stepsFor, type Step } from '../lib/registerFlow'
import { dateChoice, KIND_OPTIONS, savedNotice, saveLabel, yesterdayISO } from '../lib/registerHelpers'
import { useAsync } from '../lib/useAsync'
import { useQuestionFlow } from '../lib/useQuestionFlow'
import { useAppState } from '../state/AppState'
import type { AccountWithBalance, TransactionInput, TransactionKind } from '../types'
import { IconTile } from './IconTile'
import { AmountPad, CategoryGrid, OptionRow, Options, QuestionFlow } from './QuestionFlow'
import { Chip, Input, Segmented } from './ui'

const TITLES: Record<TransactionKind, string> = {
  expense: 'Nuevo gasto',
  income: 'Nuevo ingreso',
  transfer: 'Entre cuentas',
}

const QUESTIONS: Record<TransactionKind, Partial<Record<Step, string>>> = {
  expense: { amount: '¿Cuánto gastaste?', category: '¿En qué?', account: '¿De qué cuenta salió?', details: '¿Cuándo fue?' },
  income: { amount: '¿Cuánto te entró?', category: '¿De dónde vino?', account: '¿A qué cuenta entró?', details: '¿Cuándo fue?' },
  transfer: { amount: '¿Cuánto vas a pasar?', account: '¿De dónde sale?', toAccount: '¿A dónde va?', details: '¿Cuándo fue?' },
}

const ACCOUNT_ICONS: Record<string, LucideIcon> = { bank: CreditCard, wallet: Smartphone, cash: Banknote }

// Registro de un movimiento nuevo, pregunta por pregunta
export function RegisterFlow({ initialKind, onClose }: { initialKind: TransactionKind; onClose: () => void }) {
  const { refreshData, showNotice } = useAppState()
  const [form, setForm] = useState<TransactionInput>(() => ({
    date: todayISO(),
    kind: initialKind,
    amount: 0,
    account_id: getLastAccountId() ?? 0,
    to_account_id: null,
    category_id: null,
    description: '',
  }))
  const [pickDate, setPickDate] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const flow = useQuestionFlow(stepsFor(form.kind), Boolean(useReducedMotion()))
  const { step } = flow
  const today = todayISO()

  const { data, error: loadError } = useAsync(
    () => Promise.all([listAccounts(), listCategories()]).then(([accounts, categories]) => ({ accounts, categories })),
    [],
  )
  const accounts = data?.accounts ?? []
  const categories = data?.categories.filter((c) => c.kind === form.kind) ?? []
  // La última cuenta usada sale marcada; si ya no existe, no se marca ninguna
  const account = accounts.find((a) => a.id === form.account_id)
  const toAccount = accounts.find((a) => a.id === form.to_account_id)
  const category = categories.find((c) => c.id === form.category_id)

  const answered: Record<Step, boolean> = {
    amount: form.amount > 0,
    category: Boolean(category),
    account: Boolean(account),
    toAccount: Boolean(toAccount),
    details: Boolean(form.date),
  }

  // Guarda la respuesta y pasa sola a la siguiente pregunta
  function choose(patch: Partial<TransactionInput>, furthest?: number) {
    setForm((f) => ({ ...f, ...patch }))
    flow.advanceSoon(furthest)
  }

  function chooseAccount(id: number) {
    // Si la cuenta de salida es la misma a la que iba la plata, hay que volver a preguntar a dónde va
    if (form.to_account_id === id) choose({ account_id: id, to_account_id: null }, flow.index)
    else choose({ account_id: id })
  }

  // Quita el movimiento recién guardado (botón "Deshacer" del aviso)
  async function undo(id: number) {
    try {
      await deleteTransaction(id)
      refreshData()
    } catch (err) {
      showNotice({ text: errorMessage(err), isError: true })
    }
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const id = await createTransaction(form)
      setLastAccountId(form.account_id)
      showNotice({ text: savedNotice(form.kind, form.amount), undo: () => undo(id) })
      refreshData()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  const question = QUESTIONS[form.kind][step] ?? ''
  const chosenDate = pickDate ? 'other' : dateChoice(form.date, today)

  return (
    <QuestionFlow
      title={TITLES[form.kind]}
      flow={flow}
      question={question}
      answers={{
        amount: form.amount ? formatCOP(form.amount) : undefined,
        category: category?.name,
        account: form.kind === 'transfer' && account ? `De ${account.name}` : account?.name,
        toAccount: toAccount && `A ${toAccount.name}`,
      }}
      answered={answered[step]}
      saveLabel={saveLabel(form.kind, form.amount)}
      saving={saving}
      error={error ?? loadError}
      // En el celular el tipo ya se eligió en el menú del +
      intro={
        PHONE ? undefined : (
          <Segmented
            label="Tipo de movimiento"
            items={KIND_OPTIONS}
            value={form.kind}
            onChange={(kind) => setForm((f) => ({ ...f, kind, category_id: null, to_account_id: null }))}
          />
        )
      }
      onSave={save}
      onClose={onClose}
    >
      {step === 'amount' && (
        <AmountPad
          amount={form.amount}
          onChange={(amount) => setForm((f) => ({ ...f, amount }))}
          onEnter={() => form.amount > 0 && flow.advance()}
        />
      )}

      {step === 'category' && (
        <Options label={question}>
          <CategoryGrid categories={categories} selected={form.category_id} onSelect={(id) => choose({ category_id: id })} />
        </Options>
      )}

      {step === 'account' && (
        <Options label={question}>
          <AccountList accounts={accounts} selected={form.account_id} onSelect={chooseAccount} />
        </Options>
      )}
      {step === 'toAccount' && (
        <Options label={question}>
          <AccountList
            accounts={accounts.filter((a) => a.id !== form.account_id)}
            selected={form.to_account_id}
            onSelect={(id) => choose({ to_account_id: id })}
          />
        </Options>
      )}

      {step === 'details' && (
        <div className="mt-5 space-y-6 pb-2">
          <div>
            <div role="radiogroup" aria-label={question} className="flex flex-wrap justify-center gap-2">
              <Chip
                selected={chosenDate === 'today'}
                onClick={() => {
                  setPickDate(false)
                  setForm((f) => ({ ...f, date: today }))
                }}
              >
                Hoy
              </Chip>
              <Chip
                selected={chosenDate === 'yesterday'}
                onClick={() => {
                  setPickDate(false)
                  setForm((f) => ({ ...f, date: yesterdayISO(today) }))
                }}
              >
                Ayer
              </Chip>
              <Chip selected={chosenDate === 'other'} onClick={() => setPickDate(true)}>
                {chosenDate === 'other' && form.date ? formatDate(form.date) : 'Otra fecha'}
              </Chip>
            </div>
            {pickDate && (
              <Input
                type="date"
                required
                aria-label="Fecha del movimiento"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="mx-auto mt-3 block w-48"
              />
            )}
          </div>
          <label className="block">
            <span className="mb-2 block text-center text-[16px] font-semibold">¿Quieres agregar una nota?</span>
            <Input
              value={form.description ?? ''}
              placeholder={form.kind === 'transfer' ? 'Ej: plata para la semana' : form.kind === 'income' ? 'Ej: quincena' : 'Ej: almuerzo con el equipo'}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </label>
        </div>
      )}
    </QuestionFlow>
  )
}

function AccountList({
  accounts,
  selected,
  onSelect,
}: {
  accounts: AccountWithBalance[]
  selected: number | null
  onSelect: (id: number) => void
}) {
  const dark = useIsDark()
  return (
    <div className="grid gap-2">
      {accounts.map((a) => (
        <OptionRow
          key={a.id}
          icon={<IconTile Icon={ACCOUNT_ICONS[a.type] ?? CreditCard} color={dark ? '#8ec5ff' : '#1d4ed8'} size={40} />}
          label={a.name}
          aside={formatCOP(a.balance)}
          selected={selected === a.id}
          onClick={() => onSelect(a.id)}
        />
      ))}
    </div>
  )
}
