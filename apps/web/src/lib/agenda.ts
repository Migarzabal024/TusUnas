export interface HorarioAtencion {
  id: string
  dia_semana: number
  desde_min: number
  hasta_min: number
}

export interface Bloqueo {
  id: string
  desde: string
  hasta: string
  motivo: string | null
}

export const COLUMNAS_HORARIO = 'id, dia_semana, desde_min, hasta_min'
export const COLUMNAS_BLOQUEO = 'id, desde, hasta, motivo'

/** 1 = lunes ... 7 = domingo (igual que la base). */
export const DIAS = [
  { n: 1, nombre: 'Lunes' },
  { n: 2, nombre: 'Martes' },
  { n: 3, nombre: 'Miércoles' },
  { n: 4, nombre: 'Jueves' },
  { n: 5, nombre: 'Viernes' },
  { n: 6, nombre: 'Sábado' },
  { n: 7, nombre: 'Domingo' },
]

/** 540 → "09:00". 1440 → "24:00". */
export function formatoMinutos(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Horas de inicio posibles (00:00 a 23:45, de a 15). */
export const MINUTOS_DESDE: number[] = Array.from({ length: 96 }, (_, i) => i * 15)
/** Horas de fin posibles (00:15 a 24:00, de a 15). */
export const MINUTOS_HASTA: number[] = Array.from({ length: 96 }, (_, i) => (i + 1) * 15)

export function ordenarHorarios(hs: HorarioAtencion[]): HorarioAtencion[] {
  return [...hs].sort((a, b) => a.dia_semana - b.dia_semana || a.desde_min - b.desde_min)
}

/** Hora de inicio por defecto para un horario nuevo: justo cuando termina el último del día, o las 09:00. */
export function sugerirRango(delDia: HorarioAtencion[]): { desde: number; hasta: number } {
  const ultimo = [...delDia].sort((a, b) => b.hasta_min - a.hasta_min)[0]
  const desde = ultimo ? Math.min(ultimo.hasta_min, 1425) : 540
  return { desde, hasta: Math.min(desde + 240, 1440) }
}

export function validarRango(desde: number, hasta: number): string | null {
  if (hasta <= desde) return 'La hora de fin tiene que ser posterior a la de inicio.'
  return null
}

export interface BorradorBloqueo {
  fechaDesde: string // AAAA-MM-DD
  minDesde: number
  fechaHasta: string
  minHasta: number
  todoElDia: boolean
  motivo: string
}

export interface ValorBloqueo {
  p_fecha_desde: string
  p_min_desde: number
  p_fecha_hasta: string
  p_min_hasta: number
  p_motivo: string | null
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/

export function validarBloqueo(
  b: BorradorBloqueo,
): { ok: true; valor: ValorBloqueo } | { ok: false; error: string } {
  if (!FECHA.test(b.fechaDesde) || !FECHA.test(b.fechaHasta)) return { ok: false, error: 'Elegí las fechas del bloqueo.' }
  if (b.fechaHasta < b.fechaDesde) return { ok: false, error: 'La fecha de fin no puede ser anterior a la de inicio.' }
  const minDesde = b.todoElDia ? 0 : b.minDesde
  const minHasta = b.todoElDia ? 1440 : b.minHasta
  if (b.fechaDesde === b.fechaHasta && minHasta <= minDesde) {
    return { ok: false, error: 'La hora de fin tiene que ser posterior a la de inicio.' }
  }
  const motivo = b.motivo.trim()
  if (motivo.length > 100) return { ok: false, error: 'El motivo puede tener hasta 100 caracteres.' }
  return {
    ok: true,
    valor: {
      p_fecha_desde: b.fechaDesde,
      p_min_desde: minDesde,
      p_fecha_hasta: b.fechaHasta,
      p_min_hasta: minHasta,
      p_motivo: motivo === '' ? null : motivo,
    },
  }
}

/** Fecha de hoy (AAAA-MM-DD) en la zona horaria del negocio. */
export function hoyEnZona(zona: string, ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora)
}

function utcDe(fecha: string): number {
  const [a = 0, m = 1, d = 1] = fecha.split('-').map(Number)
  return Date.UTC(a, m - 1, d)
}

/** Suma días a una fecha AAAA-MM-DD (sin depender de la zona horaria de quien mira). */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(utcDe(fecha) + dias * 86_400_000).toISOString().slice(0, 10)
}

/** "mié 31 dic, 09:00" en la hora del negocio. */
export function formatoFechaHora(iso: string, zona: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: zona,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

/** "mié 31 de dic" para una fecha AAAA-MM-DD. */
export function formatoFecha(fecha: string): string {
  return new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(utcDe(fecha)),
  )
}
