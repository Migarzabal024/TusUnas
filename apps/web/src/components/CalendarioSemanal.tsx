import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as EventoPuntero } from 'react'
import {
  DIAS,
  MINUTOS_DESDE,
  MINUTOS_HASTA,
  formatoFecha,
  formatoMinutos,
  hoyEnZona,
  validarRango,
} from '../lib/agenda'
import type { Bloqueo, HorarioAtencion, ValorBloqueo } from '../lib/agenda'
import {
  celdaDePosicion,
  diaDeSemana,
  diasDeLaSemana,
  enZona,
  lunesDe,
  rangoDeCeldas,
  rangoPorDefecto,
  segmentoEnDia,
  tituloSemana,
} from '../lib/calendario'
import type { Segmento } from '../lib/calendario'
import { sumarDias } from '../lib/agenda'
import { descripcionTurno, estadoVisible, tiempoRestante } from '../lib/turnos'
import { formatoDuracion, formatoPrecio } from '../lib/servicios'
import type { Turno } from '../lib/turnos'
import { mostrarWhatsApp } from '../lib/telefono'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

/** Alto en pantalla de cada tramo de 15 minutos. */
const CELDA = 14
const HORA = CELDA * 4
const ALTO_DIA = CELDA * 96
const NOMBRE_CORTO = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']

interface Props {
  horarios: HorarioAtencion[]
  bloqueos: Bloqueo[]
  turnos: Turno[]
  zona: string
  alAgregar: (dia: number, desde: number, hasta: number) => Promise<string | null>
  alQuitar: (id: string) => Promise<string | null>
  alQuitarBloqueo: (id: string) => Promise<string | null>
  alBloquear: (valor: ValorBloqueo) => Promise<string | null>
  alResponder: (turno: Turno, aceptar: boolean) => Promise<string | null>
}

type Seleccion =
  | { tipo: 'nuevo'; dia: number; fecha: string; desde: number; hasta: number; modo: 'atender' | 'bloquear' }
  | { tipo: 'horario'; id: string }
  | { tipo: 'turno'; id: string }
  | { tipo: 'bloqueo'; id: string }

interface Arrastre {
  fecha: string
  a: number
  b: number
}

