import { describe, expect, it } from 'vitest'
import {
  ADICIONALES,
  BORRADOR_VACIO,
  DURACIONES,
  formatoDuracion,
  formatoPrecio,
  parsearPrecio,
  validarServicio,
} from './servicios'

describe('parsearPrecio', () => {
  it.each([
    ['18000', 18000],
    ['18.000', 18000],
    ['$ 18.000', 18000],
    ['18000,50', 18000.5],
    ['18.000,5', 18000.5],
    ['1.250.000', 1250000],
    ['0', 0],
    ['2500.5', 2500.5],
  ])('%s → %s', (texto, esperado) => {
    expect(parsearPrecio(texto)).toBe(esperado)
  })
  it.each(['', 'abc', '-5', '18,000,00', '1.2.3', '100000000', '12,345'])('rechaza "%s"', (texto) => {
    expect(parsearPrecio(texto)).toBeNull()
  })
})

describe('formatos', () => {
  it('duración', () => {
    expect(formatoDuracion(15)).toBe('15 min')
    expect(formatoDuracion(60)).toBe('1 h')
    expect(formatoDuracion(135)).toBe('2 h 15 min')
  })
  it('precio', () => {
    expect(formatoPrecio(18000)).toBe('$ 18.000')
    expect(formatoPrecio(18000.5)).toBe('$ 18.000,50')
  })
  it('las opciones coinciden con la base', () => {
    expect(DURACIONES[0]).toBe(15)
    expect(DURACIONES.at(-1)).toBe(480)
    expect(ADICIONALES[0]).toBe(0)
    expect(ADICIONALES.at(-1)).toBe(120)
    expect([...DURACIONES, ...ADICIONALES].every((n) => n % 15 === 0)).toBe(true)
  })
})

describe('validarServicio', () => {
  const bueno = { ...BORRADOR_VACIO, nombre: '  Semipermanente ', precio: '18.000' }

  it('acepta un servicio válido y lo normaliza', () => {
    const r = validarServicio(bueno)
    expect(r).toEqual({
      ok: true,
      valor: { nombre: 'Semipermanente', descripcion: null, duracion_min: 60, tiempo_adicional_min: 0, precio: 18000 },
    })
  })
  it('informa cada campo inválido', () => {
    const r = validarServicio({ nombre: 'x', descripcion: 'y'.repeat(301), duracion: 50, adicional: 10, precio: 'mucho' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(['adicional', 'descripcion', 'duracion', 'nombre', 'precio'])
  })
  it('el precio es obligatorio', () => {
    const r = validarServicio({ ...bueno, precio: '' })
    expect(r.ok).toBe(false)
  })
})
