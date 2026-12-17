import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyTheme, getTheme, type Theme } from '../lib/prefs'
import type { TransactionRow } from '../types'

// Estado global mínimo: una versión de datos (para recargar pantallas tras guardar)
// el control del modal de movimiento (registro rápido o edición) y el tema claro u oscuro.

interface AppState {
  dataVersion: number
  refreshData: () => void
  transactionModal: { open: boolean; editing: TransactionRow | null }
  openNewTransaction: () => void
  openEditTransaction: (t: TransactionRow) => void
  closeTransactionModal: () => void
  theme: Theme
  setTheme: (theme: Theme) => void
}

const AppStateContext = createContext<AppState | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [dataVersion, setDataVersion] = useState(0)
  const [transactionModal, setTransactionModal] = useState<AppState['transactionModal']>({
    open: false,
    editing: null,
  })

  const [theme, setTheme] = useState<Theme>(getTheme)
  useEffect(() => applyTheme(theme), [theme])

  const refreshData = useCallback(() => setDataVersion((v) => v + 1), [])
  const openNewTransaction = useCallback(() => setTransactionModal({ open: true, editing: null }), [])
  const openEditTransaction = useCallback((t: TransactionRow) => setTransactionModal({ open: true, editing: t }), [])
  const closeTransactionModal = useCallback(() => setTransactionModal({ open: false, editing: null }), [])

  const value = useMemo(
    () => ({
      dataVersion,
      refreshData,
      transactionModal,
      openNewTransaction,
      openEditTransaction,
      closeTransactionModal,
      theme,
      setTheme,
    }),
    [dataVersion, refreshData, transactionModal, openNewTransaction, openEditTransaction, closeTransactionModal, theme],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState debe usarse dentro de AppStateProvider')
  return ctx
}
