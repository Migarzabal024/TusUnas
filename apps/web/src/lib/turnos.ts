import type { AdicionalDeTurno } from './adicionales'

export type EstadoTurno = 'pendiente' | 'confirmada' | 'rechazada' | 'vencida' | 'cancelada' | 'finalizada' | 'ausente'

export interface Turno {
  id: string
  servicio_nombre: string
  duracion_min: number
  precio: number
  adicionales: AdicionalDeTurno[]
  inicio: string
  fin: string
  estado: EstadoTurno
  cliente_nombre: string
  cliente_telefono: string
  vence_en: string
  creado_en: string
}

export const COLUMNAS_TURNO =
  'id, servicio_nombre, duracion_min, precio, adicionales, inicio, fin, estado, cliente_nombre, cliente_telefono, vence_en, creado_en'

export const ETIQUETA_ESTADO: Record<EstadoTurno, string> = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmado',
  rechazada: 'Rechazado',
  vencida: 'Vencido',
  cancelada: 'Cancelado',
  finalizada: 'Finalizado',
  ausente: 'No vino',
}

/** Un pedido pendiente cuyo plazo pasó cuenta como vencido, aunque la base todavía no lo haya marcado. */
export function estadoVisible(t: Pick<Turno, 'estado' | 'vence_en'>, ahora: Date = new Date()): EstadoTurno {
  if (t.estado === 'pendiente' && new Date(t.vence_en).getTime() <= ahora.getTime()) return 'vencida'
  return t.estado
}

export interface TurnosSegmentados {
  /** Pedidos que esperan respuesta, el más urgente primero. */
  pendientes: Turno[]
  /** Confirmados que todavía no terminaron, el más próximo primero. */
  proximos: Turno[]
  /** Todo lo demás, lo más reciente primero (máximo 30). */
  anteriores: Turno[]
}

export function segmentarTurnos(turnos: Turno[], ahora: Date = new Date()): TurnosSegmentados {
  const t = ahora.getTime()
  const pendientes: Turno[] = []
  const proximos: Turno[] = []
  const anteriores: Turno[] = []
  for (const x of turnos) {
    const estado = estadoVisible(x, ahora)
    if (estado === 'pendiente') pendientes.push(x)
    else if (estado === 'confirmada' && new Date(x.fin).getTime() > t) proximos.push(x)
    else anteriores.push(x)
  }
  pendientes.sort((a, b) => new Date(a.vence_en).getTime() - new Date(b.vence_en).getTime())
  proximos.sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())
  anteriores.sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime())
  return { pendientes, proximos, anteriores: anteriores.slice(0, 30) }
}

/** "Responder antes de ..." en palabras: "2 h 5 min", "35 min", "menos de 1 min". */
export function tiempoRestante(venceEn: string, ahora: Date = new Date()): string {
  const min = Math.floor((new Date(venceEn).getTime() - ahora.getTime()) / 60000)
  if (min < 1) return 'menos de 1 min'
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

/** "Semipermanente + Diseño de uñas + Retiro de esmalte". */
export function descripcionTurno(t: Pick<Turno, 'servicio_nombre' | 'adicionales'>): string {
  return [t.servicio_nombre, ...(t.adicionales ?? []).map((a) => a.nombre)].join(' + ')
}
