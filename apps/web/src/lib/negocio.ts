export interface Negocio {
  id: string
  slug: string
  nombre: string
  zona_horaria: string
  estado_publicacion: 'borrador' | 'publicada'
  estado_operativo: 'activo' | 'pausado'
  paso_configuracion: number
}

export const COLUMNAS_NEGOCIO =
  'id, slug, nombre, zona_horaria, estado_publicacion, estado_operativo, paso_configuracion'

export type EstadoSlug = 'ok' | 'invalido' | 'reservado' | 'en_uso'
