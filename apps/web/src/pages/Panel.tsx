import { Boton } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useNegocio } from '../context/NegocioContext'

export function Panel() {
  const { session, cerrarSesion } = useAuth()
  const { negocio } = useNegocio()
  if (!negocio) return null

  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-marca">{negocio.nombre}</h1>
          <p className="truncate text-sm text-slate-500">{session?.user.email}</p>
        </div>
        <div className="w-32 shrink-0">
          <Boton variante="secundario" onClick={() => void cerrarSesion()}>
            Salir
          </Boton>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Tu negocio está creado</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Enlace</dt>
            <dd className="font-medium">/{negocio.slug}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Zona horaria</dt>
            <dd className="font-medium">{negocio.zona_horaria}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Página</dt>
            <dd className="font-medium">
              {negocio.estado_publicacion === 'publicada' ? 'Publicada' : 'Borrador (no visible)'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Estado</dt>
            <dd className="font-medium">{negocio.estado_operativo === 'activo' ? 'Activo' : 'Pausado'}</dd>
          </div>
        </dl>
        <p className="mt-6 text-sm text-slate-600">
          Próximo paso (etapa 2): cargar tus servicios y publicar tu página.
        </p>
      </section>
    </div>
  )
}
