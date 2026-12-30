import { GestorAdicionales } from '../components/GestorAdicionales'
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
          Lo que ofrecés, con su duración y precio. Si dejás de hacer uno, lo quitás; no se borra y lo podés restaurar.
        </p>
      </div>
      <GestorServicios negocioId={negocio.id} />

      <div className="border-t border-linea pt-6">
        <h2 className="text-lg font-semibold">Adicionales</h2>
        <p className="mt-1 text-sm text-apagado">
          Extras que tu clienta puede sumar a cualquier servicio, por ejemplo un diseño o retirar el esmalte. Cada uno
          suma un monto, un tiempo extra o las dos cosas, y el turno dura y cuesta el total.
        </p>
      </div>
      <GestorAdicionales negocioId={negocio.id} />
    </section>
  )
}
