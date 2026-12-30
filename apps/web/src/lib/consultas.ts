import { COLUMNAS_ADICIONAL } from './adicionales'
import type { Adicional } from './adicionales'
import { COLUMNAS_BLOQUEO, COLUMNAS_HORARIO, ordenarHorarios } from './agenda'
import type { Bloqueo, HorarioAtencion } from './agenda'
import { traducirError } from './errores'
import { COLUMNAS_SERVICIO } from './servicios'
import type { Servicio } from './servicios'
import { supabase } from './supabase'
import { COLUMNAS_TURNO } from './turnos'
import type { Turno } from './turnos'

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

/** Rangos de atención del negocio del usuario. */
export async function consultarHorarios(): Promise<{ horarios: HorarioAtencion[] | null; error: string | null }> {
  const { data, error } = await supabase.from('horarios_atencion').select(COLUMNAS_HORARIO).returns<HorarioAtencion[]>()
  if (error) return { horarios: null, error: traducirError(error) }
  return { horarios: ordenarHorarios(data), error: null }
}

/** Bloqueos que todavía no terminaron (los pasados no se muestran). */
export async function consultarBloqueos(): Promise<{ bloqueos: Bloqueo[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('bloqueos')
    .select(COLUMNAS_BLOQUEO)
    .gt('hasta', new Date().toISOString())
    .order('desde', { ascending: true })
    .returns<Bloqueo[]>()
  if (error) return { bloqueos: null, error: traducirError(error) }
  return { bloqueos: data, error: null }
}

/** Turnos del negocio del usuario. Antes marca como vencido lo que ya no se puede responder. */
export async function consultarTurnos(): Promise<{ turnos: Turno[] | null; error: string | null }> {
  const marcar = await supabase.rpc('actualizar_turnos')
  if (marcar.error) return { turnos: null, error: traducirError(marcar.error) }
  const { data, error } = await supabase
    .from('turnos')
    .select(COLUMNAS_TURNO)
    .order('inicio', { ascending: true })
    .returns<Turno[]>()
  if (error) return { turnos: null, error: traducirError(error) }
  return { turnos: data, error: null }
}

/** Adicionales del negocio del usuario (la RLS filtra), activos y quitados. */
export async function consultarAdicionales(): Promise<{ adicionales: Adicional[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('adicionales')
    .select(COLUMNAS_ADICIONAL)
    .order('creado_en', { ascending: true })
    .returns<Adicional[]>()
  if (error) return { adicionales: null, error: traducirError(error) }
  return { adicionales: data, error: null }
}
