import { ask } from '@tauri-apps/plugin-dialog'

// Confirmación nativa de Windows con botones en español
export function confirmAction(message: string, title = 'Confirmar'): Promise<boolean> {
  return ask(message, { title, kind: 'warning', okLabel: 'Sí, continuar', cancelLabel: 'Cancelar' })
}
