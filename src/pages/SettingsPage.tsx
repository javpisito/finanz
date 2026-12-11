import { Card, PageHeader } from '../components/ui'
import { getDbPath } from '../db/status'
import { useAsync } from '../lib/useAsync'
import { AccountsSection } from './settings/AccountsSection'
import { CategoriesSection } from './settings/CategoriesSection'

export function SettingsPage() {
  const { data: dbPath } = useAsync(getDbPath, [])

  return (
    <>
      <PageHeader title="Configuración" subtitle="Cuentas, categorías y datos de la aplicación." />
      <div className="space-y-6">
        <AccountsSection />
        <CategoriesSection />
        <Card>
          <h2 className="text-base font-semibold">Base de datos</h2>
          <p className="mt-1 text-xs text-slate-500">Los respaldos y la restauración llegan en la fase 5.</p>
          <p className="mt-3 break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs dark:bg-slate-800">
            {dbPath ?? '…'}
          </p>
        </Card>
      </div>
    </>
  )
}
