import { useState } from 'react'
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { MonthPicker } from '../components/MonthPicker'
import { PageHeader, Segmented } from '../components/ui'
import { currentMonth } from '../lib/format'

type PlanTab = 'presupuesto' | 'metas' | 'deudas'

const TABS: { id: PlanTab; label: string }[] = [
  { id: 'presupuesto', label: 'Presupuesto' },
  { id: 'metas', label: 'Metas' },
  { id: 'deudas', label: 'Deudas' },
]

export interface PlanContext {
  month: string
  setMonth: (month: string) => void
}

// Las pantallas de Plan leen el mes elegido arriba
export function usePlanMonth(): PlanContext {
  return useOutletContext<PlanContext>()
}

// Plan: presupuesto, metas y deudas bajo un mismo título, con el mes compartido
export function PlanPage() {
  const [month, setMonth] = useState(currentMonth())
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const tab: PlanTab = pathname.includes('/metas') ? 'metas' : pathname.includes('/deudas') ? 'deudas' : 'presupuesto'

  return (
    <>
      <PageHeader title="Plan" actions={tab !== 'metas' ? <MonthPicker month={month} onChange={setMonth} /> : undefined} />
      <div className="mb-5 max-lg:mb-4">
        <Segmented label="Parte del plan" items={TABS} value={tab} onChange={(t) => navigate(`/plan/${t}`)} />
      </div>
      <Outlet context={{ month, setMonth } satisfies PlanContext} />
    </>
  )
}
