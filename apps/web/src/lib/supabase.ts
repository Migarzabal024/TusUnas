import { createClient } from '@supabase/supabase-js'
import { env } from './env'

// Si faltan las variables, App.tsx muestra una pantalla de configuración y este
// cliente nunca se usa. Se crea con valores inertes para no romper la carga.
export const supabase = createClient(
  env.supabaseUrl || 'http://localhost:54321',
  env.supabaseAnonKey || 'sin-configurar',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
)
