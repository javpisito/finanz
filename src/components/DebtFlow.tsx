import { useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { CalendarClock, CreditCard, HandCoins, type LucideIcon } from 'lucide-react'
import { listCategories } from '../db/categories'
import { createDebt } from '../db/debts'
import { useIsDark } from '../lib/chartTheme'
import {
  DEBT_MODES,
  debtDirection,
  debtInput,
  debtSteps,
  DEFAULT_DEBT_CATEGORY,
  type DebtAnswers,
  type DebtMode,
  type DebtStep,
} from '../lib/debtFlow'
import { PHONE } from '../lib/device'
import { errorMessage } from '../lib/errors'
import { formatCOP } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useQuestionFlow } from '../lib/useQuestionFlow'
import { useAppState } from '../state/AppState'
import { IconTile } from './IconTile'
import { AmountPad, CategoryGrid, OptionRow, Options, QuestionFlow } from './QuestionFlow'
import { Input } from './ui'

const MODE_INFO: Record<DebtMode, { title: string; hint: string; Icon: LucideIcon }> = {
  'owe-balance': { title: 'Nueva deuda', hint: 'La vas pagando hasta llegar a cero: tarjeta, préstamo', Icon: CreditCard },
  'owe-monthly': { title: 'Nuevo pago fijo', hint: 'Lo pagas todos los meses: arriendo, servicios, celular', Icon: CalendarClock },
  owed: { title: 'Alguien me debe', hint: 'Le prestaste plata y te la va devolviendo', Icon: HandCoins },
}

const QUESTIONS: Record<DebtMode, Record<DebtStep, string>> = {
  'owe-balance': {
    mode: '¿Qué quieres agregar?',
    name: '¿Qué deuda es?',
    amount: '¿Cuánto debes hoy?',
    installment: '¿Pagas una cuota cada mes?',
    dueDay: '¿Qué día la pagas?',
    category: '',
    note: '¿Quieres agregar una nota?',
  },
  'owe-monthly': {
    mode: '¿Qué quieres agregar?',
    name: '¿Qué pagas?',
    amount: '¿Cuánto pagas cada mes?',
    installment: '',
    dueDay: '¿Qué día lo pagas?',
    category: '¿En qué categoría va?',
    note: '¿Quieres agregar una nota?',
  },
  owed: {
    mode: '¿Qué quieres agregar?',
    name: '¿Quién te debe?',
    amount: '¿Cuánto te debe?',
    installment: '¿Te paga algo cada mes?',
    dueDay: '¿Qué día te paga?',
    category: '',
    note: '¿Quieres agregar una nota?',
  },
}

