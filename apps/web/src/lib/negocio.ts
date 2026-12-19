export type Modalidad = 'local' | 'domicilio'

export interface Negocio {
  id: string
  slug: string
  nombre: string
  descripcion: string | null
  contacto_whatsapp: string | null
  modalidades: Modalidad[]
  zona_horaria: string
  estado_publicacion: 'borrador' | 'publicada'
  estado_operativo: 'activo' | 'pausado'
  paso_configuracion: number
}

export const COLUMNAS_NEGOCIO =
  'id, slug, nombre, descripcion, contacto_whatsapp, modalidades, zona_horaria, estado_publicacion, estado_operativo, paso_configuracion'

export type EstadoSlug = 'ok' | 'invalido' | 'reservado' | 'en_uso'

/** Pasos del asistente de configuración inicial (etapa 2). */
export const PASOS_CONFIGURACION = 3

export const ETIQUETA_MODALIDAD: Record<Modalidad, string> = {
  local: 'En el local',
  domicilio: 'A domicilio',
}
