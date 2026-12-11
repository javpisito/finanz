import Database from '@tauri-apps/plugin-sql'

// Conexión única a la base local. Al cargarla, el plugin aplica las migraciones pendientes.
let dbPromise: Promise<Database> | null = null

export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load('sqlite:finanzas.db').catch((error) => {
      // Si falla, se permite reintentar en la siguiente llamada
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}
