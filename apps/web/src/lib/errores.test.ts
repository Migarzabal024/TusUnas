import { describe, expect, it } from 'vitest'
import { traducirError } from './errores'

describe('traducirError', () => {
  it('traduce los códigos de la base', () => {
    expect(traducirError({ message: 'slug_en_uso' })).toMatch(/ya está en uso/)
    expect(traducirError(new Error('ya_tiene_negocio'))).toMatch(/ya tiene un negocio/)
    expect(traducirError({ message: 'slug_reservado' })).toMatch(/no está disponible/)
  })

  it('traduce los permisos de la base', () => {
    expect(traducirError({ message: 'new row violates row-level security policy' })).toMatch(/permiso/)
    expect(traducirError({ message: 'permission denied for table negocios' })).toMatch(/permiso/)
  })

  it('no confunde una clave mal cargada con un código incorrecto', () => {
    expect(traducirError({ message: 'Invalid API key' })).toMatch(/VITE_SUPABASE_ANON_KEY/)
    expect(traducirError({ message: 'No API key found in request' })).toMatch(/VITE_SUPABASE_ANON_KEY/)
    expect(traducirError({ message: 'Error sending confirmation email' })).toMatch(/SMTP/)
    expect(traducirError({ message: 'Email address "x" is invalid' })).toMatch(/email no es válido/)
  })

  it('traduce errores de código de ingreso', () => {
    expect(traducirError(new Error('Token has expired or is invalid'))).toMatch(/código/)
  })

  it('traduce límites de envío', () => {
    expect(
      traducirError(new Error('For security purposes, you can only request this after 45 seconds.')),
    ).toMatch(/demasiados intentos/)
  })

  it('traduce errores de red', () => {
    expect(traducirError(new TypeError('Failed to fetch'))).toMatch(/conexión/)
  })

  it('usa un mensaje genérico para lo desconocido', () => {
    expect(traducirError(undefined)).toMatch(/inesperado/)
    expect(traducirError({ message: 'algo raro' })).toMatch(/inesperado/)
  })
})
