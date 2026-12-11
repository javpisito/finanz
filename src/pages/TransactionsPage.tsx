import { useState } from 'react'
import { listAccounts } from '../db/accounts'
import { listCategories } from '../db/categories'
import { deleteTransaction, listTransactions, summarize } from '../db/transactions'
import { ChevronLeftIcon, ChevronRightIcon, EditIcon, PlusIcon, TrashIcon } from '../components/Icons'
import { Button, EmptyState, ErrorText, errorMessage, Input, PageHeader, Select } from '../components/ui'
import { confirmAction } from '../lib/confirm'
import { currentMonth, formatCOP, formatDate, formatMonth, shiftMonth, TRANSACTION_KIND_LABELS } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { TransactionKind, TransactionRow } from '../types'

const KIND_COLORS: Record<TransactionKind, string> = {
  income: 'text-income',
  expense: 'text-expense',
  transfer: 'text-transfer',
}

const KIND_BADGES: Record<TransactionKind, string> = {
  income: 'bg-green-50 text-income dark:bg-green-950/50',
  expense: 'bg-red-50 text-expense dark:bg-red-950/50',
  transfer: 'bg-slate-100 text-transfer dark:bg-slate-800',
}

export function TransactionsPage() {
  const { dataVersion, refreshData, openNewTransaction, openEditTransaction } = useAppState()
  const [month, setMonth] = useState<string | null>(currentMonth())
  const [kind, setKind] = useState<TransactionKind | ''>('')
  const [accountId, setAccountId] = useState(0)
  const [categoryId, setCategoryId] = useState(0)
  const [text, setText] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  const filters = {
    month: month ?? undefined,
    kind: kind || undefined,
    accountId: accountId || undefined,
    categoryId: categoryId || undefined,
    text: text || undefined,
  }
  const hasFilters = Boolean(kind || accountId || categoryId || text.trim())

  const { data: rows, error } = useAsync(() => listTransactions(filters), [dataVersion, JSON.stringify(filters)])
  const { data: options } = useAsync(
    () =>
      Promise.all([listAccounts({ includeArchived: true }), listCategories({ includeArchived: true })]).then(
        ([accounts, categories]) => ({ accounts, categories }),
      ),
    [dataVersion],
  )
  const totals = summarize(rows ?? [])
  const categoryOptions = options?.categories.filter((c) => (kind && kind !== 'transfer' ? c.kind === kind : true)) ?? []

  function clearFilters() {
    setKind('')
    setAccountId(0)
    setCategoryId(0)
    setText('')
  }

  async function remove(t: TransactionRow) {
    const ok = await confirmAction(
      `¿Eliminar este movimiento de ${formatCOP(t.amount)} del ${formatDate(t.date)}? Esta acción no se puede deshacer.`,
      'Eliminar movimiento',
    )
    if (!ok) return
    try {
      setActionError(null)
      await deleteTransaction(t.id)
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="Movimientos"
        actions={
          <Button onClick={openNewTransaction}>
            <PlusIcon /> Nuevo movimiento
          </Button>
        }
      />

      {/* Filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            className="px-2 py-2 text-slate-500 hover:text-slate-900 disabled:opacity-30 dark:hover:text-white"
            aria-label="Mes anterior"
            disabled={!month}
            onClick={() => month && setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeftIcon />
          </button>
          <span className="min-w-40 text-center text-sm">{month ? formatMonth(month) : 'Todos los meses'}</span>
          <button
            type="button"
            className="px-2 py-2 text-slate-500 hover:text-slate-900 disabled:opacity-30 dark:hover:text-white"
            aria-label="Mes siguiente"
            disabled={!month}
            onClick={() => month && setMonth(shiftMonth(month, 1))}
          >
            <ChevronRightIcon />
          </button>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setMonth(month ? null : currentMonth())}>
          {month ? 'Ver todos los meses' : 'Ver mes actual'}
        </Button>

        <Select
          aria-label="Tipo"
          className="w-40"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as TransactionKind | '')
            setCategoryId(0)
          }}
        >
          <option value="">Todos los tipos</option>
          <option value="income">Ingresos</option>
          <option value="expense">Gastos</option>
          <option value="transfer">Transferencias</option>
        </Select>

        <Select aria-label="Cuenta" className="w-40" value={accountId} onChange={(e) => setAccountId(Number(e.target.value))}>
          <option value={0}>Todas las cuentas</option>
          {options?.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Categoría"
          className="w-48"
          value={categoryId}
          disabled={kind === 'transfer'}
          onChange={(e) => setCategoryId(Number(e.target.value))}
        >
          <option value={0}>Todas las categorías</option>
          {categoryOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>

        <Input
          aria-label="Buscar"
          type="search"
          placeholder="Buscar…"
          className="w-44 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Limpiar filtros
          </Button>
        )}
      </div>

      <ErrorText>{error ?? actionError}</ErrorText>

      {rows && rows.length === 0 && (
        hasFilters ? (
          <EmptyState
            title="Sin resultados"
            message="Ningún movimiento coincide con los filtros."
            action={<Button variant="secondary" onClick={clearFilters}>Limpiar filtros</Button>}
          />
        ) : (
          <EmptyState
            title={month ? `No hay movimientos en ${formatMonth(month).toLowerCase()}` : 'Aún no hay movimientos'}
            message="Registra tus ingresos, gastos y transferencias. También puedes abrir el registro rápido con Ctrl+N."
            action={<Button onClick={openNewTransaction}>Registrar el primer movimiento</Button>}
          />
        )
      )}

      {rows && rows.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              <tr>
                <th className="w-28 px-4 py-2.5 font-medium">Fecha</th>
                <th className="w-32 px-4 py-2.5 font-medium">Tipo</th>
                <th className="px-4 py-2.5 font-medium">Detalle</th>
                <th className="w-56 px-4 py-2.5 font-medium">Cuenta</th>
                <th className="w-40 px-4 py-2.5 text-right font-medium">Monto</th>
                <th className="w-24" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((t) => (
                <tr key={t.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/40" onDoubleClick={() => openEditTransaction(t)}>
                  <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-500">{formatDate(t.date)}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${KIND_BADGES[t.kind]}`}>
                      {TRANSACTION_KIND_LABELS[t.kind]}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      {t.category_name && (
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.category_color ?? '#94a3b8' }} />
                          {t.category_name}
                        </span>
                      )}
                      {t.description && <span className="truncate text-slate-500">{t.category_name ? `· ${t.description}` : t.description}</span>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {t.kind === 'transfer' ? `${t.account_name} → ${t.to_account_name}` : t.account_name}
                  </td>
                  <td className={`whitespace-nowrap px-4 py-2.5 text-right font-medium tabular-nums ${KIND_COLORS[t.kind]}`}>
                    {t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : ''}
                    {formatCOP(t.amount)}
                  </td>
                  <td className="px-2 py-1 text-right">
                    <div className="flex justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <Button variant="ghost" size="sm" title="Editar" aria-label="Editar movimiento" onClick={() => openEditTransaction(t)}>
                        <EditIcon />
                      </Button>
                      <Button variant="danger" size="sm" title="Eliminar" aria-label="Eliminar movimiento" onClick={() => remove(t)}>
                        <TrashIcon />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-200 bg-slate-50 text-sm dark:border-slate-800 dark:bg-slate-900">
              <tr>
                <td colSpan={6} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1">
                    <span className="mr-auto text-slate-500">
                      {rows.length} {rows.length === 1 ? 'movimiento' : 'movimientos'}
                    </span>
                    <span>
                      Ingresos <b className="tabular-nums text-income">{formatCOP(totals.income)}</b>
                    </span>
                    <span>
                      Gastos <b className="tabular-nums text-expense">{formatCOP(totals.expense)}</b>
                    </span>
                    {totals.transfer > 0 && (
                      <span>
                        Transferencias <b className="tabular-nums text-transfer">{formatCOP(totals.transfer)}</b>
                      </span>
                    )}
                    <span>
                      Balance{' '}
                      <b className={`tabular-nums ${totals.net < 0 ? 'text-expense' : 'text-income'}`}>{formatCOP(totals.net)}</b>
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  )
}
