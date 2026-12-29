import { describe, expect, it } from 'vitest'
import { limpiarUrlSupabase } from './env'

describe('limpiarUrlSupabase', () => {
  it.each([
    ['https://abc.supabase.co', 'https://abc.supabase.co'],
    ['https://abc.supabase.co/', 'https://abc.supabase.co'],
    ['https://abc.supabase.co/rest/v1', 'https://abc.supabase.co'],
    ['https://abc.supabase.co/rest/v1/', 'https://abc.supabase.co'],
    ['  https://abc.supabase.co/auth/v1  ', 'https://abc.supabase.co'],
    ['', ''],
  ])('%s', (entrada, esperado) => {
    expect(limpiarUrlSupabase(entrada)).toBe(esperado)
  })
})
