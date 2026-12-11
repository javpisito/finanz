import { useState, type FormEvent } from 'react'
import { createCategory, deleteCategory, listCategories, setCategoryArchived, updateCategory } from '../../db/categories'
import { ArchiveIcon, EditIcon, PlusIcon, RestoreIcon, TrashIcon } from '../../components/Icons'
import { Button, Card, ErrorText, Field, Input, Modal } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { confirmAction } from '../../lib/confirm'
import { useAsync } from '../../lib/useAsync'
import { useAppState } from '../../state/AppState'
import type { CategoryInput, CategoryKind, CategoryWithUsage } from '../../types'

const KIND_TITLES: Record<CategoryKind, string> = { income: 'Categorías de ingreso', expense: 'Categorías de gasto' }

export function CategoriesSection() {
  const { dataVersion, refreshData } = useAppState()
  const { data: categories, error: loadError } = useAsync(
    () => listCategories({ includeArchived: true }),
    [dataVersion],
  )
  const [editing, setEditing] = useState<CategoryWithUsage | { newKind: CategoryKind } | null>(null)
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
        <h2 className="text-base font-semibold">Categorías</h2>
        <p className="text-xs text-slate-500">Las categorías con movimientos o presupuestos no se borran: se archivan.</p>
      </div>
      <ErrorText>{loadError ?? actionError}</ErrorText>

      <div className="grid grid-cols-2 gap-6">
        {(['income', 'expense'] as const).map((kind) => {
          const items = categories?.filter((c) => c.kind === kind) ?? []
          return (
            <div key={kind}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className={`text-sm font-medium ${kind === 'income' ? 'text-income' : 'text-expense'}`}>
                  {KIND_TITLES[kind]}
                </h3>
                <Button variant="ghost" size="sm" onClick={() => setEditing({ newKind: kind })}>
                  <PlusIcon /> Agregar
                </Button>
              </div>
              {categories && items.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-700">
                  No hay categorías.{' '}
                  <button type="button" className="text-indigo-600 underline" onClick={() => setEditing({ newKind: kind })}>
                    Crear la primera
                  </button>
                </p>
              )}
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((c) => (
                  <li key={c.id} className={`flex items-center gap-3 py-1.5 text-sm ${c.archived ? 'text-slate-400' : ''}`}>
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm"
                      style={{ backgroundColor: `${c.color ?? '#94a3b8'}22` }}
                    >
                      {c.icon ?? '•'}
                    </span>
                    <span className="flex-1 truncate">
                      {c.name}
                      {c.archived && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">archivada</span>
                      )}
                    </span>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color ?? '#94a3b8' }} />
                    <div className="flex gap-0.5">
                      <Button variant="ghost" size="sm" title="Editar" aria-label={`Editar ${c.name}`} onClick={() => setEditing(c)}>
                        <EditIcon />
                      </Button>
                      {c.archived ? (
                        <Button variant="ghost" size="sm" title="Restaurar" aria-label={`Restaurar ${c.name}`} onClick={() => run(() => setCategoryArchived(c.id, false))}>
                          <RestoreIcon />
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" title="Archivar" aria-label={`Archivar ${c.name}`} onClick={() => run(() => setCategoryArchived(c.id, true))}>
                          <ArchiveIcon />
                        </Button>
                      )}
                      <Button
                        variant="danger"
                        size="sm"
                        title="Eliminar"
                        aria-label={`Eliminar ${c.name}`}
                        className={c.usage_count > 0 ? 'invisible' : ''}
                        disabled={c.usage_count > 0}
                        onClick={() => remove(c)}
                      >
                        <TrashIcon />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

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

  const title = category ? 'Editar categoría' : kind === 'income' ? 'Nueva categoría de ingreso' : 'Nueva categoría de gasto'

  return (
    <Modal open title={title} onClose={onClose} width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre">
          <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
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
              className="h-[38px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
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
