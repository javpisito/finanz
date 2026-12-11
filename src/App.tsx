import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AppStateProvider } from './state/AppState'
import { DashboardPage } from './pages/DashboardPage'
import { TransactionsPage } from './pages/TransactionsPage'
import { SettingsPage } from './pages/SettingsPage'
import { PlaceholderPage } from './pages/PlaceholderPage'

export default function App() {
  return (
    <AppStateProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="movimientos" element={<TransactionsPage />} />
            <Route path="presupuestos" element={<PlaceholderPage title="Presupuestos" phase={3} />} />
            <Route path="metas" element={<PlaceholderPage title="Metas de ahorro" phase={3} />} />
            <Route path="reportes" element={<PlaceholderPage title="Reportes" phase={4} />} />
            <Route path="configuracion" element={<SettingsPage />} />
          </Route>
        </Routes>
      </HashRouter>
    </AppStateProvider>
  )
}
