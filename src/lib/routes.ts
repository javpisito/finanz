import { House, List, Target, Wallet, type LucideIcon } from 'lucide-react'

// Las 4 secciones de la app, iguales en el PC (arriba) y en el iPhone (barra de abajo)
export interface Section {
  to: string
  label: 'Inicio' | 'Movimientos' | 'Plan' | 'Cuentas'
  Icon: LucideIcon
  end?: boolean
}

export const SECTIONS: Section[] = [
  { to: '/', label: 'Inicio', Icon: House, end: true },
  { to: '/movimientos', label: 'Movimientos', Icon: List },
  { to: '/plan', label: 'Plan', Icon: Target },
  { to: '/cuentas', label: 'Cuentas', Icon: Wallet },
]

// Rutas de la versión anterior: siguen funcionando y llevan a su lugar nuevo
export const LEGACY_REDIRECTS: Record<string, string> = {
  '/presupuestos': '/plan/presupuesto',
  '/metas': '/plan/metas',
  '/deudas': '/plan/deudas',
  '/reportes': '/cuentas/reportes',
  '/configuracion': '/cuentas',
}

// Qué pestaña se marca para una ruta (las pantallas internas marcan su sección)
export function sectionFor(pathname: string): string {
  const match = SECTIONS.find((s) => s.to !== '/' && (pathname === s.to || pathname.startsWith(`${s.to}/`)))
  return match ? match.to : '/'
}
