import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { SECTIONS, sectionFor } from '../lib/routes'
import { EXPO } from './ui'

// Barra de pestañas "Liquid Glass": cápsula de vidrio con las 4 secciones.
// En el PC va arriba (ícono y texto en fila); en el iPhone flota abajo con el botón + al lado.

export function DesktopTabs() {
  const active = sectionFor(useLocation().pathname)
  return (
    <nav aria-label="Secciones" className="justify-self-center rounded-full bg-glass p-1 shadow-[inset_0_0_0_1px_var(--cb-rim)] backdrop-blur-2xl">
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

export function PhoneTabBar({ onAdd }: { onAdd: () => void }) {
  const active = sectionFor(useLocation().pathname)
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-40 flex justify-center gap-2.5 px-3 lg:hidden">
      <nav
        aria-label="Secciones"
        className="pointer-events-auto flex h-16 min-w-0 max-w-[290px] flex-1 items-center rounded-[32px] bg-glass px-1 shadow-[inset_0_0_0_1px_var(--cb-rim),0_16px_36px_rgba(46,89,178,0.2)] backdrop-blur-2xl dark:shadow-[inset_0_0_0_1px_var(--cb-rim)]"
      >
        {SECTIONS.map(({ to, label, Icon, end }) => {
          const on = active === to
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              aria-current={on ? 'page' : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center gap-[3px] rounded-[26px] py-[7px] text-[10px] font-semibold ${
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
      <button
        type="button"
        onClick={onAdd}
        aria-label="Registrar un gasto, ingreso o movimiento entre cuentas"
        className="pointer-events-auto grid h-16 w-16 shrink-0 place-items-center rounded-full text-on-accent shadow-accent [background:var(--cb-accent)] active:scale-95"
      >
        <Plus size={28} strokeWidth={2.2} />
      </button>
    </div>
  )
}