function FormularioNuevo({
  dia,
  fecha,
  inicial,
  modoInicial,
  alAgregar,
  alBloquear,
  alCerrar,
}: {
  dia: number
  fecha: string
  inicial: Segmento
  modoInicial: 'atender' | 'bloquear'
  alAgregar: Props['alAgregar']
  alBloquear: Props['alBloquear']
  alCerrar: () => void
}) {
  const [modo, setModo] = useState<'atender' | 'bloquear'>(modoInicial)
  const [motivo, setMotivo] = useState('')
  const [desde, setDesde] = useState(inicial.desde)
  const [hasta, setHasta] = useState(inicial.hasta)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const nombre = DIAS.find((d) => d.n === dia)?.nombre.toLowerCase() ?? ''

  async function guardar() {
    const e = validarRango(desde, hasta)
    if (e) return setError(e)
    if (motivo.trim().length > 100) return setError('El motivo puede tener hasta 100 caracteres.')
    setEnviando(true)
    const mensaje =
      modo === 'atender'
        ? await alAgregar(dia, desde, hasta)
        : await alBloquear({
            p_fecha_desde: fecha,
            p_min_desde: desde,
            p_fecha_hasta: fecha,
            p_min_hasta: hasta,
            p_motivo: motivo.trim() === '' ? null : motivo.trim(),
          })
    setEnviando(false)
    if (mensaje) setError(mensaje)
    else alCerrar()
  }

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Qué querés hacer con este horario" className="flex gap-2">
        {(
          [
            ['atender', 'Atender'],
            ['bloquear', 'No atender (bloquear)'],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={modo === valor}
            onClick={() => {
              setModo(valor)
              setError(null)
            }}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
              modo === valor
                ? 'degradado border-transparent text-white'
                : 'border-linea bg-marca-suave text-marca-oscuro hover:border-marca'
            }`}
          >
            {texto}
          </button>
        ))}
      </div>
      <p className="text-sm font-medium">
        {modo === 'atender' ? `Atender los ${nombre}s, todas las semanas` : `Bloquear solo el ${formatoFecha(fecha)}`}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cal-desde" className="mb-1 block text-sm font-medium">
            Desde
          </label>
          <select
            id="cal-desde"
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
          <label htmlFor="cal-hasta" className="mb-1 block text-sm font-medium">
            Hasta
          </label>
          <select
            id="cal-hasta"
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
      <button
        type="button"
        onClick={() => {
          setDesde(0)
          setHasta(1440)
          setError(null)
        }}
        className="rounded-full border border-linea px-3 py-1 text-xs font-medium hover:bg-marca-suave"
      >
        Todo el día
      </button>
      {modo === 'bloquear' && (
        <div>
          <label htmlFor="cal-motivo" className="mb-1 block text-sm font-medium">
            Motivo (opcional)
          </label>
          <input
            id="cal-motivo"
            type="text"
            maxLength={100}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            className={CLASE_CAMPO}
            placeholder="Vacaciones, trámite, descanso…"
          />
        </div>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Boton onClick={() => void guardar()} disabled={enviando}>
          {enviando ? 'Guardando…' : modo === 'atender' ? 'Agregar horario' : 'Bloquear este horario'}
        </Boton>
        <Boton variante="secundario" onClick={alCerrar}>
          Cancelar
        </Boton>
      </div>
    </div>
  )
}

/** Semana tipo Google Calendar: horarios de atención (se repiten cada semana), bloqueos y turnos. */
export function CalendarioSemanal({
  horarios,
  bloqueos,
  turnos,
  zona,
  alAgregar,
  alQuitar,
  alQuitarBloqueo,
  alBloquear,
  alResponder,
}: Props) {
  const [ahoraIso, setAhoraIso] = useState(() => new Date().toISOString())
  useEffect(() => {
    const id = setInterval(() => setAhoraIso(new Date().toISOString()), 60_000)
    return () => clearInterval(id)
  }, [])
  const hoy = hoyEnZona(zona, new Date(ahoraIso))
  const [lunes, setLunes] = useState(() => lunesDe(hoy))
  const [arrastre, setArrastre] = useState<Arrastre | null>(null)
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [confirmaRechazo, setConfirmaRechazo] = useState(false)
  const tipoPuntero = useRef('')
  const visor = useRef<HTMLDivElement>(null)
  const dias = diasDeLaSemana(lunes)

  // Al abrir, el calendario arranca mirando la primera hora con algo, o las 07:00.
  useEffect(() => {
    const primero = Math.min(...horarios.map((h) => h.desde_min), 8 * 60)
    if (visor.current) visor.current.scrollTop = Math.max(0, (primero / 60 - 1) * HORA)
    // solo al montar
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ahora = enZona(ahoraIso, zona)
  const turnosVisibles = turnos.filter((t) => {
    const e = estadoVisible(t)
    return e === 'confirmada' || e === 'pendiente'
  })

  function cerrar() {
    setSeleccion(null)
    setError(null)
    setConfirmaRechazo(false)
  }

  function celdaDe(e: EventoPuntero<HTMLElement>): number {
    return celdaDePosicion(e.clientY - e.currentTarget.getBoundingClientRect().top, CELDA)
  }

  function abrirNuevo(fecha: string, r: Segmento) {
    setError(null)
    setConfirmaRechazo(false)
    const dia = diaDeSemana(fecha)
    // Si lo marcado cae adentro de un horario de atención, lo habitual es querer sacar ese rato (bloquear).
    const dentro = horarios.some((h) => h.dia_semana === dia && h.desde_min <= r.desde && h.hasta_min >= r.hasta)
    setSeleccion({ tipo: 'nuevo', dia, fecha, desde: r.desde, hasta: r.hasta, modo: dentro ? 'bloquear' : 'atender' })
  }

  function alBajar(e: EventoPuntero<HTMLElement>, fecha: string) {
    tipoPuntero.current = e.pointerType
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const c = celdaDe(e)
    setArrastre({ fecha, a: c, b: c })
  }

  function alMover(e: EventoPuntero<HTMLElement>) {
    if (!arrastre) return
    const c = celdaDe(e)
    if (c !== arrastre.b) setArrastre({ ...arrastre, b: c })
  }

  function alSoltar(e: EventoPuntero<HTMLElement>) {
    if (!arrastre) return
    const c = celdaDe(e)
    const r = c === arrastre.a && arrastre.b === arrastre.a ? rangoPorDefecto(c) : rangoDeCeldas(arrastre.a, c)
    abrirNuevo(arrastre.fecha, r)
    setArrastre(null)
  }

  function alTocar(e: EventoPuntero<HTMLElement> | React.MouseEvent<HTMLElement>, fecha: string) {
    // El mouse ya se resolvió al soltar; esto es para el dedo y el lápiz.
    if (tipoPuntero.current === 'mouse' || tipoPuntero.current === '') return
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    abrirNuevo(fecha, rangoPorDefecto(celdaDePosicion(y, CELDA)))
  }

  async function ejecutar(accion: () => Promise<string | null>) {
    setError(null)
    setTrabajando(true)
    const mensaje = await accion()
    setTrabajando(false)
    if (mensaje) setError(mensaje)
    else cerrar()
  }

  const rangoEnCurso = arrastre ? rangoDeCeldas(arrastre.a, arrastre.b) : null
  const horarioSel = seleccion?.tipo === 'horario' ? horarios.find((h) => h.id === seleccion.id) : undefined
  const turnoSel = seleccion?.tipo === 'turno' ? turnos.find((t) => t.id === seleccion.id) : undefined
  const bloqueoSel = seleccion?.tipo === 'bloqueo' ? bloqueos.find((b) => b.id === seleccion.id) : undefined

  const pos = (s: Segmento) => ({
    top: (s.desde / 15) * CELDA,
    height: Math.max(CELDA, ((s.hasta - s.desde) / 15) * CELDA),
  })
  const detenerPuntero = (e: EventoPuntero<HTMLElement>) => e.stopPropagation()

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-linea bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-linea p-3">
          <button
            type="button"
            onClick={() => setLunes(sumarDias(lunes, -7))}
            aria-label="Semana anterior"
            className="rounded-full border border-linea px-3 py-1 text-sm font-medium hover:bg-marca-suave"
          >
            ‹
          </button>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold" aria-live="polite">
              {tituloSemana(lunes)}
            </h3>
            <button
              type="button"
              onClick={() => setLunes(lunesDe(hoy))}
              className="rounded-full border border-linea px-3 py-1 text-xs font-medium hover:bg-marca-suave"
            >
              Hoy
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLunes(sumarDias(lunes, 7))}
            aria-label="Semana siguiente"
            className="rounded-full border border-linea px-3 py-1 text-sm font-medium hover:bg-marca-suave"
          >
            ›
          </button>
        </div>

        <div ref={visor} role="group" aria-label="Calendario semanal" className="max-h-[70vh] overflow-auto">
          <div className="min-w-[640px]">
            <div className="sticky top-0 z-30 grid grid-cols-[44px_repeat(7,minmax(0,1fr))] border-b border-linea bg-white">
              <div />
              {dias.map((f, i) => (
                <div
                  key={f}
                  className={`py-2 text-center text-xs ${f === hoy ? 'font-semibold text-marca-oscuro' : 'text-apagado'}`}
                >
                  <div className="uppercase">{NOMBRE_CORTO[i]}</div>
                  <div
                    className={`mx-auto mt-0.5 w-fit rounded-full px-2 text-sm ${f === hoy ? 'degradado text-white' : 'text-tinta'}`}
                  >
                    {Number(f.slice(8))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))]" style={{ height: ALTO_DIA }}>
              <div className="relative text-right text-[10px] text-apagado" aria-hidden="true">
                {Array.from({ length: 23 }, (_, i) => (
                  <span key={i} className="absolute right-1 -translate-y-1/2" style={{ top: (i + 1) * HORA }}>
                    {String(i + 1).padStart(2, '0')}:00
                  </span>
                ))}
              </div>

              {dias.map((fecha) => {
                const n = diaDeSemana(fecha)
                const delDia = horarios.filter((h) => h.dia_semana === n)
                const pasado = fecha < hoy
                const nuevo = seleccion?.tipo === 'nuevo' && seleccion.fecha === fecha ? seleccion : null
                return (
                  <div
                    key={fecha}
                    role="group"
                    aria-label={`${formatoFecha(fecha)}`}
                    data-fecha={fecha}
                    className={`relative cursor-crosshair touch-pan-y select-none border-l border-linea ${pasado ? 'bg-slate-50' : ''}`}
                    style={{
                      backgroundImage: 'linear-gradient(to bottom, #efe2f6 1px, transparent 1px)',
                      backgroundSize: `100% ${HORA}px`,
                    }}
                    onPointerDown={(e) => alBajar(e, fecha)}
                    onPointerMove={alMover}
                    onPointerUp={alSoltar}
                    onPointerCancel={() => setArrastre(null)}
                    onClick={(e) => alTocar(e, fecha)}
                  >
                    {delDia.map((h) => (
                      // El horario es un fondo: se puede arrastrar o tocar encima para bloquear un rato.
                      // Solo la etiqueta de arriba es un botón (para ver el horario y quitarlo).
                      <div
                        key={h.id}
                        className={`pointer-events-none absolute inset-x-0.5 z-10 rounded-md border-l-4 border-marca bg-marca-suave/80 ${pasado ? 'opacity-50' : ''}`}
                        style={pos({ desde: h.desde_min, hasta: h.hasta_min })}
                      >
                        <button
                          type="button"
                          onPointerDown={detenerPuntero}
                          onClick={(e) => {
                            e.stopPropagation()
                            setError(null)
                            setConfirmaRechazo(false)
                            setSeleccion({ tipo: 'horario', id: h.id })
                          }}
                          aria-label={`Horario de atención de ${formatoMinutos(h.desde_min)} a ${formatoMinutos(h.hasta_min)}`}
                          className="pointer-events-auto block max-w-full truncate rounded-br-md bg-marca-suave px-1 text-left text-[10px] font-medium leading-[14px] text-marca-oscuro hover:underline"
                        >
                          {formatoMinutos(h.desde_min)}–{formatoMinutos(h.hasta_min)}
                        </button>
                      </div>
                    ))}

                    {bloqueos.map((b) => {
                      const s = segmentoEnDia(enZona(b.desde, zona), enZona(b.hasta, zona), fecha)
                      if (!s) return null
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onPointerDown={detenerPuntero}
                          onClick={(e) => {
                            e.stopPropagation()
                            setError(null)
                            setConfirmaRechazo(false)
                            setSeleccion({ tipo: 'bloqueo', id: b.id })
                          }}
                          aria-label={`Bloqueo${b.motivo ? `: ${b.motivo}` : ''}`}
                          className="absolute inset-x-0.5 z-20 overflow-hidden rounded-md border border-slate-400 px-1 text-left text-[10px] text-slate-700"
                          style={{
                            ...pos(s),
                            backgroundImage:
                              'repeating-linear-gradient(45deg, #e2e8f0, #e2e8f0 4px, #f1f5f9 4px, #f1f5f9 8px)',
                          }}
                        >
                          {b.motivo ?? 'Bloqueo'}
                        </button>
                      )
                    })}

                    {turnosVisibles.map((t) => {
                      const s = segmentoEnDia(enZona(t.inicio, zona), enZona(t.fin, zona), fecha)
                      if (!s) return null
                      const pendiente = estadoVisible(t) === 'pendiente'
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onPointerDown={detenerPuntero}
                          onClick={(e) => {
                            e.stopPropagation()
                            setError(null)
                            setConfirmaRechazo(false)
                            setSeleccion({ tipo: 'turno', id: t.id })
                          }}
                          aria-label={`${pendiente ? 'Pedido pendiente' : 'Turno confirmado'} de ${t.cliente_nombre}, ${formatoMinutos(s.desde)}`}
                          className={`absolute inset-x-1 z-30 overflow-hidden rounded-md px-1 text-left text-[10px] leading-tight shadow-sm ${
                            pendiente
                              ? 'border-2 border-dashed border-marca bg-white text-marca-oscuro'
                              : 'degradado text-white'
                          }`}
                          style={pos(s)}
                        >
                          <span className="font-semibold">{formatoMinutos(s.desde)}</span> {t.cliente_nombre}
                          {pendiente && ' (pendiente)'}
                        </button>
                      )
                    })}

                    {rangoEnCurso && arrastre?.fecha === fecha && (
                      <div
                        className="pointer-events-none absolute inset-x-0.5 z-40 rounded-md border-2 border-marca bg-marca/20"
                        style={pos(rangoEnCurso)}
                      />
                    )}
                    {nuevo && !arrastre && (
                      <div
                        className="pointer-events-none absolute inset-x-0.5 z-40 rounded-md border-2 border-marca bg-marca/20"
                        style={pos(nuevo)}
                      />
                    )}
                    {fecha === hoy && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-40 border-t-2 border-red-500"
                        style={{ top: (ahora.min / 15) * CELDA }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-apagado">
        Zona rosa: tus horarios de atención (se repiten todas las semanas). Con el mouse arrastrá sobre un día para
        marcar un horario; con el dedo, tocá una hora. Los turnos se ven con su nombre; los pedidos pendientes, con
        borde punteado.
      </p>

      {seleccion && (
        <section
          role="region"
          aria-label="Detalle"
          className="space-y-3 rounded-2xl border border-marca/40 bg-white p-4"
        >
          {seleccion.tipo === 'nuevo' && (
            <FormularioNuevo
              key={`${seleccion.fecha}-${seleccion.desde}-${seleccion.hasta}`}
              dia={seleccion.dia}
              fecha={seleccion.fecha}
              inicial={{ desde: seleccion.desde, hasta: seleccion.hasta }}
              modoInicial={seleccion.modo}
              alAgregar={alAgregar}
              alBloquear={alBloquear}
              alCerrar={cerrar}
            />
          )}

          {horarioSel && (
            <>
              <p className="text-sm">
                Atendés los {DIAS.find((d) => d.n === horarioSel.dia_semana)?.nombre.toLowerCase()}s de{' '}
                <strong>
                  {formatoMinutos(horarioSel.desde_min)} a {formatoMinutos(horarioSel.hasta_min)}
                </strong>
                , todas las semanas.
              </p>
              {error && <Aviso tipo="error">{error}</Aviso>}
              <div className="flex flex-col gap-2 sm:flex-row">
                <Boton
                  variante="peligro"
                  disabled={trabajando}
                  onClick={() => void ejecutar(() => alQuitar(horarioSel.id))}
                >
                  Quitar este horario
                </Boton>
                <Boton variante="secundario" onClick={cerrar}>
                  Cerrar
                </Boton>
              </div>
            </>
          )}

          {bloqueoSel && (
            <>
              <p className="text-sm">
                Bloqueo{bloqueoSel.motivo ? `: ${bloqueoSel.motivo}` : ''}. No se ofrecen horarios entre{' '}
                <strong>
                  {new Intl.DateTimeFormat('es-AR', {
                    timeZone: zona,
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }).format(new Date(bloqueoSel.desde))}
                </strong>{' '}
                y{' '}
                <strong>
                  {new Intl.DateTimeFormat('es-AR', {
                    timeZone: zona,
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }).format(new Date(bloqueoSel.hasta))}
                </strong>
                .
              </p>
              {error && <Aviso tipo="error">{error}</Aviso>}
              <div className="flex flex-col gap-2 sm:flex-row">
                <Boton
                  variante="peligro"
                  disabled={trabajando}
                  onClick={() => void ejecutar(() => alQuitarBloqueo(bloqueoSel.id))}
                >
                  Quitar bloqueo
                </Boton>
                <Boton variante="secundario" onClick={cerrar}>
                  Cerrar
                </Boton>
              </div>
            </>
          )}

          {turnoSel && (
            <>
              <div className="text-sm">
                <p className="font-semibold">
                  {descripcionTurno(turnoSel)} · {formatoDuracion(turnoSel.duracion_min)} ·{' '}
                  {formatoPrecio(turnoSel.precio)}
                </p>
                <p className="mt-1 font-medium text-marca-oscuro">
                  {new Intl.DateTimeFormat('es-AR', {
                    timeZone: zona,
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }).format(new Date(turnoSel.inicio))}
                </p>
                <p className="mt-1">
                  {turnoSel.cliente_nombre} ·{' '}
                  <span className="text-apagado">{mostrarWhatsApp(turnoSel.cliente_telefono)}</span>
                </p>
                <p className="mt-1 text-apagado">
                  {estadoVisible(turnoSel) === 'pendiente'
                    ? `Pendiente: respondé dentro de ${tiempoRestante(turnoSel.vence_en)}.`
                    : 'Turno confirmado.'}
                </p>
              </div>
              {error && <Aviso tipo="error">{error}</Aviso>}
              {estadoVisible(turnoSel) === 'pendiente' &&
                (confirmaRechazo ? (
                  <div className="space-y-2 rounded-xl bg-marca-suave p-3">
                    <p className="text-sm">
                      ¿Rechazar el pedido de <strong>{turnoSel.cliente_nombre}</strong>? El horario queda libre.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Boton
                        variante="peligro"
                        disabled={trabajando}
                        onClick={() => void ejecutar(() => alResponder(turnoSel, false))}
                      >
                        Sí, rechazar
                      </Boton>
                      <Boton variante="secundario" onClick={() => setConfirmaRechazo(false)}>
                        No, volver
                      </Boton>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Boton disabled={trabajando} onClick={() => void ejecutar(() => alResponder(turnoSel, true))}>
                      Aceptar
                    </Boton>
                    <Boton variante="peligro" disabled={trabajando} onClick={() => setConfirmaRechazo(true)}>
                      Rechazar
                    </Boton>
                  </div>
                ))}
              <Boton variante="secundario" onClick={cerrar}>
                Cerrar
              </Boton>
            </>
          )}
        </section>
      )}
    </div>
  )
}
