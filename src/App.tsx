import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AppStateProvider } from './state/AppState'
import { LEGACY_REDIRECTS } from './lib/routes'
import { DashboardPage } from './pages/DashboardPage'
import { TransactionsPage } from './pages/TransactionsPage'
import { BudgetsPage } from './pages/BudgetsPage'
import { GoalsPage } from './pages/GoalsPage'
import { DebtsPage } from './pages/DebtsPage'
import { PlanPage } from './pages/PlanPage'
import { AccountsPage } from './pages/AccountsPage'
import { SettingsSubpage } from './pages/accounts/SettingsSubpage'
import { CategoriesSection } from './pages/settings/CategoriesSection'
import { BackupSection } from './pages/settings/BackupSection'

// Las gráficas pesan casi la mitad de la app: se cargan al entrar a Reportes, no al abrir
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))

export default function App() {
  return (
    <AppStateProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="movimientos" element={<TransactionsPage />} />
            <Route path="plan" element={<PlanPage />}>
              <Route index element={<Navigate to="presupuesto" replace />} />
              <Route path="presupuesto" element={<BudgetsPage />} />
              <Route path="metas" element={<GoalsPage />} />
              <Route path="deudas" element={<DebtsPage />} />
            </Route>
            <Route path="cuentas" element={<AccountsPage />} />
            <Route
              path="cuentas/categorias"
              element={
                <SettingsSubpage title="Categorías">
                  <CategoriesSection />
                </SettingsSubpage>
              }
            />
            <Route
              path="cuentas/reportes"
              element={
                <SettingsSubpage title="Reportes">
                  <Suspense fallback={null}>
                    <ReportsPage />
                  </Suspense>
                </SettingsSubpage>
              }
            />
            <Route
              path="cuentas/respaldo"
              element={
                <SettingsSubpage title="Respaldo">
                  <BackupSection />
                </SettingsSubpage>
              }
            />
            {Object.entries(LEGACY_REDIRECTS).map(([from, to]) => (
              <Route key={from} path={from.slice(1)} element={<Navigate to={to} replace />} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </AppStateProvider>
  )
}
