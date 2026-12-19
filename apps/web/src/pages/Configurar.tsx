import { useCallback, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { FormularioDatos } from '../components/FormularioDatos'
import { GestorServicios } from '../components/GestorServicios'
import { PaginaNegocio } from '../components/PaginaNegocio'
import { Aviso, Boton, Marca } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useNegocio } from '../context/NegocioContext'
import { traducirError } from '../lib/errores'
import { PASOS_CONFIGURACION } from '../lib/negocio'
import { faltantesParaPublicar, paginaDesdeNegocio } from '../lib/pagina'
import type { Servicio } from '../lib/servicios'
import { supabase } from '../lib/supabase'

const TITULOS = ['Tu negocio', 'Tus servicios', 'Publicá tu página']

/** Asistente de configuración inicial: datos, servicios y publicación. */
export function Configurar() {
  const { cerrarSesion } = useAuth()
  const { negocio, refrescar } = useNegocio()
  const navigate = useNavigate()
  const [paso, setPaso] = useState(() => Math.min(negocio?.paso_configuracion ?? 0, PASOS_CONFIGURACION - 1) + 1)
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [error, setError] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const alCambiarServicios = useCallback((s: Servicio[]) => setServicios(s), [])

  if (!negocio) return null
  if (negocio.paso_configuracion >= PASOS_CONFIGURACION) return <Navigate to="/" replace />

  const activos = servicios.filter((s) => s.activo)
  const faltantes = faltantesParaPublicar(negocio, activos.length)

  /** Guarda el avance sin retroceder nunca. */
  async function guardarPaso(n: number): Promise<boolean> {
    if (!negocio) return false
    if (n <= negocio.paso_configuracion) return true
    const { error: err } = await supabase.from('negocios').update({ paso_configuracion: n }).eq('id', negocio.id)
    if (err) {
      setError(traducirError(err))
      return false
    }
    await refrescar()
    return true
  }

  async function avanzar(desde: number) {
    setError(null)
    setTrabajando(true)
    const ok = await guardarPaso(desde)
    setTrabajando(false)
    if (ok) setPaso(desde + 1)
  }

  async function terminar(publicar: boolean) {
    setError(null)
    setTrabajando(true)
    if (publicar) {
      const { error: err } = await supabase.rpc('publicar_negocio')
      if (err) {
        setTrabajando(false)
        setError(traducirError(err))
        return
      }
    }
    const ok = await guardarPaso(PASOS_CONFIGURACION)
    setTrabajando(false)
    if (ok) navigate('/', { replace: true })
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between">
        <Marca />
        <button type="button" onClick={() => void cerrarSesion()} className="text-sm text-apagado underline">
          Salir
        </button>
      </header>

      <nav aria-label="Progreso" className="mb-6">
        <p className="mb-2 text-sm font-medium text-apagado">
          Paso {paso} de {PASOS_CONFIGURACION}: {TITULOS[paso - 1]}
        </p>
        <ol className="flex gap-2">
          {TITULOS.map((t, i) => (
            <li
              key={t}
              aria-current={i + 1 === paso ? 'step' : undefined}
              className={`h-2 flex-1 rounded-full ${i + 1 <= paso ? 'degradado' : 'bg-linea'}`}
            >
              <span className="sr-only">{t}</span>
            </li>
          ))}
        </ol>
      </nav>

      <section className="rounded-2xl border border-linea bg-white p-5 shadow-sm sm:p-6">
        {paso === 1 && (
          <>
            <h1 className="text-xl font-semibold">Contanos de tu negocio</h1>
            <p className="mb-4 mt-1 text-sm text-apagado">
              Esto lo ven tus clientas en tu página. Tu WhatsApp es el medio para consultarte.
            </p>
            <FormularioDatos negocio={negocio} textoBoton="Guardar y seguir" alGuardar={() => void avanzar(1)} />
          </>
        )}

        {paso === 2 && (
          <>
            <h1 className="text-xl font-semibold">¿Qué servicios ofrecés?</h1>
            <p className="mb-4 mt-1 text-sm text-apagado">
              Cargá al menos uno, con su duración y su precio. Después podés agregar, cambiar o quitar los que quieras.
            </p>
            <GestorServicios negocioId={negocio.id} alCambiar={alCambiarServicios} />
            {error && (
              <div className="mt-4">
                <Aviso tipo="error">{error}</Aviso>
              </div>
            )}
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Boton variante="secundario" onClick={() => setPaso(1)}>
                Atrás
              </Boton>
              <Boton disabled={activos.length === 0 || trabajando} onClick={() => void avanzar(2)}>
                {activos.length === 0 ? 'Cargá un servicio para seguir' : 'Seguir'}
              </Boton>
            </div>
          </>
        )}

        {paso === 3 && (
          <>
            <h1 className="text-xl font-semibold">Así la ven tus clientas</h1>
            <p className="mb-4 mt-1 text-sm text-apagado">
              Revisala. Tu página está en borrador: nadie la ve hasta que la publiques.
            </p>
            <PaginaNegocio pagina={paginaDesdeNegocio(negocio, servicios)} />
            <p className="mt-4 text-sm">
              Tu enlace será <strong>/{negocio.slug}</strong>
            </p>
            {faltantes.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-700">
                {faltantes.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
            {error && (
              <div className="mt-4">
                <Aviso tipo="error">{error}</Aviso>
              </div>
            )}
            <div className="mt-5 flex flex-col gap-2">
              <Boton disabled={faltantes.length > 0 || trabajando} onClick={() => void terminar(true)}>
                {trabajando ? 'Un momento…' : 'Publicar mi página'}
              </Boton>
              <Boton variante="secundario" disabled={trabajando} onClick={() => void terminar(false)}>
                Publicar más tarde
              </Boton>
              <Boton variante="secundario" disabled={trabajando} onClick={() => setPaso(2)}>
                Atrás
              </Boton>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
