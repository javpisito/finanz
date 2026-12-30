import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { PageHeader } from '../../components/ui'

// Pantalla interna de Cuentas › Ajustes: flecha para volver, título y contenido
export function SettingsSubpage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Link
        to="/cuentas"
        className="mb-2 inline-flex max-lg:-ml-2 max-lg:mb-0 max-lg:min-h-10 max-lg:pr-3 items-center gap-1 text-[15px] font-semibold text-link transition-opacity hover:opacity-75"
      >
        <ChevronLeft size={20} aria-hidden="true" /> Cuentas
      </Link>
      <PageHeader title={title} />
      {children}
    </>
  )
}
