import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Marca } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useNegocio } from '../context/NegocioContext'
import { traducirError } from '../lib/errores'
import type { EstadoSlug } from '../lib/negocio'
import { limpiarSlugEscrito, slugValido, sugerirSlug } from '../lib/slug'
import { supabase } from '../lib/supabase'

const MENSAJES_SLUG: Record<EstadoSlug, string> = {
  ok: 'Disponible',
  invalido: 'Usá de 3 a 40 letras, números o guiones, sin guion al inicio ni al final.',
  reservado: 'Ese enlace no está disponible. Probá con otro.',
  en_uso: 'Ese enlace ya está en uso. Probá con otro.',
}

export function CrearNegocio() {
  const { cerrarSesion } = useAuth()
  const { negocio, cargando, recargar } = useNegocio()
  const [nombre, setNombre] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEditado, setSlugEditado] = useState(false)
  const [remoto, setRemoto] = useState<{ slug: string; estado: EstadoSlug } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // El formato se valida al instante en el navegador; la disponibilidad se
  // consulta a la base esperando a que la persona deje de escribir.
  const estadoSlug: EstadoSlug | 'verificando' | null =
    slug === ''
      ? null
      : !slugValido(slug)
        ? 'invalido'
        : remoto?.slug === slug
          ? remoto.estado
          : 'verificando'

  useEffect(() => {
    if (slug === '' || !slugValido(slug)) return
    let vigente = true
    const id = window.setTimeout(async () => {
      const { data, error: err } = await supabase.rpc('slug_disponible', { p_slug: slug })
      if (!vigente) return // llegó tarde: la persona ya escribió otra cosa
      if (err) {
        setError(traducirError(err))
        return
      }
      setRemoto({ slug, estado: data as EstadoSlug })
    }, 400)
    return () => {
      vigente = false
      window.clearTimeout(id)
    }
  }, [slug])

  if (cargando) return <Cargando />
  if (negocio) return <Navigate to="/" replace />

  function alCambiarNombre(valor: string) {
    setNombre(valor)
    if (!slugEditado) setSlug(sugerirSlug(valor))
  }

  async function crear(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (nombre.trim().length < 2) {
      setError('Escribí el nombre de tu negocio.')
      return
    }
    if (estadoSlug !== 'ok') {
      setError('Elegí un enlace disponible.')
      return
    }
    setEnviando(true)
    const { error: err } = await supabase.rpc('crear_negocio', {
      p_nombre: nombre.trim(),
      p_slug: slug,
    })
    if (err) {
      setEnviando(false)
      setError(traducirError(err))
      return
    }
    await recargar() // al haber negocio, esta pantalla redirige sola al panel
    setEnviando(false)
  }

  return (
    <Pantalla>
      <h1 className="mb-6 text-center">
        <Marca tamano="grande" />
      </h1>
      <Tarjeta>
        <form onSubmit={crear} className="space-y-4" noValidate>
          <div>
            <h2 className="text-xl font-semibold">Creá tu negocio</h2>
            <p className="mt-1 text-sm text-slate-600">
              Es el nombre que van a ver tus clientas. Después podés completar el resto.
            </p>
          </div>

          <div>
            <label htmlFor="nombre" className="mb-1 block text-sm font-medium">
              Nombre del negocio
            </label>
            <input
              id="nombre"
              type="text"
              autoComplete="organization"
              autoFocus
              maxLength={80}
              value={nombre}
              onChange={(e) => alCambiarNombre(e.target.value)}
              className="w-full rounded-xl border border-linea px-3 py-3 text-base focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/30"
              placeholder="Uñas de Carito"
            />
          </div>

          <div>
            <label htmlFor="slug" className="mb-1 block text-sm font-medium">
              Enlace de tu página
            </label>
            <input
              id="slug"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={40}
              value={slug}
              onChange={(e) => {
                setSlugEditado(true)
                setSlug(limpiarSlugEscrito(e.target.value))
              }}
              aria-describedby="slug-ayuda"
              className="w-full rounded-xl border border-linea px-3 py-3 text-base focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/30"
              placeholder="unas-de-carito"
            />
            <p id="slug-ayuda" aria-live="polite" className="mt-1 min-h-5 text-sm">
              {estadoSlug === 'verificando' && <span className="text-slate-500">Verificando…</span>}
              {estadoSlug === 'ok' && <span className="text-marca-oscuro">✓ {MENSAJES_SLUG.ok}</span>}
              {estadoSlug && estadoSlug !== 'ok' && estadoSlug !== 'verificando' && (
                <span className="text-red-700">{MENSAJES_SLUG[estadoSlug]}</span>
              )}
            </p>
            <p className="text-xs text-slate-500">
              Después no se puede cambiar, porque es el enlace que vas a compartir.
            </p>
          </div>

          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton type="submit" disabled={enviando || estadoSlug !== 'ok' || nombre.trim().length < 2}>
            {enviando ? 'Creando…' : 'Crear mi negocio'}
          </Boton>
          <button
            type="button"
            onClick={() => void cerrarSesion()}
            className="w-full text-center text-sm text-slate-600 underline"
          >
            Salir
          </button>
        </form>
      </Tarjeta>
    </Pantalla>
  )
}
