import { useState } from 'react'
import type { FormEvent } from 'react'
import { DURACIONES_EXTRA, validarAdicional } from '../lib/adicionales'
import type { BorradorAdicional, ErroresAdicional, ValorAdicional } from '../lib/adicionales'
import { formatoDuracion } from '../lib/servicios'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

interface Props {
  inicial: BorradorAdicional
  textoBoton: string
  /** Devuelve un mensaje de error si no se pudo guardar. */
  alGuardar: (valor: ValorAdicional) => Promise<string | null>
  alCancelar?: () => void
}

export function FormularioAdicional({ inicial, textoBoton, alGuardar, alCancelar }: Props) {
  const [b, setB] = useState<BorradorAdicional>(inicial)
  const [errores, setErrores] = useState<ErroresAdicional>({})
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function cambiar<K extends keyof BorradorAdicional>(campo: K, valor: BorradorAdicional[K]) {
    setB((actual) => ({ ...actual, [campo]: valor }))
    setErrores((actual) => ({ ...actual, [campo]: undefined }))
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const r = validarAdicional(b)
    if (!r.ok) {
      setErrores(r.errores)
      return
    }
    setEnviando(true)
    const mensaje = await alGuardar(r.valor)
    setEnviando(false)
    if (mensaje) setError(mensaje)
  }

  const msg = (campo: keyof BorradorAdicional) =>
    errores[campo] && (
      <p role="alert" className="mt-1 text-sm text-red-700">
        {errores[campo]}
      </p>
    )

  return (
    <form onSubmit={enviar} className="space-y-3" noValidate aria-label={textoBoton}>
      <div>
        <label htmlFor="adi-nombre" className="mb-1 block text-sm font-medium">
          Nombre del adicional
        </label>
        <input
          id="adi-nombre"
          type="text"
          maxLength={80}
          value={b.nombre}
          onChange={(e) => cambiar('nombre', e.target.value)}
          className={CLASE_CAMPO}
          placeholder="Diseño de uñas"
        />
        {msg('nombre')}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="adi-precio" className="mb-1 block text-sm font-medium">
            Monto extra ($)
          </label>
          <input
            id="adi-precio"
            type="text"
            inputMode="decimal"
            value={b.precio}
            onChange={(e) => cambiar('precio', e.target.value)}
            className={CLASE_CAMPO}
            placeholder="3000"
          />
          {msg('precio')}
        </div>
        <div>
          <label htmlFor="adi-duracion" className="mb-1 block text-sm font-medium">
            Tiempo extra
          </label>
          <select
            id="adi-duracion"
            value={b.duracion}
            onChange={(e) => cambiar('duracion', Number(e.target.value))}
            className={CLASE_CAMPO}
          >
            {DURACIONES_EXTRA.map((d) => (
              <option key={d} value={d}>
                {d === 0 ? 'Sin tiempo extra' : `+ ${formatoDuracion(d)}`}
              </option>
            ))}
          </select>
          {msg('duracion')}
        </div>
      </div>
      <p className="text-xs text-apagado">
        Se suma al servicio que elija la clienta: el monto al precio y el tiempo a la duración del turno.
      </p>

      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Boton type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : textoBoton}
        </Boton>
        {alCancelar && (
          <Boton type="button" variante="secundario" onClick={alCancelar}>
            Cancelar
          </Boton>
        )}
      </div>
    </form>
  )
}
