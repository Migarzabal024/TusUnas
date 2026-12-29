import { useEffect, useMemo, useState } from 'react'
import { formatoFecha, hoyEnZona, sumarDias } from '../lib/agenda'
import { traducirError } from '../lib/errores'
import type { PaginaPublica } from '../lib/pagina'
import { formatoDuracion } from '../lib/servicios'
import { supabase } from '../lib/supabase'
import { CLASE_CAMPO } from './ui'

type Resultado = { clave: string; horas: string[] | null; error: string | null }

/** Horarios libres que ve la clienta: elige un servicio y un día. Solo mira; pedir turno llega en el hito 1.4. */
export function HorariosDisponibles({ pagina }: { pagina: PaginaPublica }) {
  const hoy = useMemo(() => hoyEnZona(pagina.zona_horaria), [pagina.zona_horaria])
  const maximo = sumarDias(hoy, 60)
  const [servicioId, setServicioId] = useState(pagina.servicios[0]?.id ?? '')
  const [fecha, setFecha] = useState(hoy)
  const [resultado, setResultado] = useState<Resultado | null>(null)

  const clave = `${pagina.slug}|${servicioId}|${fecha}`
  const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= hoy && fecha <= maximo

  useEffect(() => {
    if (!servicioId || !fechaValida) return
    let vigente = true
    void supabase
      .rpc('horarios_disponibles', { p_slug: pagina.slug, p_servicio_id: servicioId, p_fecha: fecha })
      .then(({ data, error }) => {
        if (!vigente) return
        if (error) setResultado({ clave, horas: null, error: traducirError(error) })
        else setResultado({ clave, horas: (data as string[]) ?? [], error: null })
      })
    return () => {
      vigente = false
    }
  }, [pagina.slug, servicioId, fecha, fechaValida, clave])

  if (pagina.servicios.length === 0) return null
  const actual = resultado?.clave === clave ? resultado : null
  const servicio = pagina.servicios.find((s) => s.id === servicioId)

  return (
    <section aria-labelledby="titulo-horarios" className="space-y-3">
      <h2 id="titulo-horarios" className="font-semibold">
        Horarios disponibles
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="hd-servicio" className="mb-1 block text-sm font-medium">
            Servicio
          </label>
          <select id="hd-servicio" value={servicioId} onChange={(e) => setServicioId(e.target.value)} className={CLASE_CAMPO}>
            {pagina.servicios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="hd-fecha" className="mb-1 block text-sm font-medium">
            Día
          </label>
          <input
            id="hd-fecha"
            type="date"
            min={hoy}
            max={maximo}
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={CLASE_CAMPO}
          />
        </div>
      </div>

      {!fechaValida ? (
        <p className="text-sm text-apagado">Elegí un día entre hoy y los próximos 60 días.</p>
      ) : !actual ? (
        <p role="status" className="text-sm text-apagado">
          Buscando horarios…
        </p>
      ) : actual.error ? (
        <p role="alert" className="text-sm text-red-700">
          {actual.error}
        </p>
      ) : actual.horas && actual.horas.length === 0 ? (
        <p className="text-sm text-apagado">No hay horarios libres el {formatoFecha(fecha)}. Probá con otro día.</p>
      ) : (
        <div>
          <p className="mb-2 text-sm text-apagado">
            {formatoFecha(fecha)}
            {servicio ? ` · ${servicio.nombre} (${formatoDuracion(servicio.duracion_min)})` : ''}
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Horas libres">
            {actual.horas?.map((h) => (
              <li key={h} className="rounded-full border border-linea bg-marca-suave px-3 py-1.5 text-sm font-semibold text-marca-oscuro">
                {h}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
