import { EmptyState, PageHeader } from '../components/ui'

// Secciones que se construyen en fases posteriores
export function PlaceholderPage({ title, phase }: { title: string; phase: number }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState title="En construcción" message={`Esta sección llega en la fase ${phase}.`} />
    </>
  )
}
