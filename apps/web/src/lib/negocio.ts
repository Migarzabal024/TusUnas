export interface Negocio {
  id: string
  slug: string
  nombre: string
  zona_horaria: string
}

export const COLUMNAS_NEGOCIO = 'id, slug, nombre, zona_horaria'

export type EstadoSlug = 'ok' | 'invalido' | 'reservado' | 'en_uso'
