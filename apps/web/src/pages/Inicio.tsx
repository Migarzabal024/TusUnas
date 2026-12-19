import { Link } from 'react-router-dom'
import { useNegocio } from '../context/NegocioContext'
import { ETIQUETA_MODALIDAD } from '../lib/negocio'
import { mostrarWhatsApp } from '../lib/telefono'

export function Inicio() {
  const { negocio } = useNegocio()
  if (!negocio) return null
  const publicada = negocio.estado_publicacion === 'publicada'

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-linea bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold">Hola, tu negocio está listo</h1>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-apagado">Tu enlace</dt>
            <dd className="font-medium">/{negocio.slug}</dd>
          </div>
          <div>
            <dt className="text-apagado">Tu página</dt>
            <dd className="font-medium">{publicada ? 'Publicada' : 'Borrador (no la ve nadie)'}</dd>
          </div>
          <div>
            <dt className="text-apagado">WhatsApp</dt>
            <dd className="font-medium">
              {negocio.contacto_whatsapp ? mostrarWhatsApp(negocio.contacto_whatsapp) : 'Sin cargar'}
            </dd>
          </div>
          <div>
            <dt className="text-apagado">Atendés</dt>
            <dd className="font-medium">{negocio.modalidades.map((m) => ETIQUETA_MODALIDAD[m]).join(' y ')}</dd>
          </div>
        </dl>
      </section>

      {!publicada && (
        <section className="rounded-2xl border border-marca/40 bg-marca-suave p-5">
          <p className="font-medium text-marca-oscuro">Tu página todavía no está publicada.</p>
          <Link to="/pagina" className="mt-1 inline-block text-sm font-semibold text-marca-oscuro underline">
            Revisala y publicala
          </Link>
        </section>
      )}

      <p className="text-sm text-apagado">
        Próximos pasos: horarios de atención (etapa 3), disponibilidad y reservas de tus clientas.
      </p>
    </div>
  )
}
