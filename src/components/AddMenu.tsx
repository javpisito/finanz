import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, HandCoins, Plus, type LucideIcon } from 'lucide-react'
import { releaseAction, type AddOption } from '../lib/addMenu'

// De arriba hacia abajo: lo más usado queda más cerca del pulgar
const OPTIONS: { id: AddOption; label: string; hint: string; Icon: LucideIcon; tile: string }[] = [
  { id: 'debt', label: 'Deuda', hint: 'Debes o te deben', Icon: HandCoins, tile: 'bg-[#7c3aed] text-white' },
  { id: 'transfer', label: 'Entre cuentas', hint: 'Pasar plata', Icon: ArrowLeftRight, tile: 'bg-[#64748b] text-white' },
  { id: 'income', label: 'Ingreso', hint: 'Te entró plata', Icon: ArrowDownLeft, tile: 'bg-[#0f8a45] text-white' },
  { id: 'expense', label: 'Gasto', hint: 'Pagaste algo', Icon: ArrowUpRight, tile: 'bg-[#c2410c] text-white' },
]

// Botón + del celular: al presionarlo salen las opciones; se toca una, o se desliza hasta ella y se suelta.
export function AddMenu({
  open,
  onOpenChange,
  onChoose,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onChoose: (option: AddOption) => void
}) {
  const [hot, setHot] = useState<AddOption | null>(null)
  const press = useRef<{ wasOpen: boolean } | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const calm = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  const optionAt = (e: PointerEvent) =>
    (document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-add]')?.dataset.add as AddOption | undefined) ?? null

  function choose(option: AddOption) {
    onOpenChange(false)
    onChoose(option)
  }

  function release(e: PointerEvent) {
    if (!press.current) return
    const { wasOpen } = press.current
    press.current = null
    setHot(null)
    const option = optionAt(e)
    const under = document.elementFromPoint(e.clientX, e.clientY)
    const action = releaseAction({ option, onButton: Boolean(under && buttonRef.current?.contains(under)), wasOpen })
    if (action === 'choose' && option) choose(option)
    else if (action === 'close') onOpenChange(false)
  }

  return (
    <div className="pointer-events-auto relative shrink-0">
      <AnimatePresence>
        {open && (
          <ul id="add-menu" aria-label="Qué quieres registrar" className="absolute bottom-[calc(100%+14px)] right-0 grid justify-items-end gap-2.5">
            {OPTIONS.map(({ id, label, hint, Icon, tile }, i) => (
              <motion.li
                key={id}
                initial={calm ? { opacity: 0 } : { opacity: 0, y: 28 + (OPTIONS.length - 1 - i) * 26, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, scale: hot === id ? 1.06 : 1 }}
                exit={{ opacity: 0, y: calm ? 0 : 18, scale: calm ? 1 : 0.85, transition: { duration: 0.14 } }}
                transition={{ type: 'spring', stiffness: 460, damping: 30, delay: hot ? 0 : (OPTIONS.length - 1 - i) * 0.035 }}
                style={{ originX: 1 }}
              >
                <button
                  type="button"
                  data-add={id}
                  onClick={() => choose(id)}
                  className={`flex h-16 items-center gap-3 whitespace-nowrap rounded-full pl-5 pr-1 text-right transition-colors ${
                    hot === id ? 'bg-ink text-on-ink shadow-pop' : 'liquid text-fg'
                  }`}
                >
                  <span className="leading-tight">
                    <b className="block text-[16px] font-semibold">{label}</b>
                    <small className="block text-[12.5px] opacity-70">{hint}</small>
                  </span>
                  <span className={`grid h-14 w-14 place-items-center rounded-full ${tile}`}>
                    <Icon size={24} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </AnimatePresence>

      <button
        ref={buttonRef}
        type="button"
        aria-label={open ? 'Cerrar' : 'Registrar un gasto, un ingreso, plata entre cuentas o una deuda'}
        aria-expanded={open}
        aria-controls="add-menu"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          press.current = { wasOpen: open }
          onOpenChange(true)
        }}
        onPointerMove={(e) => {
          if (press.current) setHot(optionAt(e))
        }}
        onPointerUp={release}
        onPointerCancel={() => {
          press.current = null
          setHot(null)
          onOpenChange(false)
        }}
        // Con teclado o lector de pantalla no hay gesto (detail = 0): abre y cierra normal
        onClick={(e) => {
          if (e.detail === 0) onOpenChange(!open)
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="liquid-rim relative grid h-16 w-16 touch-none select-none place-items-center rounded-full text-on-accent shadow-accent [-webkit-touch-callout:none] [background:var(--cb-accent)] active:scale-95"
      >
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ type: 'spring', stiffness: 420, damping: 24 }}>
          <Plus size={28} strokeWidth={2.2} aria-hidden="true" />
        </motion.span>
      </button>
    </div>
  )
}
