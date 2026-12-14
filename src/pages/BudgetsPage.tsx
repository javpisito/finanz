import { useState } from 'react'
import { budgetLevel, copyBudgetsFromPreviousMonth, listBudgetStatus, setBudget } from '../db/budgets'
import { MonthPicker } from '../components/MonthPicker'
import { ProgressBar } from '../components/ProgressBar'
import { LEVEL_BAR, LEVEL_TEXT } from '../lib/levels'
import { AmountInput, Button, Card, Count, ErrorText, PageHeader } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { currentMonth, formatCOP, formatMonth, shiftMonth } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { BudgetStatus } from '../types'

export function BudgetsPage() {
  const { dataVersion, refreshData } = useAppState()
  const [month, setMonth] = useState(currentMonth())
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showOthers, setShowOthers] = useState(false)
  const { data: rows, error } = useAsync(() => listBudgetStatus(month), [month, dataVersion])

  // Al cambiar de mes se limpian los avisos del mes anterior
  function changeMonth(next: string) {
    setMonth(next)
    setMessage(null)
    setActionError(null)
  }

  const budgeted = rows?.filter((r) => r.budget !== null) ?? []
  const others = rows?.filter((r) => r.budget === null) ?? []
  const totalBudget = budgeted.reduce((s, r) => s + (r.budget ?? 0), 0)
  const totalSpent = budgeted.reduce((s, r) => s + r.spent, 0)
  const available = totalBudget - totalSpent
  const level = budgetLevel(totalSpent, totalBudget)
  const monthName = formatMonth(month).replace(/ de \d{4}$/, '').toLowerCase()
  const previous = formatMonth(shiftMonth(month, -1)).replace(/ de \d{4}$/, '').toLowerCase()

  async function copyPrevious() {
    setActionError(null)
    try {
      const copied = await copyBudgetsFromPreviousMonth(month)
      setMessage(
        copied > 0
          ? `Listo: se ${copied === 1 ? 'copió 1 límite' : `copiaron ${copied} límites`} de ${previous}.`
          : `${previous.charAt(0).toUpperCase() + previous.slice(1)} no tiene límites nuevos para copiar.`,
      )
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function save(categoryId: number, amount: number) {
    setActionError(null)
    try {
      await setBudget(categoryId, month, amount)
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="Presupuestos"
        subtitle="Ponle un límite a lo que quieres gastar en cada cosa durante el mes."
        actions={
          <>
            {budgeted.length > 0 && (
              <Button variant="ghost" size="sm" onClick={copyPrevious}>
                Copiar límites de {previous}
              </Button>
            )}
            <MonthPicker month={month} onChange={changeMonth} />
          </>
        }
      />

      <div className="space-y-4">
        <ErrorText>{error ?? actionError}</ErrorText>
        {message && (
          <p role="status" className="rounded-[14px] bg-glass px-4 py-2.5 text-sm font-semibold shadow-[inset_0_0_0_1px_var(--cb-line)]">
            {message}
          </p>
        )}

        {rows && budgeted.length === 0 && (
          <Card className="flex items-center justify-between gap-6">
            <div>
              <p className="text-lg font-semibold">Aún no tienes límites para {monthName}</p>
              <p className="mt-1 text-sm text-muted">
                Escribe un límite en las categorías de abajo, o usa los mismos de {previous}.
              </p>
            </div>
            <Button onClick={copyPrevious}>Usar los de {previous}</Button>
          </Card>
        )}

        {rows && budgeted.length > 0 && (
          <Card>
            <p className="text-[15px] text-muted">
              En {monthName} llevas gastado{' '}
              <b className="text-fg">
                <Count value={totalSpent} format={formatCOP} />
              </b>{' '}
              de los <b className="text-fg">{formatCOP(totalBudget)}</b> que planeaste.
            </p>
            <p className={`mt-1 text-[26px] font-semibold tracking-[-0.025em] ${available < 0 ? 'text-expense' : ''}`}>
              {available < 0 ? `Te pasaste ${formatCOP(-available)}` : `Te quedan ${formatCOP(available)}`}
            </p>
            <div className="mt-3">
              <ProgressBar percent={totalBudget ? (totalSpent / totalBudget) * 100 : 0} className={LEVEL_BAR[level]} label="Presupuesto del mes" />
            </div>
          </Card>
        )}

        {rows && budgeted.length > 0 && (
          <Card i={1} className="p-0">
            <h2 className="border-b border-line px-5 py-3 text-[15px] font-semibold">Con límite</h2>
            <ul className="divide-y divide-line">
              {budgeted.map((r) => (
                <BudgetRow key={`${r.category_id}-${r.budget ?? 0}`} row={r} onSave={(amount) => save(r.category_id, amount)} />
              ))}
            </ul>
          </Card>
        )}

        {rows && others.length > 0 && (
          <Card i={2} className="p-0">
            {budgeted.length > 0 ? (
              <button
                type="button"
                aria-expanded={showOthers}
                onClick={() => setShowOthers(!showOthers)}
                className="flex w-full items-center justify-between px-5 py-3 text-left"
              >
                <span className="text-[15px] font-semibold">Sin límite ({others.length})</span>
                <span className="text-[12.5px] font-semibold text-muted">{showOthers ? 'Ocultar' : 'Mostrar para ponerles límite'}</span>
              </button>
            ) : (
              <h2 className="px-5 py-3 text-[15px] font-semibold">Tus categorías de gasto</h2>
            )}
            {(showOthers || budgeted.length === 0) && (
              <ul className="divide-y divide-line border-t border-line">
                {others.map((r) => (
                  <BudgetRow key={`${r.category_id}-0`} row={r} onSave={(amount) => save(r.category_id, amount)} />
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </>
  )
}

function BudgetRow({ row, onSave }: { row: BudgetStatus; onSave: (amount: number) => void }) {
  // La fila se monta de nuevo cuando el límite cambia desde afuera (ver la key en la lista)
  const [draft, setDraft] = useState(row.budget ?? 0)

  function commit() {
    if (draft !== (row.budget ?? 0)) onSave(draft)
  }

  const hasBudget = row.budget !== null
  const budget = row.budget ?? 0
  const percent = hasBudget ? (row.spent / budget) * 100 : 0
  const level = hasBudget ? budgetLevel(row.spent, budget) : 'ok'

  return (
    <li className="grid grid-cols-[minmax(0,14rem)_1fr_10rem] items-center gap-6 px-5 py-3 max-lg:grid-cols-[minmax(0,1fr)_9rem] max-lg:gap-x-3 max-lg:gap-y-2 max-lg:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm"
          style={{ backgroundColor: `${row.color ?? '#8e8e89'}22` }}
          aria-hidden="true"
        >
          {row.icon ?? '•'}
        </span>
        <span className={`truncate text-sm font-semibold ${row.archived ? 'text-faint' : ''}`}>
          {row.name}
          {row.archived && <span className="ml-2 text-[11px] font-medium">(archivada)</span>}
        </span>
      </div>

      {/* En el celular la barra va abajo, a todo el ancho */}
      <div className="min-w-0 max-lg:order-last max-lg:col-span-2">
        {hasBudget ? (
          <>
            <ProgressBar percent={percent} className={LEVEL_BAR[level]} label={`Presupuesto de ${row.name}`} />
            <div className="mt-1.5 flex justify-between text-xs">
              <span className="tabular-nums text-faint">
                {formatCOP(row.spent)} de {formatCOP(budget)}
              </span>
              <span className={`font-semibold tabular-nums ${LEVEL_TEXT[level]}`}>
                {row.spent > budget ? `Te pasaste ${formatCOP(row.spent - budget)}` : `Te quedan ${formatCOP(budget - row.spent)}`}
              </span>
            </div>
          </>
        ) : (
          <p className="text-xs text-faint">
            {row.spent > 0 ? (
              <>
                Llevas <span className="tabular-nums">{formatCOP(row.spent)}</span> gastado este mes
              </>
            ) : (
              'Sin gastos este mes'
            )}
          </p>
        )}
      </div>

      <AmountInput
        aria-label={`Límite de ${row.name}`}
        placeholder="Poner límite"
        title="Escribe el límite y presiona Enter. Déjalo vacío para quitarlo."
        value={draft}
        onChange={setDraft}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setDraft(row.budget ?? 0)
            e.currentTarget.blur()
          }
        }}
      />
    </li>
  )
}
