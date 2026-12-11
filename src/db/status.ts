import { appDataDir, join } from '@tauri-apps/api/path'
import { getDb } from './client'
import type { DbStatus } from '../types'

// Resumen para verificar que la base existe y que el seed se aplicó.
export async function getDbStatus(): Promise<DbStatus> {
  const db = await getDb()
  const [row] = await db.select<Omit<DbStatus, 'path'>[]>(
    `SELECT
       (SELECT COUNT(*) FROM accounts)   AS accounts,
       (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM goals)      AS goals`,
  )
  return { ...row, path: await getDbPath() }
}

export async function getDbPath(): Promise<string> {
  return join(await appDataDir(), 'finanzas.db')
}
