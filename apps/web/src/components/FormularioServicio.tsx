import { useState } from 'react'
import type { FormEvent } from 'react'
import { ADICIONALES, DURACIONES, formatoDuracion } from '../lib/servicios'
import type { BorradorServicio, ErroresServicio, ValorServicio } from '../lib/servicios'
import { validarServicio } from '../lib/servicios'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

interface Props {
  inicial: BorradorServicio
  textoBoton: string
  /** Devuelve un mensaje de error si no se pudo guardar. */
  alGuardar: (valor: ValorServicio) => Promise<string | null>
  alCancelar?: () => void
}

export function FormularioServicio({ inicial, textoBoton, alGuardar, alCancelar }: Props) {
  const [b, setB] = useState<BorradorServicio>(inicial)
  const [errores, setErrores] = useState<ErroresServicio>({})
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function cambiar<K extends keyof BorradorServicio>(campo: K, valor: BorradorServicio[K]) {
    setB((actual) => ({ ...actual, [campo]: valor }))
    setErrores((actual) => ({ ...actual, [campo]: undefined }))
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const r = validarServicio(b)
    if (!r.ok) {
      setErrores(r.errores)
      return
    }
    setEnviando(true)
    const mensaje = await alGuardar(r.valor)
    setEnviando(false)
    if (mensaje) setError(mensaje)
  }

  const msg = (campo: keyof BorradorServicio) =>
    errores[campo] && (
      <p role="alert" className="mt-1 text-sm text-red-700">
        {errores[campo]}
      </p>
    )

  return (
    <form onSubmit={enviar} className="space-y-3" noValidate aria-label={textoBoton}>
      <div>
        <label htmlFor="srv-nombre" className="mb-1 block text-sm font-medium">
          Nombre del servicio
        </label>
        <input
          id="srv-nombre"
          type="text"
          maxLength={80}
          value={b.nombre}
          onChange={(e) => cambiar('nombre', e.target.value)}
          className={CLASE_CAMPO}
          placeholder="Semipermanente"
        />
        {msg('nombre')}
      </div>

      <div>
        <label htmlFor="srv-descripcion" className="mb-1 block text-sm font-medium">
          Descripción <span className="font-normal text-apagado">(opcional)</span>
        </label>
        <input
          id="srv-descripcion"
          type="text"
          maxLength={300}
          value={b.descripcion}
          onChange={(e) => cambiar('descripcion', e.target.value)}
          className={CLASE_CAMPO}
          placeholder="Esmalte de larga duración"
        />
        {msg('descripcion')}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="srv-duracion" className="mb-1 block text-sm font-medium">
            Duración
          </label>
          <select
            id="srv-duracion"
            value={b.duracion}
            onChange={(e) => cambiar('duracion', Number(e.target.value))}
            className={CLASE_CAMPO}
          >
            {DURACIONES.map((d) => (
              <option key={d} value={d}>
                {formatoDuracion(d)}
              </option>
            ))}
          </select>
          {msg('duracion')}
        </div>
        <div>
          <label htmlFor="srv-adicional" className="mb-1 block text-sm font-medium">
            Tiempo extra
          </label>
          <select
            id="srv-adicional"
            value={b.adicional}
            onChange={(e) => cambiar('adicional', Number(e.target.value))}
            className={CLASE_CAMPO}
          >
            {ADICIONALES.map((d) => (
              <option key={d} value={d}>
                {d === 0 ? 'Sin tiempo extra' : formatoDuracion(d)}
              </option>
            ))}
          </select>
          {msg('adicional')}
        </div>
        <div>
          <label htmlFor="srv-precio" className="mb-1 block text-sm font-medium">
            Precio ($)
          </label>
          <input
            id="srv-precio"
            type="text"
            inputMode="decimal"
            value={b.precio}
            onChange={(e) => cambiar('precio', e.target.value)}
            className={CLASE_CAMPO}
            placeholder="18000"
          />
          {msg('precio')}
        </div>
      </div>
      <p className="text-xs text-apagado">
        El tiempo extra es para preparar o limpiar: bloquea la agenda pero la clienta no lo ve.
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
