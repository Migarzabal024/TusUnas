import { useCallback, useEffect, useState } from 'react'
import { traducirError } from '../lib/errores'
import { consultarServicios } from '../lib/consultas'
import { aBorrador, BORRADOR_VACIO, formatoDuracion, formatoPrecio, SERVICIOS_SUGERIDOS } from '../lib/servicios'
import type { Servicio, ValorServicio } from '../lib/servicios'
import { supabase } from '../lib/supabase'
import { FormularioServicio } from './FormularioServicio'
import { Aviso, Boton } from './ui'

interface Props {
  negocioId: string
  /** Se avisa cada vez que cambia la lista (para habilitar "Siguiente"). */
  alCambiar?: (servicios: Servicio[]) => void
}

/** Alta, edición, baja (desactivación) y restauración de servicios. */
export function GestorServicios({ negocioId, alCambiar }: Props) {
  const [servicios, setServicios] = useState<Servicio[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [agregando, setAgregando] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [quitando, setQuitando] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'info'; texto: string } | null>(null)
  const [sugeridoInicial, setSugeridoInicial] = useState(BORRADOR_VACIO)

  const aplicar = useCallback(
    (r: { servicios: Servicio[] | null; error: string | null }) => {
      setErrorCarga(r.error)
      if (r.servicios) {
        setServicios(r.servicios)
        alCambiar?.(r.servicios)
      }
    },
    [alCambiar],
  )

  const cargar = useCallback(async () => aplicar(await consultarServicios()), [aplicar])

  useEffect(() => {
    let vigente = true
    void consultarServicios().then((r) => {
      if (vigente) aplicar(r)
    })
    return () => {
      vigente = false
    }
  }, [aplicar])

  async function crear(valor: ValorServicio): Promise<string | null> {
    const { error } = await supabase.from('servicios').insert({ negocio_id: negocioId, ...valor })
    if (error) return traducirError(error)
    setAgregando(false)
    setAviso({ tipo: 'info', texto: `Agregaste “${valor.nombre}”.` })
    await cargar()
    return null
  }

  async function actualizar(id: string, valor: ValorServicio): Promise<string | null> {
    const { error } = await supabase.from('servicios').update(valor).eq('id', id)
    if (error) return traducirError(error)
    setEditando(null)
    setAviso({ tipo: 'info', texto: 'Cambios guardados. Valen para los turnos nuevos.' })
    await cargar()
    return null
  }

  async function cambiarActivo(s: Servicio, activo: boolean) {
    setAviso(null)
    const { error } = await supabase.from('servicios').update({ activo }).eq('id', s.id)
    setQuitando(null)
    if (error) {
      setAviso({ tipo: 'error', texto: traducirError(error) })
      return
    }
    setAviso({
      tipo: 'info',
      texto: activo
        ? `Volviste a ofrecer “${s.nombre}”.`
        : `Quitaste “${s.nombre}”. Tus clientas ya no lo ven; si lo necesitás de nuevo, podés restaurarlo.`,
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
  if (!servicios) return <p role="status" className="text-sm text-apagado">Cargando servicios…</p>

  const activos = servicios.filter((s) => s.activo)
  const quitados = servicios.filter((s) => !s.activo)

  return (
    <div className="space-y-4">
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {activos.length === 0 && !agregando && (
        <div className="rounded-2xl border border-dashed border-linea bg-white p-5 text-center">
          <p className="font-medium">Todavía no cargaste servicios</p>
          <p className="mt-1 text-sm text-apagado">Elegí uno de ejemplo o creá el tuyo. Después podés cambiarlo.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {SERVICIOS_SUGERIDOS.map((s) => (
              <button
                key={s.nombre}
                type="button"
                onClick={() => {
                  setSugeridoInicial(s)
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
        {activos.map((s) => (
          <li key={s.id} className="rounded-2xl border border-linea bg-white p-4">
            {editando === s.id ? (
              <FormularioServicio
                inicial={aBorrador(s)}
                textoBoton="Guardar cambios"
                alGuardar={(v) => actualizar(s.id, v)}
                alCancelar={() => setEditando(null)}
              />
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{s.nombre}</p>
                    {s.descripcion && <p className="text-sm text-apagado">{s.descripcion}</p>}
                    <p className="mt-1 text-sm text-apagado">
                      {formatoDuracion(s.duracion_min)}
                      {s.tiempo_adicional_min > 0 && ` + ${formatoDuracion(s.tiempo_adicional_min)} de preparación`}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold text-marca-oscuro">{formatoPrecio(s.precio)}</p>
                </div>
                {quitando === s.id ? (
                  <div className="mt-3 space-y-2 rounded-xl bg-marca-suave p-3" role="alertdialog" aria-label={`Quitar ${s.nombre}`}>
                    <p className="text-sm">
                      ¿Quitar <strong>{s.nombre}</strong>? Tus clientas dejan de verlo. Los turnos ya reservados no se
                      tocan y lo podés restaurar cuando quieras.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Boton variante="peligro" onClick={() => void cambiarActivo(s, false)}>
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
                        setEditando(s.id)
                      }}
                      className="rounded-full border border-linea px-4 py-1.5 text-sm font-medium hover:bg-marca-suave"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAviso(null)
                        setQuitando(s.id)
                      }}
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
          <h3 className="mb-3 font-semibold">Nuevo servicio</h3>
          <FormularioServicio
            inicial={sugeridoInicial}
            textoBoton="Agregar servicio"
            alGuardar={crear}
            alCancelar={() => setAgregando(false)}
          />
        </div>
      ) : (
        <Boton
          variante={activos.length === 0 ? 'principal' : 'secundario'}
          onClick={() => {
            setAviso(null)
            setSugeridoInicial(BORRADOR_VACIO)
            setAgregando(true)
          }}
        >
          + Agregar servicio
        </Boton>
      )}

      {quitados.length > 0 && (
        <details className="rounded-2xl border border-linea bg-white p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Servicios que ya no ofrezco ({quitados.length})
          </summary>
          <ul className="mt-3 space-y-2">
            {quitados.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-apagado">
                  {s.nombre} · {formatoPrecio(s.precio)}
                </span>
                <button
                  type="button"
                  onClick={() => void cambiarActivo(s, true)}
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
