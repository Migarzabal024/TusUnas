import { describe, expect, it } from 'vitest'
import { enlaceWhatsApp, mostrarWhatsApp, normalizarWhatsApp } from './telefono'

describe('normalizarWhatsApp', () => {
  it.each([
    ['1155551111', '5491155551111'],
    ['11 5555-1111', '5491155551111'],
    ['011 5555 1111', '5491155551111'],
    ['011 15 5555 1111', '5491155551111'],
    ['+54 9 11 5555 1111', '5491155551111'],
    ['+54 11 5555 1111', '5491155551111'],
    ['5491155551111', '5491155551111'],
    ['0054 9 351 555 1234', '5493515551234'],
    ['0351 15 555 1234', '5493515551234'],
    ['(0341) 15-555-1234', '5493415551234'],
  ])('%s → %s', (entrada, esperado) => {
    expect(normalizarWhatsApp(entrada)).toBe(esperado)
  })

  it.each(['', '   ', 'abc', '12345', '55551111', '123456789012345678'])('rechaza "%s"', (entrada) => {
    expect(normalizarWhatsApp(entrada)).toBeNull()
  })

  it('respeta números de otros países con +', () => {
    expect(normalizarWhatsApp('+598 99 123 456')).toBe('59899123456')
    expect(normalizarWhatsApp('+1 2')).toBeNull()
  })

  it('el resultado siempre cumple la restricción de la base', () => {
    for (const e of ['1155551111', '+598 99 123 456', '0351 15 555 1234']) {
      expect(normalizarWhatsApp(e)).toMatch(/^[0-9]{10,15}$/)
    }
  })
})

describe('mostrarWhatsApp / enlaceWhatsApp', () => {
  it('formatea un móvil argentino', () => {
    expect(mostrarWhatsApp('5491155551111')).toBe('+54 9 11 5555-1111')
    expect(mostrarWhatsApp('5493515551234')).toBe('+54 9 351 555-1234')
  })
  it('arma el enlace', () => {
    expect(enlaceWhatsApp('5491155551111')).toBe('https://wa.me/5491155551111')
    expect(enlaceWhatsApp('5491155551111', 'Hola, quiero un turno')).toBe(
      'https://wa.me/5491155551111?text=Hola%2C%20quiero%20un%20turno',
    )
  })
})
