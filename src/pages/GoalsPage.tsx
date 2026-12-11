import { useState } from 'react'
import { goalProgress, listGoals, updateGoal } from '../db/goals'
import { EditIcon, PlusIcon } from '../components/Icons'
import { ProgressBar } from '../components/ProgressBar'
import { Button, Card, EmptyState, ErrorText, PageHeader } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { formatCOP, formatDate, todayISO } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { GoalWithSaved } from '../types'
import { ContributionModal, GoalFormModal, HistoryModal } from './goals/GoalModals'

type Dialog =
  | { type: 'form'; goal: GoalWithSaved | null }
  | { type: 'contribute'; goal: GoalWithSaved; mode: 'add' | 'withdraw' }
  | { type: 'history'; goal: GoalWithSaved }

const DEFAULT_COLOR = '#6366f1'

export function GoalsPage() {
  const { dataVersion, refreshData } = useAppState()
  const { data: goals, error } = useAsync(listGoals, [dataVersion])
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const active = goals?.filter((g) => g.status === 'active') ?? []
  const done = goals?.filter((g) => g.status === 'done') ?? []
  const archived = goals?.filter((g) => g.status === 'archived') ?? []

  async function markDone(goal: GoalWithSaved) {
    setActionError(null)
    try {
      await updateGoal(goal.id, { ...goal, status: 'done' })
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  const card = (g: GoalWithSaved) => (
    <GoalCard
      key={g.id}
      goal={g}
      onEdit={() => setDialog({ type: 'form', goal: g })}
      onAdd={() => setDialog({ type: 'contribute', goal: g, mode: 'add' })}
      onWithdraw={() => setDialog({ type: 'contribute', goal: g, mode: 'withdraw' })}
      onHistory={() => setDialog({ type: 'history', goal: g })}
      onMarkDone={() => markDone(g)}
    />
  )

  return (
    <>
      <PageHeader
        title="Metas de ahorro"
        subtitle="Registra aportes y retiros para ver cuánto llevas y cuánto te falta por mes."
        actions={
          <Button onClick={() => setDialog({ type: 'form', goal: null })}>
            <PlusIcon /> Nueva meta
          </Button>
        }
      />
      <div className="space-y-6">
        <ErrorText>{error ?? actionError}</ErrorText>

        {goals && goals.length === 0 && (
          <EmptyState
            title="Aún no tienes metas"
            message="Crea una meta, como un fondo de emergencia o un viaje, y registra tus aportes."
            action={<Button onClick={() => setDialog({ type: 'form', goal: null })}>Crear la primera meta</Button>}
          />
        )}

        {goals && goals.length > 0 && active.length === 0 && (
          <EmptyState
            title="No tienes metas activas"
            message="Todas tus metas están cumplidas o archivadas."
            action={<Button onClick={() => setDialog({ type: 'form', goal: null })}>Crear una meta nueva</Button>}
          />
        )}

        {active.length > 0 && <div className="grid grid-cols-2 gap-4">{active.map(card)}</div>}

        {done.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-semibold text-slate-500">Cumplidas</h2>
            <div className="grid grid-cols-2 gap-4">{done.map(card)}</div>
          </section>
        )}

        {archived.length > 0 && (
          <section>
            <button
              type="button"
              className="mb-3 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              onClick={() => setShowArchived(!showArchived)}
            >
              {showArchived ? '▾' : '▸'} Archivadas ({archived.length})
            </button>
            {showArchived && <div className="grid grid-cols-2 gap-4 opacity-75">{archived.map(card)}</div>}
          </section>
        )}
      </div>

      {dialog?.type === 'form' && (
        <GoalFormModal
          goal={dialog.goal}
          defaultColor={DEFAULT_COLOR}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            refreshData()
          }}
        />
      )}
      {dialog?.type === 'contribute' && (
        <ContributionModal
          goal={dialog.goal}
          mode={dialog.mode}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            refreshData()
          }}
        />
      )}
      {dialog?.type === 'history' && (
        <HistoryModal goal={dialog.goal} onClose={() => setDialog(null)} onChanged={refreshData} />
      )}
    </>
  )
}

function GoalCard({
  goal,
  onEdit,
  onAdd,
  onWithdraw,
  onHistory,
  onMarkDone,
}: {
  goal: GoalWithSaved
  onEdit: () => void
  onAdd: () => void
  onWithdraw: () => void
  onHistory: () => void
  onMarkDone: () => void
}) {
  const p = goalProgress(goal, todayISO())
  const color = goal.color ?? DEFAULT_COLOR
  const hasTarget = goal.target_amount > 0

  return (
    <Card className="relative overflow-hidden">
      <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: color }} />
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{goal.name}</h3>
          <p className="text-xs text-slate-500">
            {goal.target_date ? `Fecha objetivo: ${formatDate(goal.target_date)}` : 'Sin fecha objetivo'}
          </p>
        </div>
        <Button variant="ghost" size="sm" title="Editar meta" aria-label={`Editar ${goal.name}`} onClick={onEdit}>
          <EditIcon />
        </Button>
      </div>

      <div className="mt-4 flex items-end justify-between">
        <p className="text-2xl font-semibold tabular-nums">{formatCOP(p.saved)}</p>
        <p className="text-sm text-slate-500">
          {hasTarget ? (
            <>
              de <span className="tabular-nums">{formatCOP(goal.target_amount)}</span> ·{' '}
              <b className="text-slate-700 dark:text-slate-200">{p.percent} %</b>
            </>
          ) : (
            'sin monto objetivo'
          )}
        </p>
      </div>
      <div className="mt-2">
        <ProgressBar percent={hasTarget ? p.percent : 0} color={color} label={`Progreso de ${goal.name}`} />
      </div>

      <div className="mt-3 min-h-10 text-sm">
        {!hasTarget && (
          <p className="text-slate-500">
            <button type="button" className="text-indigo-600 underline dark:text-indigo-400" onClick={onEdit}>
              Define el monto objetivo
            </button>{' '}
            para ver tu progreso.
          </p>
        )}
        {hasTarget && p.reached && (
          <div className="flex items-center justify-between">
            <p className="font-medium text-income">¡Meta cumplida!</p>
            {goal.status === 'active' && (
              <Button variant="secondary" size="sm" onClick={onMarkDone}>
                Marcar como cumplida
              </Button>
            )}
          </div>
        )}
        {hasTarget && !p.reached && (
          <p className="text-slate-600 dark:text-slate-300">
            Faltan <b className="tabular-nums">{formatCOP(p.remaining)}</b>
            {p.perMonth !== null && p.monthsLeft !== null && (
              <>
                {' '}· ahorra <b className="tabular-nums">{formatCOP(p.perMonth)}</b> al mes durante {p.monthsLeft}{' '}
                {p.monthsLeft === 1 ? 'mes' : 'meses'}
              </>
            )}
            {p.overdue && <span className="text-expense"> · la fecha objetivo ya pasó</span>}
            {!goal.target_date && <span className="text-slate-400"> · agrega una fecha para calcular el aporte mensual</span>}
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Button size="sm" onClick={onAdd}>
          <PlusIcon /> Aportar
        </Button>
        <Button variant="secondary" size="sm" onClick={onWithdraw} disabled={p.saved <= 0}>
          Retirar
        </Button>
        <Button variant="ghost" size="sm" onClick={onHistory} className="ml-auto">
          Historial ({goal.contribution_count})
        </Button>
      </div>
    </Card>
  )
}
