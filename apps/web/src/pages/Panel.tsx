import { NavLink, Navigate, Outlet } from 'react-router-dom'
import { Boton, Marca } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useNegocio } from '../context/NegocioContext'
import { PASOS_CONFIGURACION } from '../lib/negocio'

const SECCIONES = [
  { a: '/', texto: 'Inicio', fin: true },
  { a: '/servicios', texto: 'Servicios', fin: false },
  { a: '/pagina', texto: 'Mi página', fin: false },
]

/** Estructura del panel: encabezado, navegación y la sección activa. */
export function Panel() {
  const { session, cerrarSesion } = useAuth()
  const { negocio } = useNegocio()
  if (!negocio) return null
  if (negocio.paso_configuracion < PASOS_CONFIGURACION) return <Navigate to="/configurar" replace />

  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl px-4 py-6">
      <header className="mb-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <Marca />
          <p className="mt-1 truncate text-sm text-apagado">
            {negocio.nombre} · {session?.user.email}
          </p>
        </div>
        <div className="w-28 shrink-0">
          <Boton variante="secundario" onClick={() => void cerrarSesion()}>
            Salir
          </Boton>
        </div>
      </header>

      <nav aria-label="Secciones" className="mb-6 flex gap-2 overflow-x-auto">
        {SECCIONES.map((s) => (
          <NavLink
            key={s.a}
            to={s.a}
            end={s.fin}
            className={({ isActive }) =>
              `shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                isActive ? 'degradado text-white' : 'border border-linea bg-white text-tinta hover:bg-marca-suave'
              }`
            }
          >
            {s.texto}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  )
}
