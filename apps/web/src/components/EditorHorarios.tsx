import { useState } from 'react'
import { DIAS, MINUTOS_DESDE, MINUTOS_HASTA, formatoMinutos, sugerirRango, validarRango } from '../lib/agenda'
import type { HorarioAtencion } from '../lib/agenda'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

interface Props {
  horarios: HorarioAtencion[]
  /** Devuelve un mensaje de error si no se pudo guardar. */
  alAgregar: (dia: number, desde: number, hasta: number) => Promise<string | null>
  /** Devuelve un mensaje de error si no se pudo quitar. */
  alQuitar: (id: string) => Promise<string | null>
}

function FormularioRango({
  dia,
  delDia,
  alAgregar,
  alCerrar,
}: {
  dia: number
  delDia: HorarioAtencion[]
  alAgregar: Props['alAgregar']
  alCerrar: () => void
}) {
  const inicial = sugerirRango(delDia)
  const [desde, setDesde] = useState(inicial.desde)
  const [hasta, setHasta] = useState(inicial.hasta)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function guardar() {
    const e = validarRango(desde, hasta)
    if (e) {
      setError(e)
      return
    }
    setEnviando(true)
    const mensaje = await alAgregar(dia, desde, hasta)
    setEnviando(false)
    if (mensaje) setError(mensaje)
    else alCerrar()
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-marca-suave p-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`desde-${dia}`} className="mb-1 block text-sm font-medium">
            Desde
          </label>
          <select
            id={`desde-${dia}`}
            value={desde}
            onChange={(e) => {
              setDesde(Number(e.target.value))
              setError(null)
            }}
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
          <label htmlFor={`hasta-${dia}`} className="mb-1 block text-sm font-medium">
            Hasta
          </label>
          <select
            id={`hasta-${dia}`}
            value={hasta}
            onChange={(e) => {
              setHasta(Number(e.target.value))
              setError(null)
            }}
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
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Boton onClick={() => void guardar()} disabled={enviando}>
          {enviando ? 'Guardando…' : 'Agregar horario'}
        </Boton>
        <Boton variante="secundario" onClick={alCerrar}>
          Cancelar
        </Boton>
      </div>
    </div>
  )
}

/** Los siete días de la semana con sus rangos de atención. */
export function EditorHorarios({ horarios, alAgregar, alQuitar }: Props) {
  const [abierto, setAbierto] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function quitar(id: string) {
    setError(null)
    const mensaje = await alQuitar(id)
    if (mensaje) setError(mensaje)
  }

  return (
    <div className="space-y-3">
      {error && <Aviso tipo="error">{error}</Aviso>}
      <ul className="space-y-3">
        {DIAS.map((d) => {
          const delDia = horarios.filter((h) => h.dia_semana === d.n)
          return (
            <li key={d.n} className="rounded-2xl border border-linea bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">{d.nombre}</h3>
                {abierto !== d.n && delDia.length < 5 && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null)
                      setAbierto(d.n)
                    }}
                    aria-label={`Agregar horario el ${d.nombre.toLowerCase()}`}
                    className="rounded-full border border-linea px-3 py-1 text-sm font-medium hover:bg-marca-suave"
                  >
                    + Horario
                  </button>
                )}
              </div>
              {delDia.length === 0 ? (
                <p className="mt-1 text-sm text-apagado">No atendés este día.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {delDia.map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">
                        {formatoMinutos(h.desde_min)} a {formatoMinutos(h.hasta_min)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void quitar(h.id)}
                        aria-label={`Quitar horario de ${formatoMinutos(h.desde_min)} a ${formatoMinutos(h.hasta_min)} del ${d.nombre.toLowerCase()}`}
                        className="rounded-full border border-red-200 px-3 py-1 font-medium text-red-700 hover:bg-red-50"
                      >
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {abierto === d.n && (
                <FormularioRango dia={d.n} delDia={delDia} alAgregar={alAgregar} alCerrar={() => setAbierto(null)} />
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
