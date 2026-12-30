import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PaginaNegocio } from '../components/PaginaNegocio'
import { Cargando, Marca, Pantalla } from '../components/ui'
import { traducirError } from '../lib/errores'
import type { PaginaPublica as Datos } from '../lib/pagina'
import { supabase } from '../lib/supabase'

type Estado =
  { tipo: 'cargando' } | { tipo: 'error'; mensaje: string } | { tipo: 'no-existe' } | { tipo: 'ok'; pagina: Datos }

/** Página pública de un negocio: /:slug. No exige sesión. */
export function PaginaPublica() {
  const { slug = '' } = useParams()
  const [resultado, setResultado] = useState<{ slug: string; estado: Estado } | null>(null)

  useEffect(() => {
    let vigente = true
    void supabase.rpc('pagina_publica', { p_slug: slug }).then(({ data, error }) => {
      if (!vigente) return
      if (error) setResultado({ slug, estado: { tipo: 'error', mensaje: traducirError(error) } })
      else if (!data) setResultado({ slug, estado: { tipo: 'no-existe' } })
      else {
        const pagina = data as Datos
        // Si la base todavía no tiene los adicionales (falta ejecutar la migración), se muestra sin ellos.
        setResultado({ slug, estado: { tipo: 'ok', pagina: { ...pagina, adicionales: pagina.adicionales ?? [] } } })
      }
    })
    return () => {
      vigente = false
    }
  }, [slug])

  const estado: Estado = resultado?.slug === slug ? resultado.estado : { tipo: 'cargando' }

  if (estado.tipo === 'cargando') return <Cargando />
  if (estado.tipo === 'ok') {
    return (
      <main className="min-h-screen px-4 py-6">
        <PaginaNegocio pagina={estado.pagina} conHorarios />
        <p className="mt-6 text-center text-xs text-apagado">
          Turnos con{' '}
          <Link to="/ingresar" className="font-semibold text-marca-oscuro">
            TusUñas
          </Link>
        </p>
      </main>
    )
  }
  return (
    <Pantalla>
      <div className="space-y-4 text-center">
        <Marca />
        <h1 className="text-xl font-semibold">
          {estado.tipo === 'error' ? 'No pudimos cargar la página' : 'No encontramos esta página'}
        </h1>
        <p className="text-sm text-apagado">
          {estado.tipo === 'error'
            ? estado.mensaje
            : 'Puede que el enlace esté mal escrito o que el negocio todavía no la haya publicado.'}
        </p>
      </div>
    </Pantalla>
  )
}
