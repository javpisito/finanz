import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check } from 'lucide-react'
import { useAppState } from '../state/AppState'
import { EXPO } from './ui'

// Tiempo a la vista: alcanza para leerlo y tocar "Deshacer"
const VISIBLE_MS = 6000

// Aviso corto después de guardar. En el celular sale encima de la barra de pestañas.
export function NoticeBar() {
  const { notice, hideNotice } = useAppState()

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(hideNotice, VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [notice, hideNotice])

  return (
    <div
      role="status"
      className="pointer-events-none absolute inset-x-0 bottom-6 z-40 flex justify-center px-4 max-lg:bottom-[calc(max(env(safe-area-inset-bottom)-10px,12px)+76px)]"
    >
      <AnimatePresence mode="wait">
        {notice && (
          <motion.div
            key={notice.id}
            className="pointer-events-auto flex min-h-12 max-w-full items-center gap-2.5 liquid rounded-full py-1.5 pl-4 pr-1.5 text-[14px] font-semibold [--glass-blur:18px]"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.3, ease: EXPO }}
          >
            {!notice.isError && <Check size={18} strokeWidth={2.4} className="shrink-0 text-income" aria-hidden="true" />}
            <span className={`min-w-0 tabular-nums ${notice.undo ? '' : 'pr-3'} ${notice.isError ? 'text-danger' : ''}`}>{notice.text}</span>
            {notice.undo && (
              <button
                type="button"
                onClick={() => {
                  hideNotice()
                  notice.undo?.()
                }}
                className="h-11 shrink-0 rounded-full px-3.5 text-link transition-colors hover:bg-well lg:h-9"
              >
                Deshacer
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
