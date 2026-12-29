import { describe, expect, it } from 'vitest'
import {
  MINUTOS_DESDE,
  MINUTOS_HASTA,
  formatoFechaHora,
  formatoMinutos,
  hoyEnZona,
  ordenarHorarios,
  sugerirRango,
  sumarDias,
  validarBloqueo,
  validarRango,
} from './agenda'

describe('formatoMinutos', () => {
  it.each([
    [0, '00:00'],
    [540, '09:00'],
    [555, '09:15'],
    [1425, '23:45'],
    [1440, '24:00'],
  ])('%s → %s', (min, esperado) => {
    expect(formatoMinutos(min)).toBe(esperado)
  })
})

describe('opciones de hora', () => {
  it('coinciden con la base: de a 15 minutos, inicio 00:00 a 23:45, fin 00:15 a 24:00', () => {
    expect(MINUTOS_DESDE[0]).toBe(0)
    expect(MINUTOS_DESDE.at(-1)).toBe(1425)
    expect(MINUTOS_HASTA[0]).toBe(15)
    expect(MINUTOS_HASTA.at(-1)).toBe(1440)
    expect([...MINUTOS_DESDE, ...MINUTOS_HASTA].every((n) => n % 15 === 0)).toBe(true)
  })
})

describe('horarios', () => {
  const h = (dia: number, d: number, f: number) => ({ id: `${dia}-${d}`, dia_semana: dia, desde_min: d, hasta_min: f })
  it('se ordenan por día y por hora', () => {
    const r = ordenarHorarios([h(3, 900, 1020), h(1, 540, 720), h(3, 540, 720)])
    expect(r.map((x) => x.id)).toEqual(['1-540', '3-540', '3-900'])
  })
  it('el rango sugerido arranca donde termina el último del día', () => {
    expect(sugerirRango([])).toEqual({ desde: 540, hasta: 780 })
    expect(sugerirRango([h(1, 540, 720)])).toEqual({ desde: 720, hasta: 960 })
    expect(sugerirRango([h(1, 0, 1440)])).toEqual({ desde: 1425, hasta: 1440 })
  })
  it('el fin debe ser posterior al inicio', () => {
    expect(validarRango(540, 540)).not.toBeNull()
    expect(validarRango(600, 540)).not.toBeNull()
    expect(validarRango(540, 600)).toBeNull()
  })
})

describe('validarBloqueo', () => {
  const base = { fechaDesde: '2027-01-10', minDesde: 540, fechaHasta: '2027-01-10', minHasta: 600, todoElDia: false, motivo: '' }
  it('acepta un bloqueo de unas horas', () => {
    expect(validarBloqueo({ ...base, motivo: '  Trámite ' })).toEqual({
      ok: true,
      valor: { p_fecha_desde: '2027-01-10', p_min_desde: 540, p_fecha_hasta: '2027-01-10', p_min_hasta: 600, p_motivo: 'Trámite' },
    })
  })
  it('todo el día va de las 00:00 a las 24:00, aunque queden horas elegidas', () => {
    const r = validarBloqueo({ ...base, todoElDia: true, fechaHasta: '2027-01-20', minDesde: 700, minHasta: 100 })
    expect(r).toMatchObject({ ok: true, valor: { p_min_desde: 0, p_min_hasta: 1440, p_fecha_hasta: '2027-01-20', p_motivo: null } })
  })
  it('rechaza fechas inválidas, al revés o con la hora de fin anterior', () => {
    expect(validarBloqueo({ ...base, fechaDesde: '' }).ok).toBe(false)
    expect(validarBloqueo({ ...base, fechaHasta: '2027-01-09' }).ok).toBe(false)
    expect(validarBloqueo({ ...base, minHasta: 540 }).ok).toBe(false)
    expect(validarBloqueo({ ...base, motivo: 'x'.repeat(101) }).ok).toBe(false)
  })
  it('un bloqueo de varios días puede terminar a una hora anterior a la de inicio', () => {
    expect(validarBloqueo({ ...base, fechaHasta: '2027-01-11', minDesde: 900, minHasta: 600 }).ok).toBe(true)
  })
})

describe('fechas en la zona del negocio', () => {
  it('hoy depende de la zona', () => {
    const instante = new Date('2027-01-01T01:30:00Z') // 22:30 del 31/12 en Buenos Aires
    expect(hoyEnZona('America/Argentina/Buenos_Aires', instante)).toBe('2026-12-31')
    expect(hoyEnZona('UTC', instante)).toBe('2027-01-01')
  })
  it('suma días cruzando mes y año', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(sumarDias('2027-03-01', -1)).toBe('2027-02-28')
  })
  it('muestra la hora del negocio', () => {
    expect(formatoFechaHora('2027-01-10T13:00:00Z', 'America/Argentina/Buenos_Aires')).toMatch(/10:00/)
  })
})
