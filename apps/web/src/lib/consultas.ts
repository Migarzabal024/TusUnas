import { traducirError } from './errores'
import { COLUMNAS_SERVICIO } from './servicios'
import type { Servicio } from './servicios'
import { supabase } from './supabase'

/** Servicios del negocio del usuario (la RLS filtra), activos y quitados. */
export async function consultarServicios(): Promise<{ servicios: Servicio[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('servicios')
    .select(COLUMNAS_SERVICIO)
    .order('creado_en', { ascending: true })
    .returns<Servicio[]>()
  if (error) return { servicios: null, error: traducirError(error) }
  return { servicios: data, error: null }
}
