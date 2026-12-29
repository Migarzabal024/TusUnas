export interface Servicio {
  id: string
  negocio_id: string
  nombre: string
  duracion_min: number
  precio: number
  activo: boolean
  creado_en: string
}

export const COLUMNAS_SERVICIO = 'id, negocio_id, nombre, duracion_min, precio, activo, creado_en'

/** Los turnos van de a 15 minutos (docs/hito-1-2.md, S3). */
export const PASO_MIN = 15
export const DURACIONES: number[] = Array.from({ length: 32 }, (_, i) => (i + 1) * PASO_MIN) // 15 min a 8 h

export function formatoDuracion(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

export function formatoPrecio(n: number): string {
  const entero = Number.isInteger(n)
  return (
    '$ ' +
    new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: entero ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(n)
  )
}

/** Acepta "18000", "18.000", "$ 18.000", "18000,50" y "18.000,50". */
export function parsearPrecio(texto: string): number | null {
  const t = texto.replace(/[\s$]/g, '')
  if (t === '') return null
  let normal: string
  if (t.includes(',')) {
    if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(t)) return null
    normal = t.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    normal = t.replace(/\./g, '') // punto como separador de miles
  } else if (/^\d+(\.\d{1,2})?$/.test(t)) {
    normal = t
  } else {
    return null
  }
  const n = Number(normal)
  return Number.isFinite(n) && n >= 0 && n <= 99999999 ? n : null
}

export interface BorradorServicio {
  nombre: string
  duracion: number
  precio: string
}

export interface ValorServicio {
  nombre: string
  duracion_min: number
  precio: number
}

export type ErroresServicio = Partial<Record<keyof BorradorServicio, string>>

export const BORRADOR_VACIO: BorradorServicio = { nombre: '', duracion: 60, precio: '' }

export function validarServicio(
  b: BorradorServicio,
): { ok: true; valor: ValorServicio } | { ok: false; errores: ErroresServicio } {
  const errores: ErroresServicio = {}
  const nombre = b.nombre.trim()
  if (nombre.length < 2 || nombre.length > 80) errores.nombre = 'El nombre debe tener entre 2 y 80 caracteres.'
  if (!DURACIONES.includes(b.duracion)) errores.duracion = 'Elegí una duración de 15 minutos a 8 horas.'
  const precio = parsearPrecio(b.precio)
  if (precio === null) errores.precio = 'Escribí el precio en pesos, por ejemplo 18000.'
  if (Object.keys(errores).length > 0 || precio === null) return { ok: false, errores }
  return { ok: true, valor: { nombre, duracion_min: b.duracion, precio } }
}

export function aBorrador(s: Servicio): BorradorServicio {
  return { nombre: s.nombre, duracion: s.duracion_min, precio: String(s.precio).replace('.', ',') }
}

/** Ejemplos para el primer uso: la persona completa el precio y los ajusta. */
export const SERVICIOS_SUGERIDOS: BorradorServicio[] = [
  { nombre: 'Esmaltado tradicional', duracion: 45, precio: '' },
  { nombre: 'Semipermanente', duracion: 75, precio: '' },
  { nombre: 'Esculpidas', duracion: 150, precio: '' },
]
