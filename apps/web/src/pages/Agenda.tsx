import { useCallback, useEffect, useState } from 'react'
import { EditorHorarios } from '../components/EditorHorarios'
import { GestorBloqueos } from '../components/GestorBloqueos'
import { Aviso, Boton } from '../components/ui'
import { useNegocio } from '../context/NegocioContext'
import type { Bloqueo, HorarioAtencion, ValorBloqueo } from '../lib/agenda'
import { consultarBloqueos, consultarHorarios } from '../lib/consultas'
import { traducirError } from '../lib/errores'
import { supabase } from '../lib/supabase'

export function Agenda() {
  const { negocio, refrescar } = useNegocio()
  const [horarios, setHorarios] = useState<HorarioAtencion[] | null>(null)
  const [bloqueos, setBloqueos] = useState<Bloqueo[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)

  const cargar = useCallback(async () => {
    const [h, b] = await Promise.all([consultarHorarios(), consultarBloqueos()])
    setErrorCarga(h.error ?? b.error)
    if (h.horarios) setHorarios(h.horarios)
    if (b.bloqueos) setBloqueos(b.bloqueos)
  }, [])

  useEffect(() => {
    let vigente = true
    void Promise.all([consultarHorarios(), consultarBloqueos()]).then(([h, b]) => {
      if (!vigente) return
      setErrorCarga(h.error ?? b.error)
      if (h.horarios) setHorarios(h.horarios)
      if (b.bloqueos) setBloqueos(b.bloqueos)
    })
    return () => {
      vigente = false
    }
  }, [])

  if (!negocio) return null
  const habilitada = negocio.agenda_estado === 'habilitada'

  async function cambiarEstado(habilitar: boolean) {
    setError(null)
    setAviso(null)
    setTrabajando(true)
    const { error: err } = await supabase.rpc(habilitar ? 'habilitar_agenda' : 'pausar_agenda')
    if (err) setError(traducirError(err))
    else {
      await refrescar()
      setAviso(
        habilitar
          ? 'Agenda habilitada. Tus clientas ya ven tus horarios libres.'
          : 'Agenda pausada. Tus clientas no ven horarios hasta que la vuelvas a habilitar.',
      )
    }
    setTrabajando(false)
  }

  async function agregarHorario(dia: number, desde: number, hasta: number): Promise<string | null> {
    const { error: err } = await supabase
      .from('horarios_atencion')
      .insert({ negocio_id: negocio!.id, dia_semana: dia, desde_min: desde, hasta_min: hasta })
    if (err) return traducirError(err)
    await cargar()
    return null
  }

  async function quitarHorario(id: string): Promise<string | null> {
    const { error: err } = await supabase.from('horarios_atencion').delete().eq('id', id)
    if (err) return traducirError(err)
    await cargar()
    return null
  }

  async function crearBloqueo(valor: ValorBloqueo): Promise<string | null> {
    const { error: err } = await supabase.rpc('crear_bloqueo', valor)
    if (err) return traducirError(err)
    await cargar()
    return null
  }

  async function quitarBloqueo(id: string): Promise<string | null> {
    const { error: err } = await supabase.from('bloqueos').delete().eq('id', id)
    if (err) return traducirError(err)
    await cargar()
    return null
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
  if (!horarios || !bloqueos) {
    return (
      <p role="status" className="text-sm text-apagado">
        Cargando agenda…
      </p>
    )
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-linea bg-white p-5 shadow-sm" aria-labelledby="titulo-estado">
        <h1 id="titulo-estado" className="text-xl font-semibold">
          Agenda
        </h1>
        <p className="mt-2 text-sm">
          Estado:{' '}
          <strong className={habilitada ? 'text-marca-oscuro' : 'text-apagado'}>
            {habilitada ? 'Habilitada' : 'Pausada (tus clientas no ven horarios)'}
          </strong>
        </p>
        {!habilitada && horarios.length === 0 && (
          <p className="mt-2 text-sm text-red-700">Para habilitarla, primero cargá al menos un horario de atención.</p>
        )}
        {error && (
          <div className="mt-3">
            <Aviso tipo="error">{error}</Aviso>
          </div>
        )}
        {aviso && (
          <div className="mt-3">
            <Aviso tipo="info">{aviso}</Aviso>
          </div>
        )}
        <div className="mt-4">
          {habilitada ? (
            <Boton variante="secundario" disabled={trabajando} onClick={() => void cambiarEstado(false)}>
              {trabajando ? 'Un momento…' : 'Pausar agenda'}
            </Boton>
          ) : (
            <Boton disabled={trabajando || horarios.length === 0} onClick={() => void cambiarEstado(true)}>
              {trabajando ? 'Habilitando…' : 'Habilitar agenda'}
            </Boton>
          )}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="titulo-horarios">
        <div>
          <h2 id="titulo-horarios" className="text-lg font-semibold">
            Horarios de atención
          </h2>
          <p className="mt-1 text-sm text-apagado">
            Los de cada día de la semana, de a 15 minutos. Podés cargar hasta 5 por día (por ejemplo mañana y tarde).
          </p>
        </div>
        <EditorHorarios horarios={horarios} alAgregar={agregarHorario} alQuitar={quitarHorario} />
      </section>

      <section className="space-y-3" aria-labelledby="titulo-bloqueos">
        <div>
          <h2 id="titulo-bloqueos" className="text-lg font-semibold">
            Bloqueos
          </h2>
          <p className="mt-1 text-sm text-apagado">
            Vacaciones, trámites o descansos: en esos momentos no se ofrecen horarios. Horas de {negocio.zona_horaria}.
          </p>
        </div>
        <GestorBloqueos bloqueos={bloqueos} zona={negocio.zona_horaria} alCrear={crearBloqueo} alQuitar={quitarBloqueo} />
      </section>
    </div>
  )
}
