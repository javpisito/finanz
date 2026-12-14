import { PHONE } from '../lib/device'
import { Card, PageHeader } from '../components/ui'
import { getDbPath } from '../db/status'
import { useAsync } from '../lib/useAsync'
import { AccountsSection } from './settings/AccountsSection'
import { CategoriesSection } from './settings/CategoriesSection'

export function SettingsPage() {
  const { data: dbPath } = useAsync(getDbPath, [])

  return (
    <>
      <PageHeader title="Configuración" subtitle="Tus cuentas, tus categorías y dónde se guardan tus datos." />
      <div className="space-y-6">
        <AccountsSection />
        <CategoriesSection />
        <Card>
          <h2 className="text-[17px] font-semibold">Tus datos</h2>
          <p className="mt-1 text-xs text-muted">{PHONE ? 'Todo se guarda solo en este celular, en este archivo:' : 'Todo se guarda solo en este computador, en este archivo:'}</p>
          <p className="mt-3 break-all rounded-[14px] bg-well px-3 py-2 font-mono text-xs">
            {dbPath ?? '…'}
          </p>
        </Card>
      </div>
    </>
  )
}
