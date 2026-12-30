import { useCallback, useEffect, useState } from 'react'
import { ADICIONALES_SUGERIDOS, aBorradorAdicional, BORRADOR_ADICIONAL_VACIO, formatoExtra } from '../lib/adicionales'
import type { Adicional, ValorAdicional } from '../lib/adicionales'
import { consultarAdicionales } from '../lib/consultas'
import { traducirError } from '../lib/errores'
import { supabase } from '../lib/supabase'
import { FormularioAdicional } from './FormularioAdicional'
import { Aviso, Boton } from './ui'

/** Alta, edición, baja (desactivación) y restauración de adicionales. */
export function GestorAdicionales({ negocioId }: { negocioId: string }) {
  const [adicionales, setAdicionales] = useState<Adicional[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [agregando, setAgregando] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [quitando, setQuitando] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'info'; texto: string } | null>(null)
  const [inicialNuevo, setInicialNuevo] = useState(BORRADOR_ADICIONAL_VACIO)

  const aplicar = useCallback((r: { adicionales: Adicional[] | null; error: string | null }) => {
    setErrorCarga(r.error)
    if (r.adicionales) setAdicionales(r.adicionales)
  }, [])
  const cargar = useCallback(async () => aplicar(await consultarAdicionales()), [aplicar])

  useEffect(() => {
    let vigente = true
    void consultarAdicionales().then((r) => {
      if (vigente) aplicar(r)
    })
    return () => {
      vigente = false
    }
  }, [aplicar])

  async function crear(valor: ValorAdicional): Promise<string | null> {
    const { error } = await supabase.from('adicionales').insert({ negocio_id: negocioId, ...valor })
    if (error) return traducirError(error)
    setAgregando(false)
    setAviso({ tipo: 'info', texto: `Agregaste el adicional “${valor.nombre}”.` })
    await cargar()
    return null
  }

  async function actualizar(id: string, valor: ValorAdicional): Promise<string | null> {
    const { error } = await supabase.from('adicionales').update(valor).eq('id', id)
    if (error) return traducirError(error)
    setEditando(null)
    setAviso({ tipo: 'info', texto: 'Cambios guardados. Los turnos ya pedidos no cambian.' })
    await cargar()
    return null
  }

  async function cambiarActivo(a: Adicional, activo: boolean) {
    setAviso(null)
    const { error } = await supabase.from('adicionales').update({ activo }).eq('id', a.id)
    setQuitando(null)
    if (error) {
      setAviso({ tipo: 'error', texto: traducirError(error) })
      return
    }
    setAviso({
      tipo: 'info',
      texto: activo
        ? `Volviste a ofrecer “${a.nombre}”.`
        : `Quitaste “${a.nombre}”. Tus clientas ya no lo ven; los turnos ya pedidos lo conservan.`,
    })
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
  if (!adicionales) {
    return (
      <p role="status" className="text-sm text-apagado">
        Cargando adicionales…
      </p>
    )
  }

  const activos = adicionales.filter((a) => a.activo)
  const quitados = adicionales.filter((a) => !a.activo)

  return (
    <div className="space-y-4">
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {activos.length === 0 && !agregando && (
        <div className="rounded-2xl border border-dashed border-linea bg-white p-5 text-center">
          <p className="font-medium">Todavía no cargaste adicionales</p>
          <p className="mt-1 text-sm text-apagado">Elegí uno de ejemplo o creá el tuyo. Después podés cambiarlo.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {ADICIONALES_SUGERIDOS.map((s) => (
              <button
                key={s.nombre}
                type="button"
                onClick={() => {
                  setInicialNuevo(s)
                  setAgregando(true)
                }}
                className="rounded-full border border-linea bg-marca-suave px-3 py-1.5 text-sm font-medium text-marca-oscuro hover:border-marca"
              >
                + {s.nombre}
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="space-y-3">
        {activos.map((a) => (
          <li key={a.id} className="rounded-2xl border border-linea bg-white p-4">
            {editando === a.id ? (
              <FormularioAdicional
                inicial={aBorradorAdicional(a)}
                textoBoton="Guardar cambios del adicional"
                alGuardar={(v) => actualizar(a.id, v)}
                alCancelar={() => setEditando(null)}
              />
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-semibold">{a.nombre}</p>
                  <p className="shrink-0 text-sm font-semibold text-marca-oscuro">
                    {formatoExtra(a.precio_extra, a.duracion_extra_min)}
                  </p>
                </div>
                {quitando === a.id ? (
                  <div
                    className="mt-3 space-y-2 rounded-xl bg-marca-suave p-3"
                    role="alertdialog"
                    aria-label={`Quitar ${a.nombre}`}
                  >
                    <p className="text-sm">
                      ¿Quitar <strong>{a.nombre}</strong>? Tus clientas dejan de verlo. Lo podés restaurar cuando
                      quieras.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Boton variante="peligro" onClick={() => void cambiarActivo(a, false)}>
                        Sí, quitar
                      </Boton>
                      <Boton variante="secundario" onClick={() => setQuitando(null)}>
                        No, dejarlo
                      </Boton>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAviso(null)
                        setEditando(a.id)
                      }}
                      aria-label={`Editar adicional ${a.nombre}`}
                      className="rounded-full border border-linea px-4 py-1.5 text-sm font-medium hover:bg-marca-suave"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAviso(null)
                        setQuitando(a.id)
                      }}
                      aria-label={`Quitar adicional ${a.nombre}`}
                      className="rounded-full border border-red-200 px-4 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      Quitar
                    </button>
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>

      {agregando ? (
        <div className="rounded-2xl border border-marca/40 bg-white p-4">
          <h3 className="mb-3 font-semibold">Nuevo adicional</h3>
          <FormularioAdicional
            inicial={inicialNuevo}
            textoBoton="Agregar adicional"
            alGuardar={crear}
            alCancelar={() => setAgregando(false)}
          />
        </div>
      ) : (
        <Boton
          variante={activos.length === 0 ? 'principal' : 'secundario'}
          onClick={() => {
            setAviso(null)
            setInicialNuevo(BORRADOR_ADICIONAL_VACIO)
            setAgregando(true)
          }}
        >
          + Agregar adicional
        </Boton>
      )}

      {quitados.length > 0 && (
        <details className="rounded-2xl border border-linea bg-white p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Adicionales que ya no ofrezco ({quitados.length})
          </summary>
          <ul className="mt-3 space-y-2">
            {quitados.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-apagado">
                  {a.nombre} · {formatoExtra(a.precio_extra, a.duracion_extra_min)}
                </span>
                <button
                  type="button"
                  onClick={() => void cambiarActivo(a, true)}
                  aria-label={`Restaurar adicional ${a.nombre}`}
                  className="shrink-0 rounded-full border border-linea px-3 py-1 font-medium hover:bg-marca-suave"
                >
                  Restaurar
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
