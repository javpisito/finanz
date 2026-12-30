import { useState } from 'react'
import { copyBudgetsFromPreviousMonth, listBudgetStatus, setBudget } from '../db/budgets'
import { ProgressBar } from '../components/ProgressBar'
import { IconTile } from '../components/IconTile'
import { AmountInput, Button, Card, Count, ErrorText, LinkButton, SectionLabel } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { budgetOverview, paceStatus, perDay } from '../lib/budgetPace'
import { categoryVisual } from '../lib/categoryVisual'
import { useIsDark } from '../lib/chartTheme'
import { formatCOP, formatMonth, shiftMonth, todayISO } from '../lib/format'
import { formatShort } from '../lib/shortMoney'
import { usePlanMonth } from './PlanPage'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { BudgetStatus } from '../types'

export function BudgetsPage() {
  const { dataVersion, refreshData } = useAppState()
  const { month } = usePlanMonth()
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showOthers, setShowOthers] = useState(false)
  const [editing, setEditing] = useState(false)
  const dark = useIsDark()
  const today = todayISO()
  const { data: rows, error } = useAsync(() => listBudgetStatus(month), [month, dataVersion])

  // Al cambiar de mes se limpian los avisos del mes anterior
  const [shownMonth, setShownMonth] = useState(month)
  if (shownMonth !== month) {
    setShownMonth(month)
    setMessage(null)
    setActionError(null)
  }

  const budgeted = rows?.filter((r) => r.budget !== null) ?? []
  const others = rows?.filter((r) => r.budget === null) ?? []
  const overview = budgetOverview(budgeted.map((r) => ({ limit: r.budget ?? 0, spent: r.spent })))
  const daily = perDay(overview.left, month, today)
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
      {budgeted.length > 0 && (
        <div className="mb-3 flex justify-end max-lg:-mt-2 max-lg:mb-1.5">
          <Button variant="ghost" size="sm" onClick={copyPrevious}>
            Copiar límites de {previous}
          </Button>
        </div>
      )}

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
            <p className="text-[13px] text-muted">{overview.left < 0 ? `Te pasaste del límite de ${monthName} por` : `Te queda para gastar en ${monthName}`}</p>
            <p
              className={`mt-0.5 truncate text-[36px] font-bold tabular-nums tracking-[-0.03em] max-lg:text-[32px] ${
                overview.left < 0 ? 'text-danger' : ''
              }`}
            >
              {overview.left < 0 ? (
                formatCOP(-overview.left)
              ) : (
                <Count value={overview.left} format={formatCOP} />
              )}
            </p>
            <div className="mt-3">
              <ProgressBar
                percent={overview.percent}
                height={8}
                className={overview.left < 0 ? 'bg-danger' : 'bg-link'}
                label="Parte del presupuesto que ya usaste"
              />
            </div>
            <div className="mt-2 flex justify-between gap-3 text-[13px] text-muted">
              <span>
                Usado <b className="font-semibold tabular-nums text-fg">{formatCOP(overview.used)}</b>
              </span>
              <span>
                Límite <b className="font-semibold tabular-nums text-fg">{formatCOP(overview.limit)}</b>
              </span>
            </div>
            {daily !== null && (
              <p className="mt-3 rounded-[14px] bg-well px-3.5 py-2.5 text-[14px]">
                ≈ <b className="font-bold tabular-nums">{formatCOP(daily)}</b> por día hasta fin de mes
              </p>
            )}
          </Card>
        )}

        {rows && budgeted.length > 0 && (
          <section aria-label="Por categoría">
            <SectionLabel action={<LinkButton onClick={() => setEditing(!editing)}>{editing ? 'Listo' : 'Editar límites'}</LinkButton>}>
              Por categoría
            </SectionLabel>
            <ul className="pane divide-y divide-line overflow-hidden">
              {budgeted.map((r) => (
                <BudgetRow
                  key={`${r.category_id}-${r.budget ?? 0}`}
                  row={r}
                  editing={editing}
                  dark={dark}
                  status={paceStatus(r.spent, r.budget ?? 0, month, today)}
                  onSave={(amount) => save(r.category_id, amount)}
                />
              ))}
            </ul>
          </section>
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
                <span className="text-[13px] font-semibold text-link">{showOthers ? 'Ocultar' : 'Ponerles límite'}</span>
              </button>
            ) : (
              <h2 className="px-5 py-3 text-[15px] font-semibold">Tus categorías de gasto</h2>
            )}
            {(showOthers || budgeted.length === 0) && (
              <ul className="divide-y divide-line border-t border-line">
                {others.map((r) => (
                  <BudgetRow
                    key={`${r.category_id}-0`}
                    row={r}
                    editing
                    dark={dark}
                    status="ok"
                    onSave={(amount) => save(r.category_id, amount)}
                  />
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </>
  )
}

function BudgetRow({
  row,
  editing,
  dark,
  status,
  onSave,
}: {
  row: BudgetStatus
  editing: boolean
  dark: boolean
  status: 'over' | 'fast' | 'ok'
  onSave: (amount: number) => void
}) {
  // La fila se monta de nuevo cuando el límite cambia desde afuera (ver la key en la lista)
  const [draft, setDraft] = useState(row.budget ?? 0)

  function commit() {
    if (draft !== (row.budget ?? 0)) onSave(draft)
  }

  const hasBudget = row.budget !== null
  const budget = row.budget ?? 0
  const v = categoryVisual({ icon: row.icon, color: row.color, kind: 'expense' }, dark)

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className={`truncate text-[15px] font-semibold ${row.archived ? 'text-faint' : ''}`}>
            {row.name}
            {row.archived && <span className="ml-2 text-[11px] font-medium">(archivada)</span>}
          </span>
          {hasBudget && !editing && (
            <span className="shrink-0 text-[13px] tabular-nums text-muted">
              {formatShort(row.spent)} / {formatShort(budget)}
            </span>
          )}
        </div>
        {hasBudget ? (
          <>
            <div className="mt-[7px]">
              <ProgressBar
                percent={budget ? (row.spent / budget) * 100 : 0}
                color={status === 'over' ? undefined : v.color}
                className="bg-danger"
                label={`Presupuesto de ${row.name}`}
              />
            </div>
            <p className="mt-1.5 text-[13px] tabular-nums">
              {status === 'over' ? (
                <span className="font-semibold text-danger">Te pasaste {formatShort(row.spent - budget)}</span>
              ) : (
                <span className="text-muted">
                  Quedan {formatShort(budget - row.spent)}
                  {status === 'fast' && <span className="font-semibold text-expense"> · vas rápido</span>}
                </span>
              )}
            </p>
          </>
        ) : (
          <p className="mt-0.5 text-[13px] text-faint">
            {row.spent > 0 ? <>Llevas <span className="tabular-nums">{formatCOP(row.spent)}</span> este mes</> : 'Sin gastos este mes'}
          </p>
        )}
      </div>

      {editing && (
        <AmountInput
          aria-label={`Límite de ${row.name}`}
          placeholder="Poner límite"
          title="Escribe el límite y presiona Enter. Déjalo vacío para quitarlo."
          className="w-36 shrink-0 max-lg:w-32"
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
      )}
    </li>
  )
}
