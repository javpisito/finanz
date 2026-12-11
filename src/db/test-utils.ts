// Solo para pruebas: una base SQLite en memoria (node:sqlite) con la misma migración que usa la app.
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import type { Db } from './client'

const MIGRATION = readFileSync(new URL('../../src-tauri/migrations/0001_init.sql', import.meta.url), 'utf8')

// tauri-plugin-sql usa parámetros $1, $2…; en SQLite el equivalente posicional es ?1, ?2…
const toNumbered = (sql: string) => sql.replace(/\$(\d+)/g, '?$1')

export function createTestDb(): Db {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec('PRAGMA foreign_keys = ON')
  sqlite.exec(MIGRATION)
  return {
    async select<T>(query: string, params: unknown[] = []) {
      return sqlite.prepare(toNumbered(query)).all(...(params as never[])).map((r) => ({ ...r })) as T
    },
    async execute(query: string, params: unknown[] = []) {
      const r = sqlite.prepare(toNumbered(query)).run(...(params as never[]))
      return { rowsAffected: Number(r.changes), lastInsertId: Number(r.lastInsertRowid) }
    },
  }
}
