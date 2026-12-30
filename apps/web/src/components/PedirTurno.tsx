import { useState } from 'react'
import type { FormEvent } from 'react'
import type { AdicionalDeTurno } from '../lib/adicionales'
import { env } from '../lib/env'
import { traducirError } from '../lib/errores'
import { formatoFecha } from '../lib/agenda'
import { normalizarWhatsApp } from '../lib/telefono'
import { supabase } from '../lib/supabase'
import { Turnstile } from './Turnstile'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

export interface TurnoPedido {
  negocio: string
  servicio: string
  duracion_min: number
  precio: number
  adicionales: AdicionalDeTurno[]
  inicio: string
  vence_en: string
}

interface Props {
  slug: string
  servicioId: string
  /** Ids de los adicionales elegidos. */
  adicionales: string[]
  /** AAAA-MM-DD */
  fecha: string
  /** HH:MM */
  hora: string
  zona: string
  alPedir: (turno: TurnoPedido) => void
  alCancelar: () => void
  /** Se llama cuando el horario ya no estaba libre, para que se vuelva a consultar la lista. */
  alNoDisponible: () => void
}

/**
 * Formulario de la clienta: solo nombre y teléfono, sin cuenta. Por detrás usa una
 * sesión anónima de Supabase (protegida con captcha si está configurado) que se
 * cierra apenas se hace el pedido.
 */
export function PedirTurno({
  slug,
  servicioId,
  adicionales,
  fecha,
  hora,
  zona,
  alPedir,
  alCancelar,
  alNoDisponible,
}: Props) {
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [errores, setErrores] = useState<{ nombre?: string; telefono?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [reinicioCaptcha, setReinicioCaptcha] = useState(0)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const nombreLimpio = nombre.trim()
    const telefonoNormal = normalizarWhatsApp(telefono)
    const nuevos: typeof errores = {}
    if (nombreLimpio.length < 2 || nombreLimpio.length > 80) nuevos.nombre = 'Escribí tu nombre (de 2 a 80 letras).'
    if (!telefonoNormal) nuevos.telefono = 'Escribí un teléfono válido, por ejemplo 11 5555 1111.'
    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0 || !telefonoNormal) return
    if (env.turnstileSiteKey && !token) {
      setError('Completá la verificación de que no sos un robot.')
      return
    }

    setEnviando(true)
    let creoSesion = false
    try {
      const { data: actual } = await supabase.auth.getSession()
      if (!actual.session) {
        const { error: errSesion } = await supabase.auth.signInAnonymously({
          options: token ? { captchaToken: token } : undefined,
        })
        if (errSesion) {
          setError(traducirError(errSesion))
          return
        }
        creoSesion = true
      }
      const { data, error: err } = await supabase.rpc('pedir_turno', {
        p_slug: slug,
        p_servicio_id: servicioId,
        p_fecha: fecha,
        p_hora: hora,
        p_nombre: nombreLimpio,
        p_telefono: telefonoNormal,
        p_adicionales: adicionales,
      })
      if (err) {
        setError(traducirError(err))
        if (/horario_no_disponible|horario_ocupado/.test(err.message)) alNoDisponible()
        return
      }
      alPedir(data as TurnoPedido)
    } finally {
      if (creoSesion) await supabase.auth.signOut({ scope: 'local' })
      setEnviando(false)
      if (env.turnstileSiteKey) {
        setToken(null)
        setReinicioCaptcha((n) => n + 1)
      }
    }
  }

  return (
    <form
      onSubmit={enviar}
      noValidate
      aria-label="Pedir turno"
      className="space-y-3 rounded-2xl border border-marca/40 p-4"
    >
      <h3 className="font-semibold">
        Pedir turno: {formatoFecha(fecha)}, {hora}
      </h3>
      <p className="text-xs text-apagado">
        Hora de {zona}. Solo necesitamos tu nombre y tu teléfono; no hace falta cuenta.
      </p>
      <div>
        <label htmlFor="pt-nombre" className="mb-1 block text-sm font-medium">
          Tu nombre
        </label>
        <input
          id="pt-nombre"
          type="text"
          maxLength={80}
          autoComplete="name"
          value={nombre}
          onChange={(e) => {
            setNombre(e.target.value)
            setErrores((a) => ({ ...a, nombre: undefined }))
          }}
          className={CLASE_CAMPO}
        />
        {errores.nombre && (
          <p role="alert" className="mt-1 text-sm text-red-700">
            {errores.nombre}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="pt-telefono" className="mb-1 block text-sm font-medium">
          Tu teléfono (WhatsApp)
        </label>
        <input
          id="pt-telefono"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={telefono}
          onChange={(e) => {
            setTelefono(e.target.value)
            setErrores((a) => ({ ...a, telefono: undefined }))
          }}
          className={CLASE_CAMPO}
          placeholder="11 5555 1111"
        />
        {errores.telefono && (
          <p role="alert" className="mt-1 text-sm text-red-700">
            {errores.telefono}
          </p>
        )}
      </div>
      {env.turnstileSiteKey && (
        <Turnstile siteKey={env.turnstileSiteKey} onToken={setToken} reinicio={reinicioCaptcha} />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Boton type="submit" disabled={enviando}>
          {enviando ? 'Enviando…' : 'Pedir turno'}
        </Boton>
        <Boton type="button" variante="secundario" onClick={alCancelar} disabled={enviando}>
          Elegir otro horario
        </Boton>
      </div>
    </form>
  )
}
