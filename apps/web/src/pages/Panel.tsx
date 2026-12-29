import { Boton, Marca } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useNegocio } from '../context/NegocioContext'

/** Panel de la profesional. En el hito 1.1 solo confirma que la cuenta y el negocio funcionan. */
export function Panel() {
  const { session, cerrarSesion } = useAuth()
  const { negocio } = useNegocio()
  if (!negocio) return null

  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between gap-4">
        <Marca />
        <div className="w-32 shrink-0">
          <Boton variante="secundario" onClick={() => void cerrarSesion()}>
            Cerrar sesión
          </Boton>
        </div>
      </header>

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
        </dl>
      </section>

      <p className="mt-4 text-sm text-apagado">
        Tu cuenta y tu negocio ya funcionan. Lo próximo: tus servicios y tu página pública.
      </p>
    </div>
  )
}
