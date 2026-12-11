// Preferencias de la interfaz guardadas en el navegador interno (no son datos financieros)

const LAST_ACCOUNT_KEY = 'misfinanzas.lastAccountId'
const THEME_KEY = 'misfinanzas.theme'

export type Theme = 'light' | 'dark'

export function getLastAccountId(): number | null {
  const value = Number(localStorage.getItem(LAST_ACCOUNT_KEY))
  return Number.isInteger(value) && value > 0 ? value : null
}

export function setLastAccountId(id: number): void {
  localStorage.setItem(LAST_ACCOUNT_KEY, String(id))
}

export function getTheme(): Theme {
  const saved = localStorage.getItem(THEME_KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  localStorage.setItem(THEME_KEY, theme)
}
