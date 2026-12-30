import { useEffect, useMemo, useState } from 'react'
import { formatoFecha, formatoFechaHora, hoyEnZona, sumarDias } from '../lib/agenda'
import { formatoExtra, totalesConAdicionales } from '../lib/adicionales'
import { traducirError } from '../lib/errores'
import type { PaginaPublica } from '../lib/pagina'
import { formatoDuracion, formatoPrecio } from '../lib/servicios'
import { supabase } from '../lib/supabase'
import { PedirTurno } from './PedirTurno'
import type { TurnoPedido } from './PedirTurno'
import { Boton, CLASE_CAMPO } from './ui'

type Resultado = {
  clave: string
  horas: string[] | null
  error: string | null
}

/** Horarios libres que ve la clienta: elige servicio, día y hora, y pide el turno con su nombre y teléfono. */
export function HorariosDisponibles({ pagina }: { pagina: PaginaPublica }) {
  const hoy = useMemo(() => hoyEnZona(pagina.zona_horaria), [pagina.zona_horaria])
  const maximo = sumarDias(hoy, 60)
  const [servicioId, setServicioId] = useState(pagina.servicios[0]?.id ?? '')
  const [fecha, setFecha] = useState(hoy)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [hora, setHora] = useState<string | null>(null)
  const [pedido, setPedido] = useState<TurnoPedido | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [choque, setChoque] = useState(false)
  const [elegidos, setElegidos] = useState<string[]>([])

  const idsAdicionales = elegidos.filter((id) => pagina.adicionales.some((a) => a.id === id)).sort()
  const clave = `${pagina.slug}|${servicioId}|${fecha}|${idsAdicionales.join(',')}`
  const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= hoy && fecha <= maximo

  useEffect(() => {
    if (!servicioId || !fechaValida) return
    let vigente = true
    void supabase
      .rpc('horarios_disponibles', {
        p_slug: pagina.slug,
        p_servicio_id: servicioId,
        p_fecha: fecha,
        p_adicionales: idsAdicionales,
      })
      .then(({ data, error }) => {
        if (!vigente) return
        if (error) setResultado({ clave, horas: null, error: traducirError(error) })
        else setResultado({ clave, horas: (data as string[]) ?? [], error: null })
      })
    return () => {
      vigente = false
    }
    // idsAdicionales va dentro de la clave
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina.slug, servicioId, fecha, fechaValida, clave, recarga])

  if (pagina.servicios.length === 0) return null
  if (pedido) {
    return (
      <section
        aria-labelledby="titulo-pedido"
        className="space-y-3 rounded-2xl border border-marca/40 bg-marca-suave p-4"
      >
        <h2 id="titulo-pedido" className="font-semibold text-marca-oscuro">
          ¡Pedido enviado!
        </h2>
        <p className="text-sm">
          Pediste <strong>{pedido.servicio}</strong> ({formatoDuracion(pedido.duracion_min)}) con{' '}
          <strong>{pedido.negocio}</strong> para el{' '}
          <strong>{formatoFechaHora(pedido.inicio, pagina.zona_horaria)}</strong>.
        </p>
        {pedido.adicionales.length > 0 && (
          <p className="text-sm">
            Con los adicionales: <strong>{pedido.adicionales.map((a) => a.nombre).join(', ')}</strong>.
          </p>
        )}
        <p className="text-sm">
          El turno queda <strong>pendiente</strong> hasta que lo confirme. Te va a avisar por WhatsApp al teléfono que
          dejaste. Si no responde antes del {formatoFechaHora(pedido.vence_en, pagina.zona_horaria)}, el pedido vence y
          el horario se libera.
        </p>
        <p className="text-sm">Precio total: {formatoPrecio(pedido.precio)}, se paga en el turno.</p>
        <Boton
          variante="secundario"
          onClick={() => {
            setPedido(null)
            setHora(null)
            setElegidos([])
            setRecarga((n) => n + 1)
          }}
        >
          Pedir otro turno
        </Boton>
      </section>
    )
  }
  const actual = resultado?.clave === clave ? resultado : null
  const servicio = pagina.servicios.find((s) => s.id === servicioId)
  const adicionalesElegidos = pagina.adicionales.filter((a) => idsAdicionales.includes(a.id))
  const total = servicio ? totalesConAdicionales(servicio, adicionalesElegidos) : null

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
          <select
            id="hd-servicio"
            value={servicioId}
            onChange={(e) => {
              setServicioId(e.target.value)
              setHora(null)
              setChoque(false)
            }}
            className={CLASE_CAMPO}
          >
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
            onChange={(e) => {
              setFecha(e.target.value)
              setHora(null)
              setChoque(false)
            }}
            className={CLASE_CAMPO}
          />
        </div>
      </div>

      {pagina.adicionales.length > 0 && (
        <fieldset className="space-y-2 rounded-2xl border border-linea p-3">
          <legend className="px-1 text-sm font-medium">Adicionales (opcional)</legend>
          {pagina.adicionales.map((a) => (
            <label key={a.id} className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={elegidos.includes(a.id)}
                onChange={(e) => {
                  setElegidos((actual) => (e.target.checked ? [...actual, a.id] : actual.filter((x) => x !== a.id)))
                  setHora(null)
                  setChoque(false)
                }}
                className="mt-0.5 h-4 w-4 accent-[var(--color-marca)]"
              />
              <span className="min-w-0">
                <span className="font-medium">{a.nombre}</span>{' '}
                <span className="text-apagado">{formatoExtra(a.precio_extra, a.duracion_extra_min)}</span>
              </span>
            </label>
          ))}
          {total && servicio && adicionalesElegidos.length > 0 && (
            <p className="border-t border-linea pt-2 text-sm font-semibold text-marca-oscuro" aria-live="polite">
              Total: {formatoPrecio(total.precio)} · {formatoDuracion(total.duracion_min)}
            </p>
          )}
        </fieldset>
      )}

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
            {servicio && total ? ` · ${servicio.nombre} (${formatoDuracion(total.duracion_min)})` : ''}
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Horas libres">
            {actual.horas?.map((h) => (
              <li key={h}>
                <button
                  type="button"
                  aria-pressed={hora === h}
                  onClick={() => {
                    setChoque(false)
                    setHora(h)
                  }}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                    hora === h
                      ? 'degradado border-transparent text-white'
                      : 'border-linea bg-marca-suave text-marca-oscuro hover:border-marca'
                  }`}
                >
                  {h}
                </button>
              </li>
            ))}
          </ul>
          {choque && !hora && (
            <p role="alert" className="mt-3 rounded-xl bg-marca-suave px-3 py-2 text-sm text-marca-oscuro">
              Ese horario ya no está disponible: otra clienta lo pidió antes. Elegí otro de la lista.
            </p>
          )}
          {hora && actual.horas?.includes(hora) && (
            <div className="mt-4">
              <PedirTurno
                key={`${clave}|${hora}`}
                slug={pagina.slug}
                servicioId={servicioId}
                adicionales={idsAdicionales}
                fecha={fecha}
                hora={hora}
                zona={pagina.zona_horaria}
                alPedir={setPedido}
                alCancelar={() => setHora(null)}
                alNoDisponible={() => {
                  setHora(null)
                  setChoque(true)
                  setRecarga((n) => n + 1)
                }}
              />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
