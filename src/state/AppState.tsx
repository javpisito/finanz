import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyTheme, getTheme, type Theme } from '../lib/prefs'
import type { TransactionKind, TransactionRow } from '../types'

// Estado global mínimo: una versión de datos (para recargar pantallas tras guardar)
// el control del modal de movimiento (registro rápido o edición) y el tema claro u oscuro.

// Aviso corto en pantalla, con una acción opcional para deshacer
interface Notice {
  id: number
  text: string
  undo?: () => void
  isError?: boolean
}

interface AppState {
  dataVersion: number
  refreshData: () => void
  transactionModal: { open: boolean; editing: TransactionRow | null; kind: TransactionKind }
  openNewTransaction: () => void
  /** Abre el registro ya puesto en gasto, ingreso o entre cuentas */
  openNewOfKind: (kind: TransactionKind) => void
  openEditTransaction: (t: TransactionRow) => void
  closeTransactionModal: () => void
  notice: Notice | null
  showNotice: (notice: Omit<Notice, 'id'>) => void
  hideNotice: () => void
  theme: Theme
  setTheme: (theme: Theme) => void
}

const AppStateContext = createContext<AppState | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [dataVersion, setDataVersion] = useState(0)
  const [transactionModal, setTransactionModal] = useState<AppState['transactionModal']>({
    open: false,
    editing: null,
    kind: 'expense',
  })

  const [notice, setNotice] = useState<Notice | null>(null)
  const showNotice = useCallback((n: Omit<Notice, 'id'>) => setNotice({ ...n, id: Date.now() }), [])
  const hideNotice = useCallback(() => setNotice(null), [])

  const [theme, setTheme] = useState<Theme>(getTheme)
  useEffect(() => applyTheme(theme), [theme])

  const refreshData = useCallback(() => setDataVersion((v) => v + 1), [])
  // Al abrir otro movimiento se quita el aviso: "Deshacer" ya no sería claro
  const openNewOfKind = useCallback((kind: TransactionKind) => {
    setNotice(null)
    setTransactionModal({ open: true, editing: null, kind })
  }, [])
  const openNewTransaction = useCallback(() => openNewOfKind('expense'), [openNewOfKind])
  const openEditTransaction = useCallback((t: TransactionRow) => {
    setNotice(null)
    setTransactionModal({ open: true, editing: t, kind: t.kind })
  }, [])
  const closeTransactionModal = useCallback(() => setTransactionModal({ open: false, editing: null, kind: 'expense' }), [])

  const value = useMemo(
    () => ({
      dataVersion,
      refreshData,
      transactionModal,
      openNewTransaction,
      openNewOfKind,
      openEditTransaction,
      closeTransactionModal,
      notice,
      showNotice,
      hideNotice,
      theme,
      setTheme,
    }),
    [dataVersion, refreshData, transactionModal, openNewTransaction, openNewOfKind, openEditTransaction, closeTransactionModal, notice, showNotice, hideNotice, theme],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState debe usarse dentro de AppStateProvider')
  return ctx
}
