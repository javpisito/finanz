import { NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { AddOption } from '../lib/addMenu'
import { SECTIONS, sectionFor } from '../lib/routes'
import { AddMenu } from './AddMenu'
import { EXPO } from './ui'

// Barra de pestañas "Liquid Glass": cápsula de vidrio con las 4 secciones.
// En el PC va arriba (ícono y texto en fila); en el iPhone flota abajo con el botón + al lado.

export function DesktopTabs() {
  const active = sectionFor(useLocation().pathname)
  return (
    <nav aria-label="Secciones" className="justify-self-center liquid rounded-full p-1">
      <ul className="relative flex gap-0.5">
        {SECTIONS.map(({ to, label, Icon, end }) => {
          const on = active === to
          return (
            <li key={to} className="relative">
              {on && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-full [background:var(--cb-accent)] shadow-accent dark:bg-white/15 dark:[background:rgba(255,255,255,0.13)] dark:shadow-none"
                  transition={{ duration: 0.5, ease: EXPO }}
                  aria-hidden="true"
                />
              )}
              <NavLink
                to={to}
                end={end}
                aria-current={on ? 'page' : undefined}
                className={`relative z-[1] flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-[13.5px] font-semibold transition-colors ${
                  on ? 'text-white' : 'text-muted hover:text-fg'
                }`}
              >
                <Icon size={18} strokeWidth={2} aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function PhoneTabBar({
  addOpen,
  onAddOpenChange,
  onAdd,
}: {
  addOpen: boolean
  onAddOpenChange: (open: boolean) => void
  onAdd: (option: AddOption) => void
}) {
  const active = sectionFor(useLocation().pathname)
  return (
    <>
      {/* Con el menú del + abierto, el resto de la pantalla se difumina y al tocarlo se cierra */}
      <AnimatePresence>
        {addOpen && (
          <motion.div
            className="absolute inset-0 z-30 bg-page/55 backdrop-blur-[10px] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => onAddOpenChange(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>
      <div className="pointer-events-none absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom)-10px,12px)] z-40 flex justify-center gap-2.5 px-3 lg:hidden">
        <nav
          aria-label="Secciones"
          inert={addOpen}
          className={`${addOpen ? 'opacity-35' : 'pointer-events-auto'} transition-opacity flex h-16 min-w-0 max-w-[380px] flex-1 items-center rounded-[32px] liquid px-1 [--cb-liquid-bg:var(--cb-bar-bg)] [--glass-blur:20px]`}
        >
          {SECTIONS.map(({ to, label, Icon, end }) => {
            const on = active === to
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                aria-current={on ? 'page' : undefined}
                className={`relative flex min-w-0 flex-1 flex-col items-center gap-[3px] rounded-[26px] py-[7px] text-[11px] font-semibold ${
                  on ? 'text-white' : 'text-muted'
                }`}
              >
                {on && (
                  <motion.span
                    layoutId="phone-tab-pill"
                    className="absolute inset-0 rounded-[26px] [background:var(--cb-accent)] shadow-[0_6px_14px_rgba(38,99,235,0.35)] dark:[background:rgba(255,255,255,0.13)] dark:shadow-none"
                    transition={{ duration: 0.45, ease: EXPO }}
                    aria-hidden="true"
                  />
                )}
                <Icon size={22} strokeWidth={2} className="relative" aria-hidden="true" />
                <span className="relative max-w-full truncate">{label}</span>
              </NavLink>
            )
          })}
        </nav>
        <AddMenu open={addOpen} onOpenChange={onAddOpenChange} onChoose={onAdd} />
      </div>
    </>
  )
}
