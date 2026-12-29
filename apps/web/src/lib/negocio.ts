export type EstadoPublicacion = 'borrador' | 'publicada'

export type EstadoAgenda = 'habilitada' | 'pausada'

export interface Negocio {
  id: string
  slug: string
  nombre: string
  zona_horaria: string
  estado_publicacion: EstadoPublicacion
  agenda_estado: EstadoAgenda
}

export const COLUMNAS_NEGOCIO = 'id, slug, nombre, zona_horaria, estado_publicacion, agenda_estado'

export type EstadoSlug = 'ok' | 'invalido' | 'reservado' | 'en_uso'
