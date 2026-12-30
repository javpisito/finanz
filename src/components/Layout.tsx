import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import type { AddOption } from '../lib/addMenu'
import { useIsDark } from '../lib/chartTheme'
import { useAppState } from '../state/AppState'
import { PlusIcon } from './Icons'
import { DebtFlow } from './DebtFlow'
import { NoticeBar } from './NoticeBar'
import { DesktopTabs, PhoneTabBar } from './TabBar'
import { TransactionModal } from './TransactionModal'
import { EXPO } from './ui'
import { GradientWave } from './ui/gradient-wave'

// Fondo de olas: el primer color es la base y los demás son las capas
const WAVE_LIGHT = ['#5cbdf8', '#ffffff', '#6cc4fa', '#ffffff', '#8fb8ff', '#ffffff']
const WAVE_DARK = ['#07080b', '#0d2b4a', '#07080b', '#123a66', '#07080b', '#15265c']

function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  )
}

export function Layout() {
  const { openNewTransaction, openNewOfKind, transactionModal, hideNotice } = useAppState()
  const [addOpen, setAddOpen] = useState(false)
  const [newDebt, setNewDebt] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const { pathname } = useLocation()

  // Cada pantalla empieza arriba, aunque la anterior se haya dejado a la mitad
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [pathname])
  const dark = useIsDark()

  function add(option: AddOption) {
    if (option === 'debt') setNewDebt(true)
    else openNewOfKind(option)
  }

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
      {/* Fondo de olas. Se detiene detrás de una ventana o del menú del +, donde va borroso, para cuidar la batería. */}
      <GradientWave
        className="-z-10"
        colors={dark ? WAVE_DARK : WAVE_LIGHT}
        isPlaying={!addOpen && !newDebt && !transactionModal.open}
      />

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

      {/* iPhone: al bajar, lo que pasa por detrás del reloj se difumina para que no se crucen los textos */}
      {scrolled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[calc(env(safe-area-inset-top)+10px)] bg-page/45 backdrop-blur-[12px] [mask-image:linear-gradient(#000_70%,transparent)] lg:hidden"
        />
      )}

      <main
        ref={mainRef}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 6)}
        className="scroll-thin min-w-0 flex-1 overflow-y-auto px-8 pb-10 max-lg:px-5 max-lg:pb-[calc(env(safe-area-inset-bottom)+92px)] max-lg:pt-[calc(env(safe-area-inset-top)+10px)]"
      >
        <div className="mx-auto max-w-6xl pt-3 max-lg:pt-0">
          <Outlet />
        </div>
      </main>

      {/* iPhone: barra flotante con las 4 secciones y el + */}
      <PhoneTabBar
        addOpen={addOpen}
        onAddOpenChange={(open) => {
          if (open) hideNotice()
          setAddOpen(open)
        }}
        onAdd={add}
      />

      <NoticeBar />
      <TransactionModal />
      {newDebt && <DebtFlow onClose={() => setNewDebt(false)} />}
    </div>
  )
}
