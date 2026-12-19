const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const turnstile = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined

/** Variables que faltan o están sin completar. Vacío si todo está bien. */
export const variablesFaltantes: string[] = []
if (!url || !url.startsWith('http')) variablesFaltantes.push('VITE_SUPABASE_URL')
if (!anonKey) variablesFaltantes.push('VITE_SUPABASE_ANON_KEY')

export const env = {
  supabaseUrl: url ?? '',
  supabaseAnonKey: anonKey ?? '',
  turnstileSiteKey: turnstile && turnstile.length > 0 ? turnstile : undefined,
}
