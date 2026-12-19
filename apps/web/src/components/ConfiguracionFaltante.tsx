import { variablesFaltantes } from '../lib/env'
import { Pantalla, Tarjeta } from './ui'

export function ConfiguracionFaltante() {
  return (
    <Pantalla>
      <Tarjeta>
        <h1 className="text-xl font-semibold">Falta configurar la aplicación</h1>
        <p className="mt-2 text-sm text-slate-600">
          Copiá <code>.env.example</code> a <code>.env.local</code>, completá estas variables y
          reiniciá <code>npm run dev</code>:
        </p>
        <ul className="mt-3 list-disc pl-5 text-sm">
          {variablesFaltantes.map((v) => (
            <li key={v}>
              <code>{v}</code>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </Pantalla>
  )
}
