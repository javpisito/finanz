import {
  ArrowLeftRight,
  Banknote,
  Bike,
  Briefcase,
  CirclePlus,
  CreditCard,
  Gamepad2,
  GraduationCap,
  HandCoins,
  Heart,
  House,
  Landmark,
  Laptop,
  Package,
  Repeat,
  Shirt,
  Smartphone,
  Utensils,
  type LucideIcon,
} from 'lucide-react'

// Cómo se ve cada categoría: el emoji guardado en la base se cambia por un ícono con color.
// Si la persona cambió el color de una categoría del seed, se respeta su color.

export interface Visual {
  Icon: LucideIcon | null
  emoji: string | null
  color: string
}

interface SeedVisual {
  seedColor: string
  Icon: LucideIcon
  dark: string
  light: string
}

// Emoji (sin el selector de variación) → color original del seed, ícono y paleta de Figma
const SEED: Record<string, SeedVisual> = {
  '💼': { seedColor: '#16a34a', Icon: Briefcase, dark: '#4ade80', light: '#12a150' },
  '💻': { seedColor: '#0d9488', Icon: Laptop, dark: '#34d399', light: '#047857' },
  '➕': { seedColor: '#65a30d', Icon: CirclePlus, dark: '#86efac', light: '#15803d' },
  '🍽': { seedColor: '#ea580c', Icon: Utensils, dark: '#ffa05c', light: '#c2410c' },
  '🏍': { seedColor: '#2563eb', Icon: Bike, dark: '#7fb6ff', light: '#2f6bff' },
  '🏠': { seedColor: '#9333ea', Icon: House, dark: '#c4a1ff', light: '#7c3aed' },
  '📱': { seedColor: '#0891b2', Icon: Smartphone, dark: '#5ed3d3', light: '#0fa3a3' },
  '🔁': { seedColor: '#db2777', Icon: Repeat, dark: '#f78fb3', light: '#db2777' },
  '🎓': { seedColor: '#4f46e5', Icon: GraduationCap, dark: '#facc15', light: '#b45309' },
  '🩺': { seedColor: '#dc2626', Icon: Heart, dark: '#4ade80', light: '#12a150' },
  '🎮': { seedColor: '#ca8a04', Icon: Gamepad2, dark: '#a3e635', light: '#4d7c0f' },
  '👕': { seedColor: '#c026d3', Icon: Shirt, dark: '#e879f9', light: '#a21caf' },
  '📦': { seedColor: '#64748b', Icon: Package, dark: '#a1a1aa', light: '#52525b' },
  '💳': { seedColor: '#475569', Icon: CreditCard, dark: '#94a3b8', light: '#475569' },
  '🤝': { seedColor: '#0f766e', Icon: HandCoins, dark: '#5eead4', light: '#0f766e' },
}

const FALLBACK_COLOR = '#8e8e93'

const clean = (emoji: string) => emoji.replace(/\uFE0F/g, '').trim()

export function categoryVisual(
  c: { icon: string | null; color: string | null; kind: 'income' | 'expense' },
  dark: boolean,
): Visual {
  const seed = c.icon ? SEED[clean(c.icon)] : undefined
  if (seed) {
    const untouched = !c.color || c.color.toLowerCase() === seed.seedColor
    return { Icon: seed.Icon, emoji: null, color: untouched ? (dark ? seed.dark : seed.light) : c.color! }
  }
  return { Icon: null, emoji: c.icon || '•', color: c.color ?? FALLBACK_COLOR }
}

const ACCOUNTS: Record<'bank' | 'wallet' | 'cash', { Icon: LucideIcon; dark: string; light: string }> = {
  bank: { Icon: Landmark, dark: '#7fb6ff', light: '#2f6bff' },
  wallet: { Icon: Smartphone, dark: '#c4a1ff', light: '#7c3aed' },
  cash: { Icon: Banknote, dark: '#4ade80', light: '#12a150' },
}

export function accountVisual(type: 'bank' | 'wallet' | 'cash', dark: boolean): { Icon: LucideIcon; color: string } {
  const a = ACCOUNTS[type] ?? ACCOUNTS.bank
  return { Icon: a.Icon, color: dark ? a.dark : a.light }
}

// Las transferencias entre cuentas van en gris
export function transferVisual(): Visual {
  return { Icon: ArrowLeftRight, emoji: null, color: FALLBACK_COLOR }
}
