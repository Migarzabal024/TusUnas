import { describe, expect, it } from 'vitest'
import {
  celdaDePosicion,
  diaDeSemana,
  diasDeLaSemana,
  enZona,
  lunesDe,
  rangoDeCeldas,
  rangoPorDefecto,
  segmentoEnDia,
  tituloSemana,
} from './calendario'

const BA = 'America/Argentina/Buenos_Aires'

describe('semana', () => {
  it('numera los días como la base', () => {
    expect(diaDeSemana('2026-12-28')).toBe(1) // lunes
    expect(diaDeSemana('2026-12-31')).toBe(4) // jueves
    expect(diaDeSemana('2027-01-03')).toBe(7) // domingo
  })
  it('encuentra el lunes de cualquier día, incluso cruzando de año', () => {
    expect(lunesDe('2026-12-28')).toBe('2026-12-28')
    expect(lunesDe('2026-12-31')).toBe('2026-12-28')
    expect(lunesDe('2027-01-03')).toBe('2026-12-28')
    expect(lunesDe('2027-01-04')).toBe('2027-01-04')
  })
  it('arma siete días seguidos', () => {
    expect(diasDeLaSemana('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ])
  })
  it('titula la semana', () => {
    expect(tituloSemana('2026-12-28')).toBe('28 dic – 3 ene')
  })
})

describe('instantes en la zona del negocio', () => {
  it('convierte UTC a hora de Buenos Aires (UTC-3)', () => {
    expect(enZona('2026-12-31T12:00:00Z', BA)).toEqual({
      fecha: '2026-12-31',
      min: 540,
    })
  })
  it('puede cambiar de día', () => {
    expect(enZona('2027-01-01T01:30:00Z', BA)).toEqual({
      fecha: '2026-12-31',
      min: 22 * 60 + 30,
    })
  })
  it('la medianoche es 00:00 y no 24:00', () => {
    expect(enZona('2027-01-01T03:00:00Z', BA)).toEqual({
      fecha: '2027-01-01',
      min: 0,
    })
  })
})

describe('segmentos por día', () => {
  const ini = { fecha: '2026-12-31', min: 600 }
  it('un intervalo dentro del día', () => {
    expect(segmentoEnDia(ini, { fecha: '2026-12-31', min: 660 }, '2026-12-31')).toEqual({ desde: 600, hasta: 660 })
  })
  it('no toca otros días', () => {
    expect(segmentoEnDia(ini, { fecha: '2026-12-31', min: 660 }, '2027-01-01')).toBeNull()
    expect(segmentoEnDia(ini, { fecha: '2026-12-31', min: 660 }, '2026-12-30')).toBeNull()
  })
  it('un bloqueo de varios días se corta por día', () => {
    const fin = { fecha: '2027-01-02', min: 480 }
    expect(segmentoEnDia(ini, fin, '2026-12-31')).toEqual({
      desde: 600,
      hasta: 1440,
    })
    expect(segmentoEnDia(ini, fin, '2027-01-01')).toEqual({
      desde: 0,
      hasta: 1440,
    })
    expect(segmentoEnDia(ini, fin, '2027-01-02')).toEqual({
      desde: 0,
      hasta: 480,
    })
  })
  it('un bloqueo de todo el día no deja un resto al día siguiente', () => {
    const dia = { fecha: '2026-12-31', min: 0 }
    const fin = { fecha: '2027-01-01', min: 0 }
    expect(segmentoEnDia(dia, fin, '2026-12-31')).toEqual({
      desde: 0,
      hasta: 1440,
    })
    expect(segmentoEnDia(dia, fin, '2027-01-01')).toBeNull()
  })
})

describe('selección con el mouse o el dedo', () => {
  it('arrastrar hacia abajo o hacia arriba da el mismo rango', () => {
    expect(rangoDeCeldas(36, 47)).toEqual({ desde: 540, hasta: 720 })
    expect(rangoDeCeldas(47, 36)).toEqual({ desde: 540, hasta: 720 })
  })
  it('una sola celda dura 15 minutos', () => {
    expect(rangoDeCeldas(36, 36)).toEqual({ desde: 540, hasta: 555 })
  })
  it('nunca se sale del día', () => {
    expect(rangoDeCeldas(-5, 200)).toEqual({ desde: 0, hasta: 1440 })
  })
  it('un toque suelto propone una hora', () => {
    expect(rangoPorDefecto(36)).toEqual({ desde: 540, hasta: 600 })
    expect(rangoPorDefecto(95)).toEqual({ desde: 1425, hasta: 1440 })
  })
  it('traduce la posición a una celda', () => {
    expect(celdaDePosicion(0, 14)).toBe(0)
    expect(celdaDePosicion(14, 14)).toBe(1)
    expect(celdaDePosicion(13.9, 14)).toBe(0)
    expect(celdaDePosicion(5000, 14)).toBe(95)
    expect(celdaDePosicion(-20, 14)).toBe(0)
  })
})
