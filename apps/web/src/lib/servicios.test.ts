import { describe, expect, it } from 'vitest'
import {
  BORRADOR_VACIO,
  DURACIONES,
  aBorrador,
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
  it('las duraciones coinciden con la base (15 min a 8 h, de a 15)', () => {
    expect(DURACIONES[0]).toBe(15)
    expect(DURACIONES.at(-1)).toBe(480)
    expect(DURACIONES.every((n) => n % 15 === 0)).toBe(true)
  })
})

describe('validarServicio', () => {
  const bueno = { ...BORRADOR_VACIO, nombre: '  Semipermanente ', precio: '18.000' }

  it('acepta un servicio válido y lo normaliza', () => {
    expect(validarServicio(bueno)).toEqual({
      ok: true,
      valor: { nombre: 'Semipermanente', duracion_min: 60, precio: 18000 },
    })
  })
  it('informa cada campo inválido', () => {
    const r = validarServicio({ nombre: 'x', duracion: 50, precio: 'mucho' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(['duracion', 'nombre', 'precio'])
  })
  it('el precio es obligatorio', () => {
    expect(validarServicio({ ...bueno, precio: '' }).ok).toBe(false)
  })
  it('el precio 0 es válido', () => {
    expect(validarServicio({ ...bueno, precio: '0' }).ok).toBe(true)
  })
})

describe('aBorrador', () => {
  it('vuelve a armar el formulario desde un servicio guardado', () => {
    expect(
      aBorrador({
        id: '1',
        negocio_id: '2',
        nombre: 'Esculpidas',
        duracion_min: 150,
        precio: 25000.5,
        activo: true,
        creado_en: '',
      }),
    ).toEqual({ nombre: 'Esculpidas', duracion: 150, precio: '25000,5' })
  })
})
