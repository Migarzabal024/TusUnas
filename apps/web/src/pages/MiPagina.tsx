import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PaginaNegocio } from '../components/PaginaNegocio'
import { Aviso, Boton } from '../components/ui'
import { useNegocio } from '../context/NegocioContext'
import { consultarAdicionales, consultarServicios } from '../lib/consultas'
import type { Adicional } from '../lib/adicionales'
import { traducirError } from '../lib/errores'
import { paginaDesdeNegocio } from '../lib/pagina'
import type { Servicio } from '../lib/servicios'
import { supabase } from '../lib/supabase'

export function MiPagina() {
  const { negocio, refrescar } = useNegocio()
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [adicionales, setAdicionales] = useState<Adicional[]>([])
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)

  const cargarServicios = useCallback(async () => {
    const [r, a] = await Promise.all([consultarServicios(), consultarAdicionales()])
    if (r.servicios) setServicios(r.servicios)
    else if (r.error) setError(r.error)
    if (a.adicionales) setAdicionales(a.adicionales)
  }, [])

  useEffect(() => {
    let vigente = true
    void Promise.all([consultarServicios(), consultarAdicionales()]).then(([r, a]) => {
      if (!vigente) return
      if (r.servicios) setServicios(r.servicios)
      else if (r.error) setError(r.error)
      if (a.adicionales) setAdicionales(a.adicionales)
    })
    return () => {
      vigente = false
    }
  }, [])
  if (!negocio) return null

  const publicada = negocio.estado_publicacion === 'publicada'
  const enlace = `${window.location.origin}/${negocio.slug}`
  const hayServicios = servicios.some((s) => s.activo)

  async function cambiarPublicacion(publicar: boolean) {
    setError(null)
    setAviso(null)
    setTrabajando(true)
    const { error: err } = await supabase.rpc(publicar ? 'publicar_negocio' : 'despublicar_negocio')
    if (err) {
      setError(traducirError(err))
      void cargarServicios()
    } else {
      await refrescar()
      setAviso(
        publicar
          ? 'Tu página ya está publicada. Cualquiera con el enlace la puede ver.'
          : 'Despublicaste tu página. Ya no la ve nadie.',
      )
    }
    setTrabajando(false)
  }

  async function copiar() {
    setError(null)
    try {
      await navigator.clipboard.writeText(enlace)
      setAviso('Enlace copiado.')
    } catch {
      setError('No se pudo copiar. Seleccioná el enlace y copialo a mano.')
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-linea bg-white p-5 shadow-sm">
        <h1 className="text-xl font-semibold">Mi página</h1>
        <p className="mt-2 text-sm">
          Estado:{' '}
          <strong className={publicada ? 'text-marca-oscuro' : 'text-apagado'}>
            {publicada ? 'Publicada' : 'Borrador (no la ve nadie)'}
          </strong>
        </p>
        <p className="mt-1 break-all text-sm text-apagado">
          Tu enlace: <span className="font-medium text-tinta">{enlace}</span>
        </p>

        {!publicada && !hayServicios && (
          <p className="mt-3 text-sm text-red-700">
            Para publicar, primero cargá al menos un servicio en{' '}
            <Link to="/servicios" className="font-semibold underline">
              Servicios
            </Link>
            .
          </p>
        )}

        {error && (
          <div className="mt-3">
            <Aviso tipo="error">{error}</Aviso>
          </div>
        )}
        {aviso && (
          <div className="mt-3">
            <Aviso tipo="info">{aviso}</Aviso>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {publicada ? (
            <>
              <Boton onClick={() => void copiar()}>Copiar enlace</Boton>
              <Boton variante="secundario" disabled={trabajando} onClick={() => void cambiarPublicacion(false)}>
                {trabajando ? 'Un momento…' : 'Despublicar'}
              </Boton>
            </>
          ) : (
            <Boton disabled={trabajando || !hayServicios} onClick={() => void cambiarPublicacion(true)}>
              {trabajando ? 'Publicando…' : 'Publicar mi página'}
            </Boton>
          )}
        </div>
        {publicada && (
          <p className="mt-3 text-sm">
            <a
              href={enlace}
              target="_blank"
              rel="noreferrer noopener"
              className="font-semibold text-marca-oscuro underline"
            >
              Ver mi página como la ve una clienta
            </a>
          </p>
        )}
      </section>

      <section aria-labelledby="titulo-vista-previa">
        <h2 id="titulo-vista-previa" className="mb-3 text-sm font-semibold text-apagado">
          Así la ve una clienta
        </h2>
        <PaginaNegocio pagina={paginaDesdeNegocio(negocio, servicios, adicionales)} />
      </section>
    </div>
  )
}
