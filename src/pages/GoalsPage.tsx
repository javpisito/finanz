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

const DEFAULT_COLOR = '#2563eb'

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
        subtitle="Guarda plata para algo y mira cuánto te falta."
        actions={
          <Button onClick={() => setDialog({ type: 'form', goal: null })}>
            <PlusIcon /> Crear meta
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

        {active.length > 0 && <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">{active.map(card)}</div>}

        {done.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-semibold text-muted">Cumplidas</h2>
            <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">{done.map(card)}</div>
          </section>
        )}

        {archived.length > 0 && (
          <section>
            <button
              type="button"
              className="mb-3 text-sm font-semibold text-muted hover:text-fg"
              onClick={() => setShowArchived(!showArchived)}
            >
              {showArchived ? '▾' : '▸'} Archivadas ({archived.length})
            </button>
            {showArchived && <div className="grid grid-cols-2 gap-4 opacity-75 max-lg:grid-cols-1">{archived.map(card)}</div>}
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
      
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-[17px] font-semibold">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            {goal.name}
          </h3>
          <p className="text-xs text-faint">
            {goal.target_date ? `Para el ${formatDate(goal.target_date)}` : 'Sin fecha límite'}
          </p>
        </div>
        <Button variant="ghost" size="sm" title="Editar meta" aria-label={`Editar ${goal.name}`} onClick={onEdit}>
          <EditIcon />
        </Button>
      </div>

      <div className="mt-4 flex items-end justify-between">
        <p className="text-[28px] font-semibold tracking-[-0.025em] tabular-nums">{formatCOP(p.saved)}</p>
        <p className="text-sm text-muted">
          {hasTarget ? (
            <>
              de <span className="tabular-nums">{formatCOP(goal.target_amount)}</span> ·{' '}
              <b className="text-fg">{p.percent} %</b>
            </>
          ) : (
            'sin monto definido'
          )}
        </p>
      </div>
      <div className="mt-2">
        <ProgressBar percent={hasTarget ? p.percent : 0} color={color} label={`Progreso de ${goal.name}`} />
      </div>

      <div className="mt-3 min-h-10 text-sm">
        {!hasTarget && (
          <p className="text-muted">
            <button type="button" className="font-semibold text-fg underline underline-offset-[3px]" onClick={onEdit}>
              Dime cuánto quieres juntar
            </button>{' '}
            para ver cuánto te falta.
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
          <p className="text-muted">
            Te faltan <b className="tabular-nums text-fg">{formatCOP(p.remaining)}</b>
            {p.perMonth !== null && p.monthsLeft !== null && (
              <>
                {' '}· guarda <b className="tabular-nums text-fg">{formatCOP(p.perMonth)}</b> al mes durante {p.monthsLeft}{' '}
                {p.monthsLeft === 1 ? 'mes' : 'meses'}
              </>
            )}
            {p.overdue && <span className="text-expense"> · la fecha objetivo ya pasó</span>}
            {!goal.target_date && <span className="text-faint"> · ponle una fecha y te digo cuánto guardar al mes</span>}
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-2 border-t border-line pt-4">
        <Button size="sm" onClick={onAdd}>
          <PlusIcon /> Guardar plata
        </Button>
        <Button variant="secondary" size="sm" onClick={onWithdraw} disabled={p.saved <= 0}>
          Sacar plata
        </Button>
        <Button variant="ghost" size="sm" onClick={onHistory} className="ml-auto">
          Ver historial ({goal.contribution_count})
        </Button>
      </div>
    </Card>
  )
}
