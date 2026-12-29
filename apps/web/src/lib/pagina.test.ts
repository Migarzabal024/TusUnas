import { describe, expect, it } from 'vitest'
import { iniciales, paginaDesdeNegocio } from './pagina'

describe('iniciales', () => {
  it.each([
    ['Uñas de Carito', 'UD'],
    ['carito', 'C'],
    ['  ', '?'],
  ])('%s → %s', (nombre, esperado) => {
    expect(iniciales(nombre)).toBe(esperado)
  })
})

describe('paginaDesdeNegocio', () => {
  const negocio = {
    id: 'n1',
    slug: 'carito',
    nombre: 'Carito',
    zona_horaria: 'America/Argentina/Buenos_Aires',
    estado_publicacion: 'borrador' as const,
    agenda_estado: 'pausada' as const,
  }
  it('muestra solo los servicios activos y ningún dato interno', () => {
    const p = paginaDesdeNegocio(negocio, [
      { id: 's1', negocio_id: 'n1', nombre: 'A', duracion_min: 30, precio: 10, activo: true, creado_en: '' },
      { id: 's2', negocio_id: 'n1', nombre: 'B', duracion_min: 45, precio: 20, activo: false, creado_en: '' },
    ])
    expect(p.servicios).toEqual([{ id: 's1', nombre: 'A', duracion_min: 30, precio: 10 }])
    expect(p.agenda_habilitada).toBe(false)
    expect(JSON.stringify(p)).not.toContain('n1')
  })
})
