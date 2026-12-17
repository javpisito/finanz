import { PageHeader } from '../components/ui'
import { AccountsSection } from './settings/AccountsSection'
import { BackupSection } from './settings/BackupSection'
import { CategoriesSection } from './settings/CategoriesSection'

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Configuración" subtitle="Tus cuentas, tus categorías y tus respaldos." />
      <div className="space-y-6">
        <AccountsSection />
        <CategoriesSection />
        <BackupSection />
      </div>
    </>
  )
}
