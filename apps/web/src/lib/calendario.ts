import { sumarDias } from './agenda'

/** Una hora de pared en la zona del negocio. */
export interface Instante {
  fecha: string // AAAA-MM-DD
  min: number // minutos desde las 00:00
}

export interface Segmento {
  desde: number
  hasta: number
}

/** Fecha y minuto del día en que cae un instante, mirado desde la zona horaria del negocio. */
export function enZona(iso: string, zona: string): Instante {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso))
  const dato = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '0'
  return {
    fecha: `${dato('year')}-${dato('month')}-${dato('day')}`,
    min: Number(dato('hour')) * 60 + Number(dato('minute')),
  }
}

/** Número de día como en la base: 1 = lunes ... 7 = domingo. */
export function diaDeSemana(fecha: string): number {
  const d = new Date(`${fecha}T00:00:00Z`).getUTCDay()
  return d === 0 ? 7 : d
}

/** El lunes de la semana que contiene a `fecha`. */
export function lunesDe(fecha: string): string {
  return sumarDias(fecha, -(diaDeSemana(fecha) - 1))
}

/** Las siete fechas de la semana que empieza el `lunes`. */
export function diasDeLaSemana(lunes: string): string[] {
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))
}

/** La parte de un intervalo [inicio, fin) que cae dentro del día `dia`, o null si no toca ese día. */
export function segmentoEnDia(inicio: Instante, fin: Instante, dia: string): Segmento | null {
  if (dia < inicio.fecha || dia > fin.fecha) return null
  const desde = dia === inicio.fecha ? inicio.min : 0
  const hasta = dia === fin.fecha ? fin.min : 1440
  return hasta > desde ? { desde, hasta } : null
}

export const CELDAS_POR_DIA = 96

/** Rango (de a 15 min) que cubre desde la celda `a` hasta la `b`, en cualquier orden. */
export function rangoDeCeldas(a: number, b: number): Segmento {
  const primera = Math.max(0, Math.min(a, b))
  const ultima = Math.min(CELDAS_POR_DIA - 1, Math.max(a, b))
  return { desde: primera * 15, hasta: (ultima + 1) * 15 }
}

/** Un toque suelto propone una hora de duración desde esa celda. */
export function rangoPorDefecto(celda: number): Segmento {
  const desde = Math.max(0, Math.min(celda, CELDAS_POR_DIA - 1)) * 15
  return { desde, hasta: Math.min(desde + 60, 1440) }
}

/** Celda (0 a 95) que corresponde a una posición vertical dentro de la columna del día. */
export function celdaDePosicion(y: number, altoCelda: number): number {
  return Math.max(0, Math.min(CELDAS_POR_DIA - 1, Math.floor(y / altoCelda)))
}

/** "28 dic – 3 ene" para el título de la semana. */
export function tituloSemana(lunes: string): string {
  const fmt = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  })
  const f = (s: string) => fmt.format(new Date(`${s}T00:00:00Z`)).replace('.', '')
  return `${f(lunes)} – ${f(sumarDias(lunes, 6))}`
}
