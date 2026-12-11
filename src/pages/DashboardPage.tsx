import { listAccounts } from '../db/accounts'
import { Card, ErrorText, PageHeader } from '../components/ui'
import { ACCOUNT_TYPE_LABELS, formatCOP } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'

// Inicio provisional: saldos por cuenta. El dashboard completo llega en la fase 4.
export function DashboardPage() {
  const { dataVersion } = useAppState()
  const { data: accounts, error } = useAsync(() => listAccounts(), [dataVersion])
  const total = accounts?.reduce((sum, a) => sum + a.balance, 0) ?? 0

  return (
    <>
      <PageHeader title="Inicio" subtitle="El tablero completo con gráficas llega en la fase 4." />
      <ErrorText>{error}</ErrorText>
      {accounts && (
        <div className="grid grid-cols-[1fr_2fr] gap-4">
          <Card>
            <p className="text-sm text-slate-500">Saldo total</p>
            <p className={`mt-1 text-3xl font-semibold tabular-nums ${total < 0 ? 'text-expense' : ''}`}>
              {formatCOP(total)}
            </p>
          </Card>
          <Card>
            <p className="mb-3 text-sm text-slate-500">Saldo por cuenta</p>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {accounts.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                  <span>
                    {a.name} <span className="text-xs text-slate-400">· {ACCOUNT_TYPE_LABELS[a.type]}</span>
                  </span>
                  <span className={`font-medium tabular-nums ${a.balance < 0 ? 'text-expense' : ''}`}>
                    {formatCOP(a.balance)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  )
}
