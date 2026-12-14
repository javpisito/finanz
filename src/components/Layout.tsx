import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { applyTheme, getTheme, type Theme } from '../lib/prefs'
import { useAppState } from '../state/AppState'
import { BudgetIcon, DebtIcon, GoalIcon, HomeIcon, ListIcon, MoonIcon, MoreIcon, PlusIcon, ReportIcon, SettingsIcon, SunIcon } from './Icons'
import { TransactionModal } from './TransactionModal'
import { EXPO, Modal } from './ui'

// Las cinco secciones del día a día van arriba; Configuración y el tema, en el dock de la izquierda
const TABS = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/movimientos', label: 'Movimientos' },
  { to: '/presupuestos', label: 'Presupuestos' },
  { to: '/metas', label: 'Metas' },
  { to: '/deudas', label: 'Deudas' },
  { to: '/reportes', label: 'Reportes' },
]

// En el celular: barra de abajo con lo del día a día; el resto va en "Más"
const PHONE_TABS = [
  { to: '/', label: 'Inicio', end: true, Icon: HomeIcon },
  { to: '/movimientos', label: 'Movimientos', Icon: ListIcon },
  { to: '/deudas', label: 'Deudas', Icon: DebtIcon },
]
const MORE_LINKS = [
  { to: '/presupuestos', label: 'Presupuestos', Icon: BudgetIcon },
  { to: '/metas', label: 'Metas de ahorro', Icon: GoalIcon },
  { to: '/reportes', label: 'Reportes', Icon: ReportIcon },
  { to: '/configuracion', label: 'Configuración', Icon: SettingsIcon },
]

function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  )
}

