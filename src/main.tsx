import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/urbanist'
import './index.css'
import App from './App.tsx'
import { applyTheme, getTheme } from './lib/prefs'

// Aplicar el tema antes de pintar para evitar un destello claro en modo oscuro
applyTheme(getTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
