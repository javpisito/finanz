// Solo para pruebas: una base SQLite en memoria (node:sqlite) con la misma migración que usa la app.
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import type { Db } from './client'

// Todas las migraciones, en orden, igual que en src-tauri/src/lib.rs
const MIGRATIONS = ['0001_init.sql', '0002_debts.sql', '0003_generic_salary.sql', '0004_recurring_incomes.sql'].map((f) =>
  readFileSync(new URL(`../../src-tauri/migrations/${f}`, import.meta.url), 'utf8'),
)

// tauri-plugin-sql usa parámetros $1, $2…; en SQLite el equivalente posicional es ?1, ?2…
const toNumbered = (sql: string) => sql.replace(/\$(\d+)/g, '?$1')

export function createTestDb(): Db {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec('PRAGMA foreign_keys = ON')
  for (const m of MIGRATIONS) sqlite.exec(m)
  return {
    async select<T>(query: string, params: unknown[] = []) {
      return sqlite.prepare(toNumbered(query)).all(...(params as never[])).map((r) => ({ ...r })) as T
    },
    async execute(query: string, params: unknown[] = []) {
      // Varias órdenes en un solo texto (como el restaurar respaldo): el plugin las corre todas
      if (params.length === 0 && /;\s*\S/.test(query)) {
        sqlite.exec(query)
        return { rowsAffected: 0 }
      }
      const r = sqlite.prepare(toNumbered(query)).run(...(params as never[]))
      return { rowsAffected: Number(r.changes), lastInsertId: Number(r.lastInsertRowid) }
    },
  }
}
