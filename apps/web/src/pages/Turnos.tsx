import { useCallback, useEffect, useState } from 'react'
import { Aviso, Boton } from '../components/ui'
import { useNegocio } from '../context/NegocioContext'
import { formatoFechaHora } from '../lib/agenda'
import { consultarTurnos } from '../lib/consultas'
import { traducirError } from '../lib/errores'
import { formatoDuracion, formatoPrecio } from '../lib/servicios'
import { supabase } from '../lib/supabase'
import { mostrarWhatsApp } from '../lib/telefono'
import { ETIQUETA_ESTADO, descripcionTurno, estadoVisible, segmentarTurnos, tiempoRestante } from '../lib/turnos'
import type { Turno } from '../lib/turnos'

function DatosTurno({ t, zona }: { t: Turno; zona: string }) {
  return (
    <div className="min-w-0 text-sm">
      <p className="font-semibold">
        {descripcionTurno(t)} · {formatoDuracion(t.duracion_min)} · {formatoPrecio(t.precio)}
      </p>
      <p className="mt-1 font-medium text-marca-oscuro">{formatoFechaHora(t.inicio, zona)}</p>
      <p className="mt-1">
        {t.cliente_nombre} · <span className="text-apagado">{mostrarWhatsApp(t.cliente_telefono)}</span>
      </p>
    </div>
  )
}

export function Turnos() {
  const { negocio } = useNegocio()
  const [turnos, setTurnos] = useState<Turno[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'info'; texto: string } | null>(null)
  const [rechazando, setRechazando] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    const r = await consultarTurnos()
    setErrorCarga(r.error)
    if (r.turnos) setTurnos(r.turnos)
  }, [])

  useEffect(() => {
    let vigente = true
    void consultarTurnos().then((r) => {
      if (!vigente) return
      setErrorCarga(r.error)
      if (r.turnos) setTurnos(r.turnos)
    })
    return () => {
      vigente = false
    }
  }, [])

  if (!negocio) return null

  async function responder(t: Turno, aceptar: boolean) {
    setAviso(null)
    setTrabajando(t.id)
    const { error } = await supabase.rpc(aceptar ? 'aceptar_turno' : 'rechazar_turno', { p_id: t.id })
    setTrabajando(null)
    setRechazando(null)
    if (error) setAviso({ tipo: 'error', texto: traducirError(error) })
    else {
      setAviso({
        tipo: 'info',
        texto: aceptar
          ? `Aceptaste el turno de ${t.cliente_nombre}. Avisale por WhatsApp para confirmarle.`
          : `Rechazaste el pedido de ${t.cliente_nombre}. El horario volvió a quedar libre.`,
      })
    }
    await cargar()
  }

  if (errorCarga) {
    return (
      <div className="space-y-3">
        <Aviso tipo="error">{errorCarga}</Aviso>
        <Boton variante="secundario" onClick={() => void cargar()}>
          Reintentar
        </Boton>
      </div>
    )
  }
  if (!turnos) {
    return (
      <p role="status" className="text-sm text-apagado">
        Cargando turnos…
      </p>
    )
  }

  const zona = negocio.zona_horaria
  const { pendientes, proximos, anteriores } = segmentarTurnos(turnos)

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Turnos</h1>
          <p className="mt-1 text-sm text-apagado">
            Los pedidos de tus clientas. Horas de {zona}. Un pedido sin respuesta vence a las 12 horas o cuando llega la
            hora del turno.
          </p>
        </div>
        <div className="w-32 shrink-0">
          <Boton variante="secundario" onClick={() => void cargar()}>
            Actualizar
          </Boton>
        </div>
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <section className="space-y-3" aria-labelledby="titulo-pendientes">
        <h2 id="titulo-pendientes" className="text-lg font-semibold">
          Para responder ({pendientes.length})
        </h2>
        {pendientes.length === 0 ? (
          <p className="text-sm text-apagado">No tenés pedidos esperando respuesta.</p>
        ) : (
          <ul className="space-y-3">
            {pendientes.map((t) => (
              <li key={t.id} className="rounded-2xl border border-marca/40 bg-white p-4">
                <DatosTurno t={t} zona={zona} />
                <p className="mt-2 text-xs text-apagado">
                  Respondé antes de {formatoFechaHora(t.vence_en, zona)} (te quedan {tiempoRestante(t.vence_en)}).
                </p>
                {rechazando === t.id ? (
                  <div
                    className="mt-3 space-y-2 rounded-xl bg-marca-suave p-3"
                    role="alertdialog"
                    aria-label={`Rechazar a ${t.cliente_nombre}`}
                  >
                    <p className="text-sm">
                      ¿Rechazar el pedido de <strong>{t.cliente_nombre}</strong>? El horario queda libre para otras
                      clientas.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Boton variante="peligro" disabled={trabajando === t.id} onClick={() => void responder(t, false)}>
                        Sí, rechazar
                      </Boton>
                      <Boton variante="secundario" onClick={() => setRechazando(null)}>
                        No, volver
                      </Boton>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Boton disabled={trabajando === t.id} onClick={() => void responder(t, true)}>
                      {trabajando === t.id ? 'Un momento…' : 'Aceptar'}
                    </Boton>
                    <Boton variante="peligro" disabled={trabajando === t.id} onClick={() => setRechazando(t.id)}>
                      Rechazar
                    </Boton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="titulo-proximos">
        <h2 id="titulo-proximos" className="text-lg font-semibold">
          Próximos turnos ({proximos.length})
        </h2>
        {proximos.length === 0 ? (
          <p className="text-sm text-apagado">Todavía no tenés turnos confirmados.</p>
        ) : (
          <ul className="space-y-3">
            {proximos.map((t) => (
              <li key={t.id} className="rounded-2xl border border-linea bg-white p-4">
                <DatosTurno t={t} zona={zona} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {anteriores.length > 0 && (
        <details className="rounded-2xl border border-linea bg-white p-4">
          <summary className="cursor-pointer text-sm font-medium">Anteriores ({anteriores.length})</summary>
          <ul className="mt-3 space-y-3">
            {anteriores.map((t) => (
              <li key={t.id} className="border-t border-linea pt-3 text-sm first:border-t-0 first:pt-0">
                <p className="font-medium">
                  {t.cliente_nombre} · {descripcionTurno(t)}
                </p>
                <p className="text-apagado">
                  {formatoFechaHora(t.inicio, zona)} · {ETIQUETA_ESTADO[estadoVisible(t)]}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
