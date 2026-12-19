import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ConfiguracionFaltante } from './components/ConfiguracionFaltante'
import { variablesFaltantes } from './lib/env'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{variablesFaltantes.length > 0 ? <ConfiguracionFaltante /> : <App />}</StrictMode>,
)
