export type EstadoPublicacion = 'borrador' | 'publicada'

export interface Negocio {
  id: string
  slug: string
  nombre: string
  zona_horaria: string
  estado_publicacion: EstadoPublicacion
}

export const COLUMNAS_NEGOCIO = 'id, slug, nombre, zona_horaria, estado_publicacion'

export type EstadoSlug = 'ok' | 'invalido' | 'reservado' | 'en_uso'
