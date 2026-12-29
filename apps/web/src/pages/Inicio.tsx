import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useNegocio } from '../context/NegocioContext'
import { consultarTurnos } from '../lib/consultas'
import { segmentarTurnos } from '../lib/turnos'

/** Inicio del panel: datos de la cuenta y el negocio. */
export function Inicio() {
  const { session } = useAuth()
  const { negocio } = useNegocio()
  const [pendientes, setPendientes] = useState<number | null>(null)

  useEffect(() => {
    let vigente = true
    void consultarTurnos().then((r) => {
      if (vigente && r.turnos) setPendientes(segmentarTurnos(r.turnos).pendientes.length)
    })
    return () => {
      vigente = false
    }
  }, [])

  if (!negocio) return null
  const publicada = negocio.estado_publicacion === 'publicada'

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-linea bg-white p-6 shadow-sm" aria-labelledby="titulo-negocio">
        <h1 id="titulo-negocio" className="text-xl font-semibold">
          {negocio.nombre}
        </h1>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-apagado">Tu cuenta</dt>
            <dd className="break-all font-medium">{session?.user.email}</dd>
          </div>
          <div>
            <dt className="text-apagado">Tu enlace</dt>
            <dd className="font-medium">/{negocio.slug}</dd>
          </div>
          <div>
            <dt className="text-apagado">Zona horaria</dt>
            <dd className="font-medium">{negocio.zona_horaria}</dd>
          </div>
          <div>
            <dt className="text-apagado">Tu página</dt>
            <dd className="font-medium">{publicada ? 'Publicada' : 'Borrador (no la ve nadie)'}</dd>
          </div>
          <div>
            <dt className="text-apagado">Tu agenda</dt>
            <dd className="font-medium">{negocio.agenda_estado === 'habilitada' ? 'Habilitada' : 'Pausada'}</dd>
          </div>
        </dl>
      </section>

      {pendientes !== null && pendientes > 0 && (
        <Link
          to="/turnos"
          className="degradado block rounded-2xl px-4 py-3 text-center font-semibold text-white hover:opacity-90"
        >
          Tenés {pendientes} {pendientes === 1 ? 'pedido' : 'pedidos'} de turno para responder
        </Link>
      )}

      <p className="text-sm text-apagado">
        {publicada ? (
          <>
            Tu página está publicada. Podés ajustar tus{' '}
            <Link to="/servicios" className="font-semibold text-marca-oscuro underline">
              servicios
            </Link>{' '}
            y tu{' '}
            <Link to="/agenda" className="font-semibold text-marca-oscuro underline">
              agenda
            </Link>{' '}
            cuando quieras.
          </>
        ) : (
          <>
            Cargá tus{' '}
            <Link to="/servicios" className="font-semibold text-marca-oscuro underline">
              servicios
            </Link>{' '}
            y después publicá{' '}
            <Link to="/pagina" className="font-semibold text-marca-oscuro underline">
              tu página
            </Link>
            .
          </>
        )}
      </p>
    </div>
  )
}
