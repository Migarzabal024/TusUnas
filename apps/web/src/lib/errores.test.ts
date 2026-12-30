import { describe, expect, it } from 'vitest'
import { traducirError } from './errores'

describe('traducirError', () => {
  it('traduce los códigos de la base', () => {
    expect(traducirError({ message: 'slug_en_uso' })).toMatch(/ya está en uso/)
    expect(traducirError(new Error('ya_tiene_negocio'))).toMatch(/ya tiene un negocio/)
    expect(traducirError({ message: 'slug_reservado' })).toMatch(/no está disponible/)
  })

  it('traduce los errores de servicios y de publicación', () => {
    expect(
      traducirError({ message: 'duplicate key value violates unique constraint "servicios_nombre_activo_unico"' }),
    ).toMatch(/Ya tenés un servicio activo/)
    expect(traducirError({ message: 'demasiados_servicios' })).toMatch(/100 servicios/)
    expect(traducirError({ message: 'falta_servicio' })).toMatch(/al menos un servicio/)
    expect(traducirError({ message: 'publicada_sin_servicios' })).toMatch(/último servicio/)
    expect(traducirError({ message: 'new row violates check constraint "servicios_duracion_min_check"' })).toMatch(
      /Revisá los datos del servicio/,
    )
  })

  it('traduce los errores de adicionales', () => {
    expect(
      traducirError({ message: 'duplicate key value violates unique constraint "adicionales_nombre_activo_unico"' }),
    ).toMatch(/Ya tenés un adicional activo/)
    expect(traducirError({ message: 'demasiados_adicionales' })).toMatch(/50 adicionales/)
    expect(traducirError({ message: 'adicional_no_disponible' })).toMatch(/ya no está disponible/)
    expect(traducirError({ message: 'turno_demasiado_largo' })).toMatch(/más de 8 horas/)
    expect(traducirError({ message: 'new row violates check constraint "adicionales_precio_extra_check"' })).toMatch(
      /Revisá los datos del adicional/,
    )
  })

  it('traduce los errores de agenda y bloqueos', () => {
    expect(traducirError({ message: 'falta_horario' })).toMatch(/al menos un horario/)
    expect(traducirError({ message: 'agenda_sin_horarios' })).toMatch(/último horario/)
    expect(traducirError({ message: 'rango_superpuesto' })).toMatch(/se superpone/)
    expect(traducirError({ message: 'demasiados_rangos' })).toMatch(/hasta 5/)
    expect(traducirError({ message: 'bloqueo_pasado' })).toMatch(/ya terminó/)
    expect(traducirError({ message: 'bloqueo_invalido' })).toMatch(/Revisá el bloqueo/)
    expect(traducirError({ message: 'demasiados_bloqueos' })).toMatch(/200 bloqueos/)
  })

  it('traduce los errores de pedidos de turno', () => {
    expect(traducirError({ message: 'horario_no_disponible' })).toMatch(/ya no está disponible/)
    expect(traducirError({ message: 'horario_ocupado' })).toMatch(/acaba de ser tomado/)
    expect(traducirError({ message: 'datos_invalidos' })).toMatch(/nombre y tu teléfono/)
    expect(traducirError({ message: 'demasiados_pedidos' })).toMatch(/demasiados pedidos/)
    expect(traducirError({ message: 'demasiados_pendientes' })).toMatch(/sin responder/)
    expect(traducirError({ message: 'turno_vencido' })).toMatch(/ya venció/)
    expect(traducirError({ message: 'turno_no_pendiente' })).toMatch(/ya fue respondido/)
    expect(traducirError({ message: 'Anonymous sign-ins are disabled' })).toMatch(/ingresos anónimos/)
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
    expect(traducirError(new Error('For security purposes, you can only request this after 45 seconds.'))).toMatch(
      /demasiados intentos/,
    )
  })

  it('traduce errores de red', () => {
    expect(traducirError(new TypeError('Failed to fetch'))).toMatch(/conexión/)
  })

  it('usa un mensaje genérico para lo desconocido', () => {
    expect(traducirError(undefined)).toMatch(/inesperado/)
    expect(traducirError({ message: 'algo raro' })).toMatch(/inesperado/)
  })
})
