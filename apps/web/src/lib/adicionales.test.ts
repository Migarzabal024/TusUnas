import { describe, expect, it } from 'vitest'
import { DURACIONES_EXTRA, formatoExtra, totalesConAdicionales, validarAdicional } from './adicionales'

describe('formatoExtra', () => {
  it('muestra precio y tiempo', () => {
    expect(formatoExtra(3000, 30)).toBe('+ $ 3.000 · + 30 min')
  })
  it('muestra solo lo que suma', () => {
    expect(formatoExtra(1500, 0)).toBe('+ $ 1.500')
    expect(formatoExtra(0, 60)).toBe('+ 1 h')
  })
})

describe('validarAdicional', () => {
  it('acepta precio y tiempo', () => {
    expect(validarAdicional({ nombre: ' Diseño ', precio: '3.000', duracion: 30 })).toEqual({
      ok: true,
      valor: { nombre: 'Diseño', precio_extra: 3000, duracion_extra_min: 30 },
    })
  })
  it('acepta solo precio o solo tiempo', () => {
    expect(validarAdicional({ nombre: 'Piedras', precio: '1500', duracion: 0 }).ok).toBe(true)
    expect(validarAdicional({ nombre: 'Largo', precio: '', duracion: 60 })).toEqual({
      ok: true,
      valor: { nombre: 'Largo', precio_extra: 0, duracion_extra_min: 60 },
    })
  })
  it('rechaza uno que no suma nada', () => {
    const r = validarAdicional({ nombre: 'Nada', precio: '', duracion: 0 })
    expect(r.ok).toBe(false)
    expect(validarAdicional({ nombre: 'Nada', precio: '0', duracion: 0 }).ok).toBe(false)
  })
  it('rechaza nombre corto o largo, precio inválido y tiempo fuera de rango', () => {
    expect(validarAdicional({ nombre: 'A', precio: '100', duracion: 0 }).ok).toBe(false)
    expect(validarAdicional({ nombre: 'x'.repeat(81), precio: '100', duracion: 0 }).ok).toBe(false)
    expect(validarAdicional({ nombre: 'Ok', precio: 'abc', duracion: 0 }).ok).toBe(false)
    expect(validarAdicional({ nombre: 'Ok', precio: '100', duracion: 10 }).ok).toBe(false)
    expect(validarAdicional({ nombre: 'Ok', precio: '100', duracion: 255 }).ok).toBe(false)
  })
  it('ofrece de 0 a 240 minutos de a 15', () => {
    expect(DURACIONES_EXTRA[0]).toBe(0)
    expect(DURACIONES_EXTRA.at(-1)).toBe(240)
    expect(DURACIONES_EXTRA.every((d) => d % 15 === 0)).toBe(true)
  })
})

describe('totalesConAdicionales', () => {
  it('suma precio y tiempo como la base', () => {
    expect(
      totalesConAdicionales({ precio: 18000, duracion_min: 60 }, [
        { precio_extra: 3000, duracion_extra_min: 30 },
        { precio_extra: 2000, duracion_extra_min: 15 },
      ]),
    ).toEqual({ precio: 23000, duracion_min: 105 })
  })
  it('sin adicionales deja el servicio igual', () => {
    expect(totalesConAdicionales({ precio: 9000, duracion_min: 30 }, [])).toEqual({ precio: 9000, duracion_min: 30 })
  })
})
