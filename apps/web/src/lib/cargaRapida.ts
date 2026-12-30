import { DIAS, formatoMinutos, validarRango } from './agenda'
import type { HorarioAtencion } from './agenda'

export interface FilaHorario {
  dia_semana: number
  desde_min: number
  hasta_min: number
}

/** Lunes a viernes. */
export const DIAS_LABORALES = [1, 2, 3, 4, 5]

const nombreDia = (n: number) => DIAS.find((d) => d.n === n)?.nombre.toLowerCase() ?? ''

/**
 * Arma las filas a cargar para varios días con el mismo horario. Si en algún día no entra
 * (se superpone con uno que ya está, o ya tiene 5), no se carga ninguno: es todo o nada.
 */
export function planificarCarga(
  dias: number[],
  desde: number,
  hasta: number,
  existentes: HorarioAtencion[],
): { ok: true; filas: FilaHorario[] } | { ok: false; error: string } {
  if (dias.length === 0) return { ok: false, error: 'Elegí al menos un día.' }
  const rango = validarRango(desde, hasta)
  if (rango) return { ok: false, error: rango }
  const ordenados = [...new Set(dias)].sort((a, b) => a - b)
  for (const dia of ordenados) {
    const delDia = existentes.filter((h) => h.dia_semana === dia)
    const pisa = delDia.find((h) => h.desde_min < hasta && h.hasta_min > desde)
    if (pisa) {
      return {
        ok: false,
        error: `El ${nombreDia(dia)} ya tiene un horario que se superpone (${formatoMinutos(pisa.desde_min)} a ${formatoMinutos(pisa.hasta_min)}). Quitalo antes, o destildá ese día.`,
      }
    }
    if (delDia.length >= 5) {
      return { ok: false, error: `El ${nombreDia(dia)} ya tiene 5 horarios, que es el máximo por día.` }
    }
  }
  return { ok: true, filas: ordenados.map((d) => ({ dia_semana: d, desde_min: desde, hasta_min: hasta })) }
}

/** "lunes, martes y miércoles". */
export function listaDeDias(dias: number[]): string {
  const nombres = [...new Set(dias)].sort((a, b) => a - b).map(nombreDia)
  if (nombres.length <= 1) return nombres.join('')
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`
}
