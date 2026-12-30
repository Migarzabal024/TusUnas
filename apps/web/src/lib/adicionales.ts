import { formatoDuracion, formatoPrecio, parsearPrecio } from './servicios'

export interface Adicional {
  id: string
  negocio_id: string
  nombre: string
  precio_extra: number
  duracion_extra_min: number
  activo: boolean
  creado_en: string
}

/** Lo que ve la clienta de cada adicional (viene de pagina_publica). */
export interface AdicionalPublico {
  id: string
  nombre: string
  precio_extra: number
  duracion_extra_min: number
}

/** Lo que queda guardado en un turno al pedirlo (copia, no cambia si después se edita el adicional). */
export interface AdicionalDeTurno {
  id: string
  nombre: string
  precio: number
  duracion_min: number
}

export const COLUMNAS_ADICIONAL = 'id, negocio_id, nombre, precio_extra, duracion_extra_min, activo, creado_en'

/** 0 (sin tiempo extra) y de 15 minutos a 4 horas, de a 15. */
export const DURACIONES_EXTRA: number[] = Array.from({ length: 17 }, (_, i) => i * 15)

/** "+ $ 3.000 · + 30 min". Muestra solo lo que suma. */
export function formatoExtra(precio: number, minutos: number): string {
  const partes: string[] = []
  if (precio > 0) partes.push(`+ ${formatoPrecio(precio)}`)
  if (minutos > 0) partes.push(`+ ${formatoDuracion(minutos)}`)
  return partes.join(' · ')
}

export interface BorradorAdicional {
  nombre: string
  precio: string
  duracion: number
}

export interface ValorAdicional {
  nombre: string
  precio_extra: number
  duracion_extra_min: number
}

export type ErroresAdicional = Partial<Record<keyof BorradorAdicional, string>>

export const BORRADOR_ADICIONAL_VACIO: BorradorAdicional = { nombre: '', precio: '', duracion: 0 }

export function validarAdicional(
  b: BorradorAdicional,
): { ok: true; valor: ValorAdicional } | { ok: false; errores: ErroresAdicional } {
  const errores: ErroresAdicional = {}
  const nombre = b.nombre.trim()
  if (nombre.length < 2 || nombre.length > 80) errores.nombre = 'El nombre debe tener entre 2 y 80 caracteres.'
  if (!DURACIONES_EXTRA.includes(b.duracion)) errores.duracion = 'Elegí un tiempo extra de 0 a 4 horas.'
  const texto = b.precio.trim()
  const precio = texto === '' ? 0 : parsearPrecio(texto)
  if (precio === null) errores.precio = 'Escribí el monto adicional en pesos, por ejemplo 3000.'
  if (!errores.precio && !errores.duracion && precio === 0 && b.duracion === 0) {
    errores.precio = 'Sumá un monto, un tiempo extra o ambos.'
  }
  if (Object.keys(errores).length > 0 || precio === null) return { ok: false, errores }
  return { ok: true, valor: { nombre, precio_extra: precio, duracion_extra_min: b.duracion } }
}

export function aBorradorAdicional(a: Adicional): BorradorAdicional {
  return {
    nombre: a.nombre,
    precio: a.precio_extra > 0 ? String(a.precio_extra).replace('.', ',') : '',
    duracion: a.duracion_extra_min,
  }
}

export const ADICIONALES_SUGERIDOS: BorradorAdicional[] = [
  { nombre: 'Diseño de uñas', precio: '', duracion: 30 },
  { nombre: 'Retiro de esmalte', precio: '', duracion: 15 },
  { nombre: 'Decoración con piedras', precio: '', duracion: 0 },
]

/** Precio y duración totales de un servicio más los adicionales elegidos (los mismos que calcula la base). */
export function totalesConAdicionales(
  servicio: { precio: number; duracion_min: number },
  elegidos: Array<{ precio_extra: number; duracion_extra_min: number }>,
): { precio: number; duracion_min: number } {
  return {
    precio: servicio.precio + elegidos.reduce((s, a) => s + a.precio_extra, 0),
    duracion_min: servicio.duracion_min + elegidos.reduce((s, a) => s + a.duracion_extra_min, 0),
  }
}
