import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FormularioDatos } from '../components/FormularioDatos'
import { PaginaNegocio } from '../components/PaginaNegocio'
import { Aviso, Boton } from '../components/ui'
import { useNegocio } from '../context/NegocioContext'
import { consultarServicios } from '../lib/consultas'
import { traducirError } from '../lib/errores'
import { faltantesParaPublicar, paginaDesdeNegocio } from '../lib/pagina'
import type { Servicio } from '../lib/servicios'
import { supabase } from '../lib/supabase'

export function MiPagina() {
  const { negocio, refrescar } = useNegocio()
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [error, setError] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    let vigente = true
    void consultarServicios().then((r) => {
      if (vigente && r.servicios) setServicios(r.servicios)
    })
    return () => {
      vigente = false
    }
  }, [])
  if (!negocio) return null

  const publicada = negocio.estado_publicacion === 'publicada'
  const enlace = `${window.location.origin}/${negocio.slug}`
  const faltantes = faltantesParaPublicar(negocio, servicios.filter((s) => s.activo).length)

  async function cambiarPublicacion(publicar: boolean) {
    setError(null)
    setTrabajando(true)
    const { error: err } = await supabase.rpc(publicar ? 'publicar_negocio' : 'despublicar_negocio')
    if (err) setError(traducirError(err))
    else await refrescar()
    setTrabajando(false)
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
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
        {faltantes.length > 0 && !publicada && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-700">
            {faltantes.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
        {error && (
          <div className="mt-3">
            <Aviso tipo="error">{error}</Aviso>
          </div>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {publicada ? (
            <>
              <Boton onClick={() => void copiar()}>{copiado ? '¡Enlace copiado!' : 'Copiar enlace'}</Boton>
              <Boton variante="secundario" disabled={trabajando} onClick={() => void cambiarPublicacion(false)}>
                Despublicar
              </Boton>
            </>
          ) : (
            <Boton disabled={trabajando || faltantes.length > 0} onClick={() => void cambiarPublicacion(true)}>
              {trabajando ? 'Un momento…' : 'Publicar mi página'}
            </Boton>
          )}
        </div>
        {publicada && (
          <p className="mt-2 text-xs text-apagado">
            Si la despublicás, el enlace deja de funcionar hasta que vuelvas a publicarla.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-linea bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Datos de tu negocio</h2>
        <FormularioDatos negocio={negocio} textoBoton="Guardar cambios" />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Vista previa</h2>
        <p className="mb-3 text-sm text-apagado">Así la ven tus clientas.</p>
        <PaginaNegocio pagina={paginaDesdeNegocio(negocio, servicios)} />
        <p className="mt-3 text-sm text-apagado">
          Para cambiar tus servicios, andá a{' '}
          <Link to="/servicios" className="font-semibold text-marca-oscuro underline">
            Servicios
          </Link>
          .
        </p>
      </section>
    </div>
  )
}
