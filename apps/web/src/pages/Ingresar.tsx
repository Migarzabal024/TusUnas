import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Aviso, Boton, Pantalla, Tarjeta, Marca } from '../components/ui'
import { Turnstile } from '../components/Turnstile'
import { useAuth } from '../context/AuthContext'
import { env } from '../lib/env'
import { traducirError } from '../lib/errores'
import { supabase } from '../lib/supabase'

const ESPERA_REENVIO_SEG = 60
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function Ingresar() {
  const { session, cargando } = useAuth()
  const [paso, setPaso] = useState<'email' | 'codigo'>('email')
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [reinicioCaptcha, setReinicioCaptcha] = useState(0)
  const [espera, setEspera] = useState(0)

  useEffect(() => {
    if (espera <= 0) return
    const id = window.setTimeout(() => setEspera((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [espera])

  if (!cargando && session) return <Navigate to="/" replace />

  const exigeCaptcha = env.turnstileSiteKey !== undefined
  const emailLimpio = email.trim().toLowerCase()

  async function pedirCodigo(e?: FormEvent) {
    e?.preventDefault()
    setError(null)
    setAviso(null)
    if (!EMAIL_REGEX.test(emailLimpio)) {
      setError('Escribí un email válido.')
      return
    }
    if (exigeCaptcha && !captchaToken) {
      setError('Completá la verificación antes de continuar.')
      return
    }
    setEnviando(true)
    const { error: err } = await supabase.auth.signInWithOtp({
      email: emailLimpio,
      options: { shouldCreateUser: true, captchaToken: captchaToken ?? undefined },
    })
    setEnviando(false)
    // Los tokens de captcha son de un solo uso.
    setCaptchaToken(null)
    setReinicioCaptcha((n) => n + 1)
    if (err) {
      setError(traducirError(err))
      return
    }
    setPaso('codigo')
    setCodigo('')
    setEspera(ESPERA_REENVIO_SEG)
    setAviso(`Te enviamos un código de 6 dígitos a ${emailLimpio}.`)
  }

  async function verificar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!/^\d{6}$/.test(codigo)) {
      setError('El código tiene 6 números.')
      return
    }
    setEnviando(true)
    const { error: err } = await supabase.auth.verifyOtp({
      email: emailLimpio,
      token: codigo,
      type: 'email',
    })
    setEnviando(false)
    if (err) {
      setError(traducirError(err))
      return
    }
    // AuthContext recibe la sesión y la pantalla redirige sola.
  }

  function cambiarEmail() {
    setPaso('email')
    setCodigo('')
    setError(null)
    setAviso(null)
  }

  return (
    <Pantalla>
      <h1 className="mb-6 text-center">
        <Marca tamano="grande" />
      </h1>
      <Tarjeta>
        {paso === 'email' ? (
          <form onSubmit={pedirCodigo} className="space-y-4" noValidate>
            <div>
              <h2 className="text-xl font-semibold">Ingresá a tu cuenta</h2>
              <p className="mt-1 text-sm text-slate-600">
                Te enviamos un código por email. No necesitás contraseña.
              </p>
            </div>
            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-medium">
                Email
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-linea px-3 py-3 text-base focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/30"
                placeholder="tu@email.com"
              />
            </div>
            {env.turnstileSiteKey && (
              <Turnstile
                siteKey={env.turnstileSiteKey}
                onToken={setCaptchaToken}
                reinicio={reinicioCaptcha}
              />
            )}
            {error && <Aviso tipo="error">{error}</Aviso>}
            <Boton type="submit" disabled={enviando || (exigeCaptcha && !captchaToken)}>
              {enviando ? 'Enviando…' : 'Enviarme el código'}
            </Boton>
          </form>
        ) : (
          <form onSubmit={verificar} className="space-y-4" noValidate>
            <div>
              <h2 className="text-xl font-semibold">Ingresá el código</h2>
              {aviso && <p className="mt-1 text-sm text-slate-600">{aviso}</p>}
            </div>
            <div>
              <label htmlFor="codigo" className="mb-1 block text-sm font-medium">
                Código de 6 dígitos
              </label>
              <input
                id="codigo"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-xl border border-linea px-3 py-3 text-center text-2xl tracking-[0.5em] focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/30"
                placeholder="······"
              />
            </div>
            {error && <Aviso tipo="error">{error}</Aviso>}
            <Boton type="submit" disabled={enviando || codigo.length !== 6}>
              {enviando ? 'Verificando…' : 'Ingresar'}
            </Boton>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              {exigeCaptcha && espera <= 0 && (
                <Turnstile
                  siteKey={env.turnstileSiteKey!}
                  onToken={setCaptchaToken}
                  reinicio={reinicioCaptcha}
                />
              )}
              <Boton
                type="button"
                variante="secundario"
                disabled={enviando || espera > 0 || (exigeCaptcha && !captchaToken)}
                onClick={() => void pedirCodigo()}
              >
                {espera > 0 ? `Pedir otro código en ${espera} s` : 'Pedir otro código'}
              </Boton>
              <button
                type="button"
                onClick={cambiarEmail}
                className="w-full text-center text-sm text-slate-600 underline"
              >
                Usar otro email
              </button>
            </div>
          </form>
        )}
      </Tarjeta>
    </Pantalla>
  )
}
