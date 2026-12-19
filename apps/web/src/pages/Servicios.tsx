import { GestorServicios } from '../components/GestorServicios'
import { useNegocio } from '../context/NegocioContext'

export function Servicios() {
  const { negocio } = useNegocio()
  if (!negocio) return null
  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Servicios</h1>
        <p className="mt-1 text-sm text-apagado">
          Lo que ofrecés, con su duración y precio. Los cambios valen para los turnos nuevos; los ya reservados no se
          modifican.
        </p>
      </div>
      <GestorServicios negocioId={negocio.id} />
    </section>
  )
}
