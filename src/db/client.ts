import Database from '@tauri-apps/plugin-sql'

// Interfaz mínima de la base que usan los repositorios (permite probarlos con otro motor SQLite)
export interface Db {
  select<T>(query: string, params?: unknown[]): Promise<T>
  execute(query: string, params?: unknown[]): Promise<{ rowsAffected: number; lastInsertId?: number }>
}

// Conexión única a la base local. Al cargarla, el plugin aplica las migraciones pendientes.
let dbPromise: Promise<Db> | null = null

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = Database.load('sqlite:finanzas.db').catch((error) => {
      // Si falla, se permite reintentar en la siguiente llamada
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

// Hora local en formato 'YYYY-MM-DD HH:MM:SS', igual al que usa la migración
export function nowLocal(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
