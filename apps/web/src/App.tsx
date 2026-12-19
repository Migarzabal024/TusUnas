import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Aviso, Boton, Cargando, Pantalla, Tarjeta } from './components/ui'
import { AuthProvider, useAuth } from './context/AuthContext'
import { NegocioProvider, useNegocio } from './context/NegocioContext'
import { CrearNegocio } from './pages/CrearNegocio'
import { Configurar } from './pages/Configurar'
import { Ingresar } from './pages/Ingresar'
import { Inicio } from './pages/Inicio'
import { MiPagina } from './pages/MiPagina'
import { PaginaPublica } from './pages/PaginaPublica'
import { Panel } from './pages/Panel'
import { Servicios } from './pages/Servicios'

/** Exige sesión; si no la hay, lleva a ingresar. */
function RutaProtegida() {
  const { session, cargando } = useAuth()
  if (cargando) return <Cargando />
  if (!session) return <Navigate to="/ingresar" replace />
  return (
    <NegocioProvider>
      <Outlet />
    </NegocioProvider>
  )
}

/** Exige que la cuenta ya tenga un negocio; si no, lleva a crearlo. */
function RequiereNegocio() {
  const { negocio, cargando, error, recargar } = useNegocio()
  if (cargando) return <Cargando />
  if (error) {
    return (
      <Pantalla>
        <Tarjeta>
          <div className="space-y-4">
            <Aviso tipo="error">{error}</Aviso>
            <Boton onClick={() => void recargar()}>Reintentar</Boton>
          </div>
        </Tarjeta>
      </Pantalla>
    )
  }
  if (!negocio) return <Navigate to="/crear-negocio" replace />
  return <Outlet />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/ingresar" element={<Ingresar />} />
          <Route element={<RutaProtegida />}>
            <Route path="/crear-negocio" element={<CrearNegocio />} />
            <Route element={<RequiereNegocio />}>
              <Route path="/configurar" element={<Configurar />} />
              <Route element={<Panel />}>
                <Route path="/" element={<Inicio />} />
                <Route path="/servicios" element={<Servicios />} />
                <Route path="/pagina" element={<MiPagina />} />
              </Route>
            </Route>
          </Route>
          {/* Página pública de un negocio. Las palabras reservadas (R5) evitan choques con las rutas de arriba. */}
          <Route path="/:slug" element={<PaginaPublica />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
