import { describe, expect, it } from 'vitest'
import { limpiarSlugEscrito, slugValido, sugerirSlug } from './slug'

describe('sugerirSlug', () => {
  it('quita acentos y símbolos', () => {
    expect(sugerirSlug('Uñas de Carito')).toBe('unas-de-carito')
    expect(sugerirSlug('  Barbería & Co.  ')).toBe('barberia-co')
  })

  it('no supera 40 caracteres ni termina en guion', () => {
    const slug = sugerirSlug('a'.repeat(39) + ' b')
    expect(slug.length).toBeLessThanOrEqual(40)
    expect(slug.endsWith('-')).toBe(false)
  })

  it('devuelve vacío si no hay caracteres válidos', () => {
    expect(sugerirSlug('???')).toBe('')
  })
})

describe('limpiarSlugEscrito', () => {
  it('pasa a minúsculas y descarta caracteres no permitidos', () => {
    expect(limpiarSlugEscrito('Mi Negocio_1!')).toBe('minegocio1')
  })
})

describe('slugValido', () => {
  it('acepta los formatos permitidos', () => {
    expect(slugValido('carito')).toBe(true)
    expect(slugValido('mi-negocio-2')).toBe(true)
    expect(slugValido('abc')).toBe(true)
  })

  it('rechaza los formatos inválidos', () => {
    expect(slugValido('ab')).toBe(false)
    expect(slugValido('-abc')).toBe(false)
    expect(slugValido('abc-')).toBe(false)
    expect(slugValido('Abc')).toBe(false)
    expect(slugValido('con espacio')).toBe(false)
    expect(slugValido('a'.repeat(41))).toBe(false)
  })
})
