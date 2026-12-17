import { describe, expect, it } from 'vitest'
import { LEGACY_REDIRECTS, SECTIONS, sectionFor } from './routes'

describe('secciones', () => {
  it('son Inicio, Movimientos, Plan y Cuentas, en ese orden', () => {
    expect(SECTIONS.map((s) => s.label)).toEqual(['Inicio', 'Movimientos', 'Plan', 'Cuentas'])
  })

  it('cada ruta interna marca la pestaña de su sección', () => {
    expect(sectionFor('/')).toBe('/')
    expect(sectionFor('/movimientos')).toBe('/movimientos')
    expect(sectionFor('/plan/metas')).toBe('/plan')
    expect(sectionFor('/cuentas/reportes')).toBe('/cuentas')
  })

  it('las rutas viejas llevan a una sección que existe', () => {
    expect(LEGACY_REDIRECTS['/deudas']).toBe('/plan/deudas')
    expect(LEGACY_REDIRECTS['/configuracion']).toBe('/cuentas')
    for (const to of Object.values(LEGACY_REDIRECTS)) {
      expect(SECTIONS.some((s) => s.to !== '/' && to.startsWith(s.to))).toBe(true)
    }
  })
})
