import { useState } from 'react'
import { budgetLevel, copyBudgetsFromPreviousMonth, listBudgetStatus, setBudget } from '../db/budgets'
import { MonthPicker } from '../components/MonthPicker'
import { ProgressBar } from '../components/ProgressBar'
import { LEVEL_BAR, LEVEL_TEXT } from '../lib/levels'
import { AmountInput, Button, Card, ErrorText, PageHeader } from '../components/ui'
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
  const { data: rows, error } = useAsync(() => listBudgetStatus(month), [month, dataVersion])

  // Al cambiar de mes se limpian los avisos del mes anterior
  function changeMonth(next: string) {
    setMonth(next)
    setMessage(null)
    setActionError(null)
  }

  const budgeted = rows?.filter((r) => r.budget !== null) ?? []
  const totalBudget = budgeted.reduce((s, r) => s + (r.budget ?? 0), 0)
  const totalSpent = budgeted.reduce((s, r) => s + r.spent, 0)
  const unbudgetedSpent = (rows ?? []).filter((r) => r.budget === null).reduce((s, r) => s + r.spent, 0)
  const available = totalBudget - totalSpent
  const previous = formatMonth(shiftMonth(month, -1)).toLowerCase()

  async function copyPrevious() {
    setActionError(null)
    try {
      const copied = await copyBudgetsFromPreviousMonth(month)
      setMessage(
        copied > 0
          ? `Se ${copied === 1 ? 'copió 1 tope' : `copiaron ${copied} topes`} de ${previous}.`
          : `No hay topes nuevos para copiar de ${previous}.`,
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
        subtitle="Escribe el tope y presiona Enter; déjalo vacío para quitarlo."
        actions={
          <>
            <MonthPicker month={month} onChange={changeMonth} />
            <Button variant="secondary" className="whitespace-nowrap" onClick={copyPrevious}>
              Copiar presupuesto del mes anterior
            </Button>
          </>
        }
      />

      <div className="space-y-4">
        <ErrorText>{error ?? actionError}</ErrorText>
        {message && (
          <p role="status" className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
            {message}
          </p>
        )}

        {rows && budgeted.length === 0 && (
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-300 px-6 py-5 dark:border-slate-700">
            <div>
              <p className="font-semibold">Aún no hay presupuesto para {formatMonth(month).toLowerCase()}</p>
              <p className="mt-0.5 text-sm text-slate-500">
                Escribe un tope en cualquier categoría de la lista, o trae los topes de {previous}.
              </p>
            </div>
            <Button onClick={copyPrevious}>Copiar de {previous}</Button>
          </div>
        )}

        {rows && budgeted.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <Summary label="Presupuestado" value={totalBudget} />
            <Summary label="Gastado en categorías con tope" value={totalSpent} tone={budgetLevel(totalSpent, totalBudget)} />
            <Summary label={available < 0 ? 'Te pasaste por' : 'Disponible'} value={Math.abs(available)} tone={available < 0 ? 'over' : undefined} />
          </div>
        )}

        {rows && (
          <Card className="p-0">
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r) => (
                <BudgetRow key={`${r.category_id}-${r.budget ?? 0}`} row={r} onSave={(amount) => save(r.category_id, amount)} />
              ))}
            </ul>
            {unbudgetedSpent > 0 && budgeted.length > 0 && (
              <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800">
                Gastos en categorías sin tope este mes: <b className="text-slate-700 dark:text-slate-300">{formatCOP(unbudgetedSpent)}</b>
              </p>
            )}
          </Card>
        )}
      </div>
    </>
  )
}

function Summary({ label, value, tone }: { label: string; value: number; tone?: 'ok' | 'warning' | 'over' }) {
  return (
    <Card>
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone && tone !== 'ok' ? LEVEL_TEXT[tone] : ''}`}>
        {formatCOP(value)}
      </p>
    </Card>
  )
}

function BudgetRow({ row, onSave }: { row: BudgetStatus; onSave: (amount: number) => void }) {
  // La fila se monta de nuevo cuando el tope cambia desde afuera (ver la key en la lista)
  const [draft, setDraft] = useState(row.budget ?? 0)

  function commit() {
    if (draft !== (row.budget ?? 0)) onSave(draft)
  }

  const hasBudget = row.budget !== null
  const percent = hasBudget ? (row.spent / (row.budget as number)) * 100 : 0
  const level = hasBudget ? budgetLevel(row.spent, row.budget as number) : 'ok'

  return (
    <li className="grid grid-cols-[minmax(0,14rem)_1fr_10rem] items-center gap-6 px-5 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm"
          style={{ backgroundColor: `${row.color ?? '#94a3b8'}22` }}
        >
          {row.icon ?? '•'}
        </span>
        <span className={`truncate text-sm font-medium ${row.archived ? 'text-slate-400' : ''}`}>
          {row.name}
          {row.archived && <span className="ml-2 text-[11px] font-normal">(archivada)</span>}
        </span>
      </div>

      <div className="min-w-0">
        {hasBudget ? (
          <>
            <ProgressBar percent={percent} className={LEVEL_BAR[level]} label={`Presupuesto de ${row.name}`} />
            <div className="mt-1.5 flex justify-between text-xs">
              <span className="text-slate-500">
                <span className="tabular-nums">{formatCOP(row.spent)}</span> de{' '}
                <span className="tabular-nums">{formatCOP(row.budget as number)}</span>
              </span>
              <span className={`font-medium tabular-nums ${LEVEL_TEXT[level]}`}>
                {row.spent > (row.budget as number)
                  ? `Te pasaste ${formatCOP(row.spent - (row.budget as number))}`
                  : `${Math.floor(percent)} %`}
              </span>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-400">
            Sin tope{row.spent > 0 && <> · gastado <span className="tabular-nums">{formatCOP(row.spent)}</span></>}
          </p>
        )}
      </div>

      <AmountInput
        aria-label={`Tope de ${row.name}`}
        placeholder="Definir tope"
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
