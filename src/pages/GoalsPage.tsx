import { useState } from 'react'
import { PiggyBank, Plus } from 'lucide-react'
import { goalProgress, listGoals, updateGoal } from '../db/goals'
import { EditIcon, PlusIcon } from '../components/Icons'
import { IconTile } from '../components/IconTile'
import { ProgressBar } from '../components/ProgressBar'
import { Button, Card, EmptyState, ErrorText } from '../components/ui'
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

        {active.length > 0 && (
          <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
            {active.map(card)}
            {/* Última tarjeta: crear otra meta */}
            <button
              type="button"
              onClick={() => setDialog({ type: 'form', goal: null })}
              className="flex min-h-[120px] items-center justify-center gap-2 rounded-[24px] border-[1.5px] border-dashed border-line-strong text-[15px] font-semibold text-muted transition-colors hover:bg-glass hover:text-fg"
            >
              <Plus size={18} aria-hidden="true" /> Nueva meta
            </button>
          </div>
        )}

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
    <Card>
      <div className="flex items-center gap-3">
        <IconTile Icon={PiggyBank} color={color} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[17px] font-semibold">{goal.name}</h3>
          <p className="text-[13px] text-muted">{goal.target_date ? `Para el ${formatDate(goal.target_date)}` : 'Sin fecha límite'}</p>
        </div>
        {hasTarget && <span className="text-[17px] font-bold tabular-nums">{p.percent} %</span>}
        <Button variant="ghost" size="sm" className="w-8 px-0! max-lg:-mr-2 max-lg:h-11 max-lg:w-11" title="Editar meta" aria-label={`Editar ${goal.name}`} onClick={onEdit}>
          <EditIcon size={18} />
        </Button>
      </div>

      <p className="mt-4 text-[15px] text-muted">
        <b className="text-[22px] font-bold tabular-nums tracking-[-0.02em] text-fg">{formatCOP(p.saved)}</b>
        {hasTarget ? <> de <span className="tabular-nums">{formatCOP(goal.target_amount)}</span></> : ' guardados'}
      </p>
      <div className="mt-2">
        <ProgressBar percent={hasTarget ? p.percent : 0} height={8} color={color} label={`Progreso de ${goal.name}`} />
      </div>

      <div className="mt-3 min-h-5 text-[13px]">
        {!hasTarget && (
          <p className="text-muted">
            <button type="button" className="font-semibold text-link" onClick={onEdit}>
              Dime cuánto quieres juntar
            </button>{' '}
            para ver cuánto te falta.
          </p>
        )}
        {hasTarget && p.reached && (
          <div className="flex items-center justify-between">
            <p className="font-semibold text-income">¡Meta cumplida!</p>
            {goal.status === 'active' && (
              <Button variant="secondary" size="sm" onClick={onMarkDone}>
                Marcar como cumplida
              </Button>
            )}
          </div>
        )}
        {hasTarget && !p.reached && (
          <p className="text-muted">
            {p.perMonth !== null ? (
              <>
                Guarda <b className="tabular-nums text-fg">{formatCOP(p.perMonth)}</b> al mes para llegar a tiempo
              </>
            ) : (
              <>
                Te faltan <b className="tabular-nums text-fg">{formatCOP(p.remaining)}</b>
              </>
            )}
            {p.overdue && <span className="font-semibold text-danger"> · la fecha ya pasó</span>}
            {!goal.target_date && <span className="text-faint"> · ponle una fecha y te digo cuánto guardar al mes</span>}
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" onClick={onAdd}>
          <PlusIcon /> Guardar plata
        </Button>
        <Button variant="secondary" size="sm" onClick={onWithdraw} disabled={p.saved <= 0}>
          Sacar
        </Button>
        <Button variant="ghost" size="sm" onClick={onHistory} className="ml-auto">
          Historial ({goal.contribution_count})
        </Button>
      </div>
    </Card>
  )
}
