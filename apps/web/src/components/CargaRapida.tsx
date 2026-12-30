import { useState } from 'react'
import { DIAS, MINUTOS_DESDE, MINUTOS_HASTA, formatoMinutos } from '../lib/agenda'
import type { HorarioAtencion } from '../lib/agenda'
import { DIAS_LABORALES, listaDeDias, planificarCarga } from '../lib/cargaRapida'
import type { FilaHorario } from '../lib/cargaRapida'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

const CORTO = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

interface Props {
  horarios: HorarioAtencion[]
  /** Carga todas las filas juntas (todo o nada). Devuelve un mensaje de error si no se pudo. */
  alCargar: (filas: FilaHorario[]) => Promise<string | null>
}

/** Un mismo horario para varios días a la vez; después se bloquea lo que no se atiende. */
export function CargaRapida({ horarios, alCargar }: Props) {
  const [dias, setDias] = useState<number[]>(DIAS_LABORALES)
  const [desde, setDesde] = useState(0)
  const [hasta, setHasta] = useState(1440)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function cargar() {
    setError(null)
    setAviso(null)
    const plan = planificarCarga(dias, desde, hasta, horarios)
    if (!plan.ok) {
      setError(plan.error)
      return
    }
    setEnviando(true)
    const mensaje = await alCargar(plan.filas)
    setEnviando(false)
    if (mensaje) setError(mensaje)
    else setAviso(`Listo: cargaste ${listaDeDias(dias)} de ${formatoMinutos(desde)} a ${formatoMinutos(hasta)}.`)
  }

  return (
    <section
      aria-labelledby="titulo-carga-rapida"
      className="space-y-3 rounded-2xl border border-marca/40 bg-white p-4"
    >
      <div>
        <h3 id="titulo-carga-rapida" className="font-semibold">
          Carga rápida de la semana
        </h3>
        <p className="mt-1 text-sm text-apagado">
          Elegí los días y un horario, y se carga igual en todos. Después sacá lo que no atendés bloqueando un día o un
          rato, o tocando un horario en el calendario.
        </p>
      </div>

      <div role="group" aria-label="Días a cargar" className="flex flex-wrap gap-2">
        {DIAS.map((d) => {
          const activo = dias.includes(d.n)
          return (
            <button
              key={d.n}
              type="button"
              aria-pressed={activo}
              aria-label={d.nombre}
              onClick={() => {
                setError(null)
                setAviso(null)
                setDias((actual) => (activo ? actual.filter((x) => x !== d.n) : [...actual, d.n]))
              }}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                activo
                  ? 'degradado border-transparent text-white'
                  : 'border-linea bg-marca-suave text-marca-oscuro hover:border-marca'
              }`}
            >
              {CORTO[d.n - 1]}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="rap-desde" className="mb-1 block text-sm font-medium">
            Desde
          </label>
          <select
            id="rap-desde"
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
          <label htmlFor="rap-hasta" className="mb-1 block text-sm font-medium">
            Hasta
          </label>
          <select
            id="rap-hasta"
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
      {aviso && <Aviso tipo="info">{aviso}</Aviso>}
      <Boton onClick={() => void cargar()} disabled={enviando}>
        {enviando ? 'Cargando…' : 'Cargar en los días elegidos'}
      </Boton>
    </section>
  )
}
