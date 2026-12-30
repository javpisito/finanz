import type { TransactionKind } from '../types'

// Lo que se puede registrar desde el botón +
export type AddOption = TransactionKind | 'debt'

// Qué pasa al soltar el dedo. El menú se abre apenas se presiona el +, así que hay dos formas de usarlo:
// tocar y después elegir, o deslizar hasta la opción y soltar (un solo gesto).
export function releaseAction({
  option,
  onButton,
  wasOpen,
}: {
  option: AddOption | null
  onButton: boolean
  wasOpen: boolean
}): 'choose' | 'stay' | 'close' {
  if (option) return 'choose'
  return onButton && !wasOpen ? 'stay' : 'close'
}