export function Layout() {
  const { openNewTransaction } = useAppState()
  const [theme, setTheme] = useState<Theme>(getTheme)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [moreOpen, setMoreOpen] = useState(false)
  const inMore = MORE_LINKS.some((l) => pathname.startsWith(l.to))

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

  const dockBtn =
    'group relative grid h-11 w-11 place-items-center rounded-full opacity-75 transition-[opacity,background-color] hover:bg-white/15 hover:opacity-100 focus-visible:opacity-100 aria-[current=page]:bg-white/15 aria-[current=page]:opacity-100 dark:hover:bg-black/10 dark:aria-[current=page]:bg-black/10'
  const dockTip =
    'pointer-events-none absolute left-[calc(100%+14px)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[10px] bg-float px-2.5 py-1.5 text-[12.5px] font-semibold text-fg opacity-0 shadow-pop transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'

  return (
    <div className="relative isolate flex h-full flex-col overflow-hidden">
      <div className="mesh pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      {/* Dock: una píldora oscura en el borde izquierdo */}
      <div className="absolute bottom-0 left-5 top-0 z-40 flex items-center max-lg:hidden">
        <motion.nav
          aria-label="Herramientas"
          className="flex flex-col gap-1 rounded-full bg-ink p-2 text-on-ink shadow-[0_20px_40px_-18px_rgba(10,10,10,.5)]"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
        >
          <NavLink to="/configuracion" className={dockBtn} aria-label="Configuración">
            <SettingsIcon />
            <span className={dockTip}>Configuración</span>
          </NavLink>
          <span className="mx-2.5 my-1 h-px bg-white/15 dark:bg-black/15" aria-hidden="true" />
          <button
            type="button"
            className={dockBtn}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            <span className={dockTip}>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</span>
          </button>
        </motion.nav>
      </div>

      {/* Barra superior: nombre, secciones y el botón para registrar */}
      <motion.header
        className="grid grid-cols-[auto_1fr_auto] items-center gap-5 pb-4 pl-[104px] pr-7 pt-5 max-lg:hidden"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EXPO }}
      >
        <NavLink to="/" className="inline-flex items-center gap-2.5" aria-label="Mis Finanzas: inicio">
          <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-ink text-on-ink">
            <Logo />
          </span>
          <b className="text-[17px] font-bold tracking-[-0.02em]">Mis Finanzas</b>
        </NavLink>

        <nav aria-label="Secciones" className="justify-self-center rounded-full bg-pane p-1 shadow-[inset_0_0_0_1px_var(--cb-rim)]">
          <ul className="relative flex gap-0.5">
            {TABS.map((t) => {
              const active = t.end ? pathname === t.to : pathname.startsWith(t.to)
              return (
                <li key={t.to} className="relative">
                  {active && (
                    <motion.span
                      layoutId="tab-pill"
                      className="absolute inset-0 rounded-full bg-ink"
                      transition={{ duration: 0.5, ease: EXPO }}
                      aria-hidden="true"
                    />
                  )}
                  <NavLink
                    to={t.to}
                    end={t.end}
                    className={`relative z-[1] block whitespace-nowrap rounded-full px-4 py-2.5 text-[13.5px] font-semibold transition-colors ${
                      active ? 'text-on-ink' : 'text-muted hover:text-fg'
                    }`}
                  >
                    {t.label}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <button
          type="button"
          onClick={openNewTransaction}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-ink pl-4 pr-2 text-[13.5px] font-semibold text-on-ink transition-opacity hover:opacity-90"
          title="Registrar un gasto, ingreso o movimiento entre cuentas"
        >
          <PlusIcon /> Registrar
          <kbd className="rounded-full bg-white/15 px-2 py-1 font-sans text-[11px] dark:bg-black/10">Ctrl+N</kbd>
        </button>
      </motion.header>

      {/* Celular: barra superior corta (nombre y tema) */}
      <header className="flex items-center justify-between px-5 pb-2 pt-[calc(env(safe-area-inset-top)+10px)] lg:hidden">
        <NavLink to="/" className="inline-flex items-center gap-2" aria-label="Mis Finanzas: inicio">
          <span className="grid h-8 w-8 place-items-center rounded-[11px] bg-ink text-on-ink">
            <Logo />
          </span>
          <b className="text-[16px] font-bold tracking-[-0.02em]">Mis Finanzas</b>
        </NavLink>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full text-muted active:bg-well"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
      </header>

      <main className="scroll-thin min-w-0 flex-1 overflow-y-auto pb-10 pl-[104px] pr-7 max-lg:px-4 max-lg:pb-[calc(env(safe-area-inset-bottom)+96px)]">
        <div className="mx-auto max-w-6xl pt-3">
          <Outlet />
        </div>
      </main>

      {/* Celular: barra de pestañas abajo, con el botón de registrar en el centro */}
      <nav
        aria-label="Secciones"
        className="absolute inset-x-0 bottom-0 z-40 border-t border-line bg-float/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="grid grid-cols-5 items-end px-2 pt-1.5">
          {PHONE_TABS.slice(0, 2).map((t) => (
            <PhoneTab key={t.to} {...t} />
          ))}
          <li className="grid place-items-center pb-1">
            <button
              type="button"
              onClick={openNewTransaction}
              className="grid h-12 w-12 place-items-center rounded-full bg-ink text-on-ink shadow-[0_10px_24px_-10px_rgba(10,10,10,.6)] active:scale-95"
              aria-label="Registrar un gasto, ingreso o movimiento entre cuentas"
            >
              <PlusIcon size={22} />
            </button>
          </li>
          {PHONE_TABS.slice(2).map((t) => (
            <PhoneTab key={t.to} {...t} />
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={`flex w-full flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold ${inMore ? 'text-fg' : 'text-faint'}`}
            >
              <MoreIcon size={22} />
              Más
            </button>
          </li>
        </ul>
      </nav>

      <Modal title="Más" open={moreOpen} onClose={() => setMoreOpen(false)}>
        <ul className="-mx-2">
          {MORE_LINKS.map(({ to, label, Icon }) => (
            <li key={to}>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false)
                  navigate(to)
                }}
                className={`flex w-full items-center gap-3 rounded-[16px] px-3 py-3.5 text-left text-[15px] font-semibold active:bg-well ${
                  pathname.startsWith(to) ? 'bg-well' : ''
                }`}
              >
                <Icon size={20} className="text-muted" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <TransactionModal />
    </div>
  )
}

function PhoneTab({ to, label, end, Icon }: { to: string; label: string; end?: boolean; Icon: typeof HomeIcon }) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          `flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold ${isActive ? 'text-fg' : 'text-faint'}`
        }
      >
        <Icon size={22} />
        {label}
      </NavLink>
    </li>
  )
}
