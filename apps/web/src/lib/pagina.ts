import type { Adicional, AdicionalPublico } from './adicionales'
import type { Negocio } from './negocio'
import type { Servicio } from './servicios'

/** Lo que devuelve la función pagina_publica de la base (solo campos públicos). */
export interface PaginaPublica {
  slug: string
  nombre: string
  zona_horaria: string
  agenda_habilitada: boolean
  servicios: Array<{
    id: string
    nombre: string
    duracion_min: number
    precio: number
  }>
  adicionales: AdicionalPublico[]
}

/** Arma la misma vista que verá la clienta, para la vista previa del borrador. */
export function paginaDesdeNegocio(n: Negocio, servicios: Servicio[], adicionales: Adicional[] = []): PaginaPublica {
  return {
    slug: n.slug,
    nombre: n.nombre,
    zona_horaria: n.zona_horaria,
    agenda_habilitada: n.agenda_estado === 'habilitada',
    servicios: servicios
      .filter((s) => s.activo)
      .map((s) => ({ id: s.id, nombre: s.nombre, duracion_min: s.duracion_min, precio: s.precio })),
    adicionales: adicionales
      .filter((a) => a.activo)
      .map((a) => ({
        id: a.id,
        nombre: a.nombre,
        precio_extra: a.precio_extra,
        duracion_extra_min: a.duracion_extra_min,
      })),
  }
}

export function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean)
  return (palabras[0]?.[0] ?? '?').toUpperCase() + (palabras[1]?.[0] ?? '').toUpperCase()
}
