export interface Servicio {
  id: string
  negocio_id: string
  nombre: string
  descripcion: string | null
  duracion_min: number
  tiempo_adicional_min: number
  precio: number
  activo: boolean
  creado_en: string
}

export const COLUMNAS_SERVICIO =
  'id, negocio_id, nombre, descripcion, duracion_min, tiempo_adicional_min, precio, activo, creado_en'

/** Los turnos van de a 15 minutos (docs/etapa-2.md, S3). */
export const PASO_MIN = 15
export const DURACIONES: number[] = Array.from({ length: 32 }, (_, i) => (i + 1) * PASO_MIN) // 15 min a 8 h
export const ADICIONALES: number[] = Array.from({ length: 9 }, (_, i) => i * PASO_MIN) // 0 a 2 h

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
  descripcion: string
  duracion: number
  adicional: number
  precio: string
}

export interface ValorServicio {
  nombre: string
  descripcion: string | null
  duracion_min: number
  tiempo_adicional_min: number
  precio: number
}

export type ErroresServicio = Partial<Record<keyof BorradorServicio, string>>

export const BORRADOR_VACIO: BorradorServicio = {
  nombre: '',
  descripcion: '',
  duracion: 60,
  adicional: 0,
  precio: '',
}

export function validarServicio(
  b: BorradorServicio,
): { ok: true; valor: ValorServicio } | { ok: false; errores: ErroresServicio } {
  const errores: ErroresServicio = {}
  const nombre = b.nombre.trim()
  const descripcion = b.descripcion.trim()
  if (nombre.length < 2 || nombre.length > 80) errores.nombre = 'El nombre debe tener entre 2 y 80 caracteres.'
  if (descripcion.length > 300) errores.descripcion = 'La descripción puede tener hasta 300 caracteres.'
  if (!DURACIONES.includes(b.duracion)) errores.duracion = 'Elegí una duración de 15 minutos a 8 horas.'
  if (!ADICIONALES.includes(b.adicional)) errores.adicional = 'El tiempo extra va de 0 a 2 horas, de a 15 minutos.'
  const precio = parsearPrecio(b.precio)
  if (precio === null) errores.precio = 'Escribí el precio en pesos, por ejemplo 18000.'
  if (Object.keys(errores).length > 0 || precio === null) return { ok: false, errores }
  return {
    ok: true,
    valor: {
      nombre,
      descripcion: descripcion === '' ? null : descripcion,
      duracion_min: b.duracion,
      tiempo_adicional_min: b.adicional,
      precio,
    },
  }
}

export function aBorrador(s: Servicio): BorradorServicio {
  return {
    nombre: s.nombre,
    descripcion: s.descripcion ?? '',
    duracion: s.duracion_min,
    adicional: s.tiempo_adicional_min,
    precio: String(s.precio).replace('.', ','),
  }
}

/** Servicios de ejemplo para el primer uso (la persona los edita o los saca). */
export const SERVICIOS_SUGERIDOS: BorradorServicio[] = [
  { nombre: 'Esmaltado tradicional', descripcion: '', duracion: 45, adicional: 0, precio: '' },
  { nombre: 'Semipermanente', descripcion: '', duracion: 75, adicional: 15, precio: '' },
  { nombre: 'Esculpidas', descripcion: '', duracion: 150, adicional: 15, precio: '' },
]
