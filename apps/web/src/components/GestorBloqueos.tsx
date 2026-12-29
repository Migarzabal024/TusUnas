import { useState } from 'react'
import type { FormEvent } from 'react'
import { MINUTOS_DESDE, MINUTOS_HASTA, formatoFechaHora, formatoMinutos, hoyEnZona, validarBloqueo } from '../lib/agenda'
import type { Bloqueo, BorradorBloqueo, ValorBloqueo } from '../lib/agenda'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

interface Props {
  bloqueos: Bloqueo[]
  zona: string
  alCrear: (valor: ValorBloqueo) => Promise<string | null>
  alQuitar: (id: string) => Promise<string | null>
}

export function GestorBloqueos({ bloqueos, zona, alCrear, alQuitar }: Props) {
  const hoy = hoyEnZona(zona)
  const [b, setB] = useState<BorradorBloqueo>({
    fechaDesde: hoy,
    minDesde: 540,
    fechaHasta: hoy,
    minHasta: 600,
    todoElDia: false,
    motivo: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function cambiar<K extends keyof BorradorBloqueo>(campo: K, valor: BorradorBloqueo[K]) {
    setB((actual) => {
      const nuevo = { ...actual, [campo]: valor }
      // Si se cambia el inicio y el fin quedaría antes, el fin acompaña.
      if (campo === 'fechaDesde' && nuevo.fechaHasta < nuevo.fechaDesde) nuevo.fechaHasta = nuevo.fechaDesde
      return nuevo
    })
    setError(null)
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setAviso(null)
    const r = validarBloqueo(b)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setEnviando(true)
    const mensaje = await alCrear(r.valor)
    setEnviando(false)
    if (mensaje) setError(mensaje)
    else {
      setAviso('Bloqueo cargado. En esas fechas tus clientas no van a ver horarios.')
      setB((actual) => ({ ...actual, motivo: '' }))
    }
  }

  async function quitar(id: string) {
    setError(null)
    setAviso(null)
    const mensaje = await alQuitar(id)
    if (mensaje) setError(mensaje)
    else setAviso('Quitaste el bloqueo.')
  }

  return (
    <div className="space-y-4">
      {bloqueos.length === 0 ? (
        <p className="text-sm text-apagado">No tenés bloqueos cargados.</p>
      ) : (
        <ul className="space-y-2">
          {bloqueos.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 rounded-2xl border border-linea bg-white p-4">
              <div className="min-w-0 text-sm">
                <p className="font-medium">
                  {formatoFechaHora(x.desde, zona)} → {formatoFechaHora(x.hasta, zona)}
                </p>
                {x.motivo && <p className="text-apagado">{x.motivo}</p>}
              </div>
              <button
                type="button"
                onClick={() => void quitar(x.id)}
                aria-label={`Quitar bloqueo ${x.motivo ?? ''} desde ${formatoFechaHora(x.desde, zona)}`}
                className="shrink-0 rounded-full border border-red-200 px-3 py-1 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={enviar} noValidate aria-label="Nuevo bloqueo" className="space-y-3 rounded-2xl border border-marca/40 bg-white p-4">
        <h3 className="font-semibold">Nuevo bloqueo</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="blq-fdesde" className="mb-1 block text-sm font-medium">
              Desde el día
            </label>
            <input
              id="blq-fdesde"
              type="date"
              min={hoy}
              value={b.fechaDesde}
              onChange={(e) => cambiar('fechaDesde', e.target.value)}
              className={CLASE_CAMPO}
            />
          </div>
          <div>
            <label htmlFor="blq-fhasta" className="mb-1 block text-sm font-medium">
              Hasta el día
            </label>
            <input
              id="blq-fhasta"
              type="date"
              min={b.fechaDesde || hoy}
              value={b.fechaHasta}
              onChange={(e) => cambiar('fechaHasta', e.target.value)}
              className={CLASE_CAMPO}
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={b.todoElDia}
            onChange={(e) => cambiar('todoElDia', e.target.checked)}
            className="h-4 w-4 accent-marca"
          />
          Todo el día
        </label>
        {!b.todoElDia && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="blq-hdesde" className="mb-1 block text-sm font-medium">
                Desde las
              </label>
              <select
                id="blq-hdesde"
                value={b.minDesde}
                onChange={(e) => cambiar('minDesde', Number(e.target.value))}
                className={CLASE_CAMPO}
              >
                {MINUTOS_DESDE.map((m) => (
                  <option key={m} value={m}>
                    {formatoMinutos(m)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="blq-hhasta" className="mb-1 block text-sm font-medium">
                Hasta las
              </label>
              <select
                id="blq-hhasta"
                value={b.minHasta}
                onChange={(e) => cambiar('minHasta', Number(e.target.value))}
                className={CLASE_CAMPO}
              >
                {MINUTOS_HASTA.map((m) => (
                  <option key={m} value={m}>
                    {formatoMinutos(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        <div>
          <label htmlFor="blq-motivo" className="mb-1 block text-sm font-medium">
            Motivo <span className="font-normal text-apagado">(opcional, solo lo ves vos)</span>
          </label>
          <input
            id="blq-motivo"
            type="text"
            maxLength={100}
            value={b.motivo}
            onChange={(e) => cambiar('motivo', e.target.value)}
            className={CLASE_CAMPO}
            placeholder="Vacaciones"
          />
        </div>
        {error && <Aviso tipo="error">{error}</Aviso>}
        {aviso && <Aviso tipo="info">{aviso}</Aviso>}
        <Boton type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Bloquear'}
        </Boton>
      </form>
    </div>
  )
}
