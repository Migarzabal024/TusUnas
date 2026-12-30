import { describe, expect, it } from 'vitest'
import { estadoVisible, segmentarTurnos, tiempoRestante } from './turnos'
import type { Turno } from './turnos'

const AHORA = new Date('2027-01-05T15:00:00Z')
const iso = (horas: number) => new Date(AHORA.getTime() + horas * 3600_000).toISOString()

function turno(id: string, estado: Turno['estado'], inicioEn: number, venceEn: number, dur = 1): Turno {
  return {
    id,
    servicio_nombre: 'Semipermanente',
    duracion_min: dur * 60,
    precio: 18000,
    adicionales: [],
    inicio: iso(inicioEn),
    fin: iso(inicioEn + dur),
    estado,
    cliente_nombre: 'Ana',
    cliente_telefono: '5491155551111',
    vence_en: iso(venceEn),
    creado_en: iso(-1),
  }
}

describe('estadoVisible', () => {
  it('un pendiente con el plazo pasado se ve como vencido', () => {
    expect(estadoVisible({ estado: 'pendiente', vence_en: iso(-0.1) }, AHORA)).toBe('vencida')
    expect(estadoVisible({ estado: 'pendiente', vence_en: iso(0.1) }, AHORA)).toBe('pendiente')
  })
  it('los demás estados no cambian', () => {
    expect(estadoVisible({ estado: 'confirmada', vence_en: iso(-5) }, AHORA)).toBe('confirmada')
    expect(estadoVisible({ estado: 'rechazada', vence_en: iso(-5) }, AHORA)).toBe('rechazada')
  })
})

describe('segmentarTurnos', () => {
  const lista = [
    turno('p-tarde', 'pendiente', 48, 11),
    turno('p-urgente', 'pendiente', 24, 2),
    turno('p-vencido', 'pendiente', 24, -1),
    turno('c-proximo', 'confirmada', 5, 0),
    turno('c-lejano', 'confirmada', 72, 0),
    turno('c-pasado', 'confirmada', -30, 0),
    turno('rechazado', 'rechazada', 10, 0),
  ]
  const s = segmentarTurnos(lista, AHORA)

  it('separa los pedidos para responder, más urgente primero', () => {
    expect(s.pendientes.map((x) => x.id)).toEqual(['p-urgente', 'p-tarde'])
  })
  it('los confirmados futuros van a próximos, el más cercano primero', () => {
    expect(s.proximos.map((x) => x.id)).toEqual(['c-proximo', 'c-lejano'])
  })
  it('lo demás va a anteriores, lo más reciente primero', () => {
    expect(s.anteriores.map((x) => x.id)).toEqual(['p-vencido', 'rechazado', 'c-pasado'])
  })
  it('anteriores muestra como máximo 30', () => {
    const muchos = Array.from({ length: 40 }, (_, i) => turno(`r${i}`, 'rechazada', -i - 1, 0))
    expect(segmentarTurnos(muchos, AHORA).anteriores).toHaveLength(30)
  })
})

describe('tiempoRestante', () => {
  it.each([
    [iso(0.01), 'menos de 1 min'],
    [iso(-1), 'menos de 1 min'],
    [iso(0.5), '30 min'],
    [iso(2), '2 h'],
    [iso(2.25), '2 h 15 min'],
  ])('%s → %s', (venceEn, esperado) => {
    expect(tiempoRestante(venceEn, AHORA)).toBe(esperado)
  })
})
