import { useState, type FormEvent } from 'react'
import { createCategory, deleteCategory, listCategories, setCategoryArchived, updateCategory } from '../../db/categories'
import { listRecurringIncomes } from '../../db/incomes'
import { describeRecurring, RecurringIncomeModal } from './RecurringIncomeModal'
import { PlusIcon } from '../../components/Icons'
import { Button, Card, ErrorText, Field, Input, Modal } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { confirmAction } from '../../lib/confirm'
import { useAsync } from '../../lib/useAsync'
import { useAppState } from '../../state/AppState'
import type { CategoryInput, CategoryKind, CategoryWithUsage } from '../../types'

const KIND_TITLES: Record<CategoryKind, string> = { income: 'De dónde te entra plata', expense: 'En qué gastas' }

export function CategoriesSection() {
  const { dataVersion, refreshData } = useAppState()
  const { data: categories, error: loadError } = useAsync(
    () => listCategories({ includeArchived: true }),
    [dataVersion],
  )
  const [editing, setEditing] = useState<CategoryWithUsage | { newKind: CategoryKind } | null>(null)
  const [scheduling, setScheduling] = useState<CategoryWithUsage | null>(null)
  const { data: recurring } = useAsync(listRecurringIncomes, [dataVersion])
  const [actionError, setActionError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setActionError(null)
    try {
      await action()
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function remove(c: CategoryWithUsage) {
    if (await confirmAction(`¿Eliminar la categoría "${c.name}"? Esta acción no se puede deshacer.`, 'Eliminar categoría')) {
      await run(() => deleteCategory(c.id))
    }
  }

  return (
    <Card>
      <div className="mb-4">
        <h2 className="text-[17px] font-semibold">Categorías</h2>
        <p className="text-xs text-muted">Son las opciones que ves al registrar un movimiento.</p>
      </div>
      <ErrorText>{loadError ?? actionError}</ErrorText>

      <div className="grid grid-cols-2 gap-6 max-lg:grid-cols-1">
        {(['income', 'expense'] as const).map((kind) => {
          const items = categories?.filter((c) => c.kind === kind) ?? []
          return (
            <div key={kind}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-muted">
                  {KIND_TITLES[kind]}
                </h3>
                <Button variant="ghost" size="sm" onClick={() => setEditing({ newKind: kind })}>
                  <PlusIcon /> Agregar
                </Button>
              </div>
              {categories && items.length === 0 && (
                <p className="rounded-[14px] border border-dashed border-line-strong p-4 text-center text-sm text-muted">
                  No hay categorías.{' '}
                  <button type="button" className="font-semibold text-fg underline underline-offset-[3px]" onClick={() => setEditing({ newKind: kind })}>
                    Crear la primera
                  </button>
                </p>
              )}
              <ul className="divide-y divide-line">
                {items.map((c) => (
                  <li key={c.id} className={`flex items-center gap-3 py-1.5 text-sm max-lg:flex-wrap max-lg:gap-y-0.5 max-lg:py-2 ${c.archived ? 'text-faint' : ''}`}>
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm"
                      style={{ backgroundColor: `${c.color ?? '#94a3b8'}22` }}
                    >
                      {c.icon ?? '•'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {c.name}
                        {c.archived && (
                          <span className="ml-2 rounded-full bg-well px-2 py-0.5 text-[11px] font-medium">archivada</span>
                        )}
                      </span>
                      {kind === 'income' && !c.archived && (
                        <RecurringLink
                          text={(() => {
                            const r = recurring?.find((x) => x.category_id === c.id)
                            if (!r) return 'Me llega fijo…'
                            return r.active ? describeRecurring(r) : 'Ya no lo espero · volver a esperarlo'
                          })()}
                          configured={Boolean(recurring?.some((x) => x.category_id === c.id && x.active))}
                          onClick={() => setScheduling(c)}
                        />
                      )}
                    </span>
                    <div className="flex gap-1 max-lg:basis-full max-lg:justify-end">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>
                        Editar
                      </Button>
                      {c.archived ? (
                        <Button variant="ghost" size="sm" onClick={() => run(() => setCategoryArchived(c.id, false))}>
                          Volver a usar
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Deja de salir al registrar, pero sus movimientos se conservan"
                          onClick={() => run(() => setCategoryArchived(c.id, true))}
                        >
                          Archivar
                        </Button>
                      )}
                      {c.usage_count === 0 && (
                        <Button variant="danger" size="sm" onClick={() => remove(c)}>
                          Eliminar
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      {scheduling && (
        <RecurringIncomeModal
          category={scheduling}
          current={recurring?.find((r) => r.category_id === scheduling.id) ?? null}
          onClose={() => setScheduling(null)}
          onSaved={() => {
            setScheduling(null)
            refreshData()
          }}
        />
      )}

      {editing && (
        <CategoryForm
          category={'newKind' in editing ? null : editing}
          kind={'newKind' in editing ? editing.newKind : editing.kind}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refreshData()
          }}
        />
      )}
    </Card>
  )
}

// Enlace bajo cada fuente de ingreso para configurar si llega fijo (quincenal o mensual)
function RecurringLink({ text, configured, onClick }: { text: string; configured: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`block text-left text-xs underline-offset-[3px] hover:underline ${configured ? 'font-semibold text-income' : 'text-faint hover:text-fg'}`}
    >
      {text}
    </button>
  )
}

function CategoryForm({
  category,
  kind,
  onClose,
  onSaved,
}: {
  category: CategoryWithUsage | null
  kind: CategoryKind
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<CategoryInput>(
    category
      ? { name: category.name, kind, color: category.color, icon: category.icon }
      : { name: '', kind, color: kind === 'income' ? '#16a34a' : '#64748b', icon: '' },
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (category) await updateCategory(category.id, form)
      else await createCategory(form)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  const title = category ? 'Editar categoría' : kind === 'income' ? 'Nueva fuente de ingreso' : 'Nueva categoría de gasto'

  return (
    <Modal open title={title} onClose={onClose} width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre">
          <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 items-end gap-4">
          <Field label="Ícono (emoji)">
            <Input
              maxLength={4}
              placeholder="🛒"
              value={form.icon ?? ''}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
            />
          </Field>
          <Field label="Color">
            <input
              type="color"
              className="h-[38px] w-full cursor-pointer rounded-[14px] border-0 bg-glass p-1 shadow-[inset_0_0_0_1px_var(--cb-line-2)]"
              value={form.color ?? '#64748b'}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
            />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  )
}