const NAME_EXAMPLE: Record<DebtMode, string> = {
  'owe-balance': 'Ej: Tarjeta RappiPay',
  'owe-monthly': 'Ej: Arriendo',
  owed: 'Ej: Camilo',
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

// Registro de una deuda nueva, pregunta por pregunta. Para editarla se usa el formulario con todo junto.
export function DebtFlow({ onClose }: { onClose: () => void }) {
  const { refreshData, showNotice } = useAppState()
  const [mode, setMode] = useState<DebtMode | null>(null)
  const [form, setForm] = useState<Omit<DebtAnswers, 'mode'>>({ name: '', amount: 0, installment: 0, dueDay: null, categoryId: 0, note: '' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const dark = useIsDark()
  const { data: categories, error: loadError } = useAsync(() => listCategories(), [])

  const current = mode ?? 'owe-balance'
  const flow = useQuestionFlow(debtSteps(current, form.installment), Boolean(useReducedMotion()))
  const { step } = flow
  const question = QUESTIONS[current][step]
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const direction = debtDirection(current)
  const options = categories?.filter((c) => c.kind === (direction === 'owe' ? 'expense' : 'income')) ?? []
  const category = options.find((c) => c.id === form.categoryId)

  const answered: Record<DebtStep, boolean> = {
    mode: mode !== null,
    name: form.name.trim() !== '',
    amount: form.amount > 0,
    installment: true,
    // En un pago fijo el día es obligatorio; en una cuota se puede dejar sin día
    dueDay: current !== 'owe-monthly' || form.dueDay !== null,
    category: Boolean(category),
    note: true,
  }
  const nextLabel =
    step === 'installment' && !form.installment ? 'No, sin cuota fija' : step === 'dueDay' && !form.dueDay ? 'Sin día fijo' : 'Siguiente'

  function chooseMode(next: DebtMode) {
    // Cambiar de tipo cambia las preguntas: se repasan desde el comienzo, con lo que ya estaba escrito
    flow.advanceSoon(next === mode ? undefined : 0)
    setMode(next)
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      // Solo el pago fijo pregunta la categoría; las demás usan la de deudas
      const usual = options.find((c) => c.name === DEFAULT_DEBT_CATEGORY[direction]) ?? options[0]
      const categoryId = current === 'owe-monthly' ? form.categoryId : (usual?.id ?? 0)
      await createDebt(debtInput({ ...form, mode: current, categoryId }))
      refreshData()
      showNotice({ text: 'Guardado en Deudas' })
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <QuestionFlow
      title={mode ? MODE_INFO[mode].title : 'Deudas'}
      flow={flow}
      question={question}
      answers={{
        mode: DEBT_MODES.find((m) => m.id === mode)?.label,
        name: form.name.trim(),
        amount: form.amount ? formatCOP(form.amount) : undefined,
        installment: form.installment ? `Cuota ${formatCOP(form.installment)}` : 'Sin cuota',
        dueDay: form.dueDay ? `Día ${form.dueDay}` : 'Sin día fijo',
        category: category?.name,
      }}
      answered={answered[step]}
      nextLabel={nextLabel}
      saveLabel="Guardar"
      saving={saving}
      error={error ?? loadError}
      onSave={save}
      onClose={onClose}
    >
      {step === 'mode' && (
        <Options label={question}>
          <div className="grid gap-2">
            {DEBT_MODES.map(({ id, label }) => (
              <OptionRow
                key={id}
                icon={<IconTile Icon={MODE_INFO[id].Icon} color={dark ? '#8ec5ff' : '#1d4ed8'} size={44} />}
                label={label}
                hint={MODE_INFO[id].hint}
                selected={mode === id}
                onClick={() => chooseMode(id)}
              />
            ))}
          </div>
        </Options>
      )}

      {step === 'name' && (
        <Input
          autoFocus={!PHONE}
          enterKeyHint="next"
          autoCapitalize="sentences"
          aria-label={question}
          value={form.name}
          placeholder={NAME_EXAMPLE[current]}
          onChange={(e) => set({ name: e.target.value })}
          className="mt-5 w-full shrink-0"
        />
      )}

      {step === 'amount' && (
        <AmountPad amount={form.amount} onChange={(amount) => set({ amount })} onEnter={() => form.amount > 0 && flow.advance()} />
      )}

      {step === 'installment' && (
        <AmountPad amount={form.installment} onChange={(installment) => set({ installment })} onEnter={() => flow.advance()} />
      )}

      {step === 'dueDay' && (
        <Options label={question}>
          <div className="grid grid-cols-7 gap-1.5">
            {DAYS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={form.dueDay === d}
                onClick={() => {
                  // Tocar otra vez el día marcado lo quita
                  if (form.dueDay === d) return set({ dueDay: null })
                  set({ dueDay: d })
                  flow.advanceSoon()
                }}
                className={`grid h-11 place-items-center rounded-[14px] text-[16px] font-semibold tabular-nums transition-[background-color,scale] duration-150 active:scale-95 ${
                  form.dueDay === d ? 'text-on-accent [background:var(--cb-accent)]' : 'bg-well hover:bg-line-strong'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-[13px] text-muted">Si el mes no tiene ese día, cuenta el último.</p>
        </Options>
      )}

      {step === 'category' && (
        <Options label={question}>
          <CategoryGrid
            categories={options}
            selected={form.categoryId}
            onSelect={(categoryId) => {
              set({ categoryId })
              flow.advanceSoon()
            }}
          />
        </Options>
      )}

      {step === 'note' && (
        <Input
          autoFocus={!PHONE}
          enterKeyHint="done"
          aria-label={question}
          value={form.note}
          placeholder={current === 'owed' ? 'Ej: para el arreglo de la moto' : 'Opcional'}
          onChange={(e) => set({ note: e.target.value })}
          className="mt-5 w-full shrink-0"
        />
      )}
    </QuestionFlow>
  )
}
