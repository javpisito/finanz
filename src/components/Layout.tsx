import { useEffect } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { motion } from 'motion/react'
import { useAppState } from '../state/AppState'
import { PlusIcon } from './Icons'
import { DesktopTabs, PhoneTabBar } from './TabBar'
import { TransactionModal } from './TransactionModal'
import { EXPO } from './ui'

function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  )
}

export function Layout() {
  const { openNewTransaction } = useAppState()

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
    <div className="relative isolate flex h-full flex-col overflow-hidden">
      {/* Fondo: resplandores de color y, en modo claro, orbes con brillo. Nunca reciben clics. */}
      <div className="glow pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <i />
        <i />
        <i />
        <span className="orb right-[-95px] top-[130px] h-[150px] w-[150px] max-lg:right-[-60px] max-lg:top-[-30px]" />
        <span className="orb green bottom-[-70px] left-[-60px] h-[170px] w-[170px]" />
      </div>

      {/* PC: nombre, las 4 secciones y el botón para registrar */}
      <motion.header
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-5 px-8 pb-4 pt-5 max-lg:hidden"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EXPO }}
      >
        <NavLink to="/" className="inline-flex items-center gap-2.5 justify-self-start" aria-label="Finanz: inicio">
          <span className="grid h-10 w-10 place-items-center rounded-[13px] text-on-accent shadow-accent [background:var(--cb-accent)]">
            <Logo />
          </span>
          <b className="text-[18px] font-bold tracking-[-0.02em]">Finanz</b>
        </NavLink>

        <DesktopTabs />

        <button
          type="button"
          onClick={openNewTransaction}
          className="inline-flex h-11 items-center gap-2 justify-self-end rounded-full pl-4 pr-2 text-[13.5px] font-semibold text-on-accent shadow-accent transition-[filter] [background:var(--cb-accent)] hover:brightness-105"
          title="Registrar un gasto, ingreso o movimiento entre cuentas"
        >
          <PlusIcon /> Registrar
          <kbd className="rounded-full bg-white/20 px-2 py-1 font-sans text-[11px] dark:bg-black/10">Ctrl+N</kbd>
        </button>
      </motion.header>

      <main className="scroll-thin min-w-0 flex-1 overflow-y-auto px-8 pb-10 max-lg:px-5 max-lg:pb-[calc(env(safe-area-inset-bottom)+104px)] max-lg:pt-[calc(env(safe-area-inset-top)+14px)]">
        <div className="mx-auto max-w-6xl pt-3 max-lg:pt-0">
          <Outlet />
        </div>
      </main>

      {/* iPhone: barra flotante con las 4 secciones y el + */}
      <PhoneTabBar onAdd={openNewTransaction} />

      <TransactionModal />
    </div>
  )
}
