import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNegocio } from '../context/NegocioContext'
import { traducirError } from '../lib/errores'
import { ETIQUETA_MODALIDAD } from '../lib/negocio'
import type { Modalidad, Negocio } from '../lib/negocio'
import { supabase } from '../lib/supabase'
import { mostrarWhatsApp, normalizarWhatsApp } from '../lib/telefono'
import { Aviso, Boton, CLASE_CAMPO } from './ui'

interface Props {
  negocio: Negocio
  textoBoton: string
  /** Se llama después de guardar con éxito. */
  alGuardar?: () => void
}

/** Descripción, WhatsApp y modalidades: lo que ve la clienta en la página. */
export function FormularioDatos({ negocio, textoBoton, alGuardar }: Props) {
  const { refrescar } = useNegocio()
  const [descripcion, setDescripcion] = useState(negocio.descripcion ?? '')
  const [whatsapp, setWhatsapp] = useState(
    negocio.contacto_whatsapp ? mostrarWhatsApp(negocio.contacto_whatsapp) : '',
  )
  const [modalidades, setModalidades] = useState<Modalidad[]>(negocio.modalidades)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)

  const normalizado = whatsapp.trim() === '' ? null : normalizarWhatsApp(whatsapp)

  function alternar(m: Modalidad) {
    setGuardado(false)
    setModalidades((actuales) =>
      actuales.includes(m) ? actuales.filter((x) => x !== m) : [...actuales, m],
    )
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setGuardado(false)
    if (whatsapp.trim() === '' || normalizado === null) {
      setError('Escribí un número de WhatsApp válido, con código de área. Ejemplo: 11 5555 1111.')
      return
    }
    if (modalidades.length === 0) {
      setError('Elegí dónde atendés: en el local, a domicilio o ambas.')
      return
    }
    if (descripcion.trim().length > 300) {
      setError('La descripción puede tener hasta 300 caracteres.')
      return
    }
    setGuardando(true)
    const { error: err } = await supabase
      .from('negocios')
      .update({
        descripcion: descripcion.trim() === '' ? null : descripcion.trim(),
        contacto_whatsapp: normalizado,
        modalidades: (['local', 'domicilio'] as Modalidad[]).filter((m) => modalidades.includes(m)),
      })
      .eq('id', negocio.id)
    if (err) {
      setGuardando(false)
      setError(traducirError(err))
      return
    }
    await refrescar()
    setGuardando(false)
    setGuardado(true)
    alGuardar?.()
  }

  return (
    <form onSubmit={guardar} className="space-y-4" noValidate>
      <div>
        <label htmlFor="descripcion" className="mb-1 block text-sm font-medium">
          Descripción <span className="font-normal text-apagado">(opcional)</span>
        </label>
        <textarea
          id="descripcion"
          rows={3}
          maxLength={300}
          value={descripcion}
          onChange={(e) => {
            setGuardado(false)
            setDescripcion(e.target.value)
          }}
          className={CLASE_CAMPO}
          placeholder="Manicuría y nail art. Atiendo con turno previo."
        />
        <p className="mt-1 text-xs text-apagado">{descripcion.length}/300</p>
      </div>

      <div>
        <label htmlFor="whatsapp" className="mb-1 block text-sm font-medium">
          Tu WhatsApp
        </label>
        <input
          id="whatsapp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={whatsapp}
          onChange={(e) => {
            setGuardado(false)
            setWhatsapp(e.target.value)
          }}
          aria-describedby="whatsapp-ayuda"
          className={CLASE_CAMPO}
          placeholder="11 5555 1111"
        />
        <p id="whatsapp-ayuda" aria-live="polite" className="mt-1 min-h-5 text-sm">
          {normalizado ? (
            <span className="text-marca-oscuro">✓ Tus clientas van a escribirte a {mostrarWhatsApp(normalizado)}</span>
          ) : whatsapp.trim() !== '' ? (
            <span className="text-red-700">Revisá el número: con código de área y sin el 0 ni el 15.</span>
          ) : (
            <span className="text-apagado">Con código de área, sin el 0 ni el 15.</span>
          )}
        </p>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">Dónde atendés</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ETIQUETA_MODALIDAD) as Modalidad[]).map((m) => (
            <label
              key={m}
              className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${
                modalidades.includes(m)
                  ? 'border-marca bg-marca-suave text-marca-oscuro'
                  : 'border-linea bg-white text-tinta'
              }`}
            >
              <input
                type="checkbox"
                className="accent-marca"
                checked={modalidades.includes(m)}
                onChange={() => alternar(m)}
              />
              {ETIQUETA_MODALIDAD[m]}
            </label>
          ))}
        </div>
      </fieldset>

      {error && <Aviso tipo="error">{error}</Aviso>}
      {guardado && <Aviso tipo="info">Guardado.</Aviso>}
      <Boton type="submit" disabled={guardando}>
        {guardando ? 'Guardando…' : textoBoton}
      </Boton>
    </form>
  )
}
