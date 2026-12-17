import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { PageHeader, SectionLabel } from '../components/ui'
import { listCategories } from '../db/categories'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import { AccountsSection } from './settings/AccountsSection'

// Cuentas: tus cuentas y los ajustes (categorías, apariencia, reportes y respaldo)
export function AccountsPage() {
  const { theme, setTheme, dataVersion } = useAppState()
  const { data: categories } = useAsync(() => listCategories(), [dataVersion])
  const row = 'flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[15px] font-semibold'
  return (
    <>
      <PageHeader title="Cuentas" />
      <div className="space-y-6">
        <AccountsSection />
        <section>
          <SectionLabel>Ajustes</SectionLabel>
          <div className="pane divide-y divide-line overflow-hidden">
            <Link to="/cuentas/categorias" className={row}>
              Categorías
              <span className="flex items-center gap-1 font-normal text-muted">
                {categories?.length ?? ''} <ChevronRight size={18} className="text-faint" aria-hidden="true" />
              </span>
            </Link>
            <button type="button" className={row} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              Apariencia <span className="text-muted">{theme === 'dark' ? 'Oscuro' : 'Claro'}</span>
            </button>
            <Link to="/cuentas/reportes" className={row}>
              Reportes <ChevronRight size={18} className="text-faint" aria-hidden="true" />
            </Link>
            <Link to="/cuentas/respaldo" className={row}>
              Respaldo <ChevronRight size={18} className="text-faint" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </>
  )
}
