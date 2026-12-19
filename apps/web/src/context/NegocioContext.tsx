/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { traducirError } from '../lib/errores'
import { COLUMNAS_NEGOCIO } from '../lib/negocio'
import type { Negocio } from '../lib/negocio'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

interface NegocioValue {
  negocio: Negocio | null
  cargando: boolean
  error: string | null
  recargar: () => Promise<void>
}

const NegocioContext = createContext<NegocioValue | null>(null)

async function consultarNegocio(): Promise<{ negocio: Negocio | null; error: string | null }> {
  // La RLS de la base devuelve solo el negocio del usuario (o ninguno).
  const { data, error } = await supabase
    .from('negocios')
    .select(COLUMNAS_NEGOCIO)
    .maybeSingle<Negocio>()
  if (error) return { negocio: null, error: traducirError(error) }
  return { negocio: data, error: null }
}

/** Debe montarse solo con sesión iniciada (lo garantiza RutaProtegida). */
export function NegocioProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [negocio, setNegocio] = useState<Negocio | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let activo = true
    void consultarNegocio().then((r) => {
      if (!activo) return
      setNegocio(r.negocio)
      setError(r.error)
      setCargando(false)
    })
    return () => {
      activo = false
    }
  }, [userId])

  const recargar = useCallback(async () => {
    setCargando(true)
    const r = await consultarNegocio()
    setNegocio(r.negocio)
    setError(r.error)
    setCargando(false)
  }, [])

  const value = useMemo<NegocioValue>(
    () => ({ negocio, cargando, error, recargar }),
    [negocio, cargando, error, recargar],
  )

  return <NegocioContext.Provider value={value}>{children}</NegocioContext.Provider>
}

export function useNegocio(): NegocioValue {
  const ctx = useContext(NegocioContext)
  if (!ctx) throw new Error('useNegocio debe usarse dentro de NegocioProvider')
  return ctx
}
