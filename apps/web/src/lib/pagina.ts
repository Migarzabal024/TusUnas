import type { Modalidad, Negocio } from './negocio'
import type { Servicio } from './servicios'

/** Lo que devuelve la función pagina_publica de la base (solo campos públicos). */
export interface PaginaPublica {
  slug: string
  nombre: string
  descripcion: string | null
  contacto_whatsapp: string | null
  modalidades: Modalidad[]
  zona_horaria: string
  pausado: boolean
  servicios: Array<{
    id: string
    nombre: string
    descripcion: string | null
    duracion_min: number
    tiempo_adicional_min: number
    precio: number
  }>
}

/** Arma la misma vista que verá la clienta, para la vista previa del borrador. */
export function paginaDesdeNegocio(n: Negocio, servicios: Servicio[]): PaginaPublica {
  return {
    slug: n.slug,
    nombre: n.nombre,
    descripcion: n.descripcion,
    contacto_whatsapp: n.contacto_whatsapp,
    modalidades: n.modalidades,
    zona_horaria: n.zona_horaria,
    pausado: n.estado_operativo === 'pausado',
    servicios: servicios
      .filter((s) => s.activo)
      .map((s) => ({
        id: s.id,
        nombre: s.nombre,
        descripcion: s.descripcion,
        duracion_min: s.duracion_min,
        tiempo_adicional_min: s.tiempo_adicional_min,
        precio: s.precio,
      })),
  }
}

export function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean)
  return (palabras[0]?.[0] ?? '?').toUpperCase() + (palabras[1]?.[0] ?? '').toUpperCase()
}

/** Qué falta para publicar. Vacío = se puede publicar. */
export function faltantesParaPublicar(n: Negocio, serviciosActivos: number): string[] {
  const falta: string[] = []
  if (!n.contacto_whatsapp) falta.push('Cargá tu número de WhatsApp.')
  if (serviciosActivos < 1) falta.push('Cargá al menos un servicio.')
  return falta
}
