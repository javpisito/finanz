import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { applyTheme, getTheme, type Theme } from '../lib/prefs'
import { useAppState } from '../state/AppState'
import {
  BudgetIcon,
  GoalIcon,
  HomeIcon,
  ListIcon,
  MoonIcon,
  PlusIcon,
  ReportIcon,
  SettingsIcon,
  SunIcon,
} from './Icons'
import { TransactionModal } from './TransactionModal'

const NAV = [
  { to: '/', label: 'Inicio', icon: HomeIcon, end: true },
  { to: '/movimientos', label: 'Movimientos', icon: ListIcon },
  { to: '/presupuestos', label: 'Presupuestos', icon: BudgetIcon },
  { to: '/metas', label: 'Metas de ahorro', icon: GoalIcon },
  { to: '/reportes', label: 'Reportes', icon: ReportIcon },
  { to: '/configuracion', label: 'Configuración', icon: SettingsIcon },
]

export function Layout() {
  const { openNewTransaction } = useAppState()
  const [theme, setTheme] = useState<Theme>(getTheme)

  useEffect(() => applyTheme(theme), [theme])

  // Ctrl+N abre el registro rápido desde cualquier pantalla (y evita que el WebView abra otra ventana)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        openNewTransaction()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openNewTransaction])

  return (
    <div className="flex h-full">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="px-5 py-5">
          <p className="text-lg font-semibold tracking-tight">Mis Finanzas</p>
        </div>

        <div className="px-3">
          <button
            type="button"
            onClick={openNewTransaction}
            className="flex w-full items-center justify-between rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <span className="flex items-center gap-2">
              <PlusIcon /> Registrar
            </span>
            <kbd className="rounded bg-indigo-500/60 px-1.5 py-0.5 font-sans text-[11px]">Ctrl+N</kbd>
          </button>
        </div>

        <nav className="mt-4 flex-1 space-y-0.5 px-3">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-slate-100 font-medium text-slate-900 dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`
              }
            >
              <Icon /> {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/60"
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-8 py-8">
          <Outlet />
        </div>
      </main>

      <TransactionModal />
    </div>
  )
}
