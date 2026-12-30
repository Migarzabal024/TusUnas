import { formatoExtra } from '../lib/adicionales'
import { iniciales } from '../lib/pagina'
import type { PaginaPublica } from '../lib/pagina'
import { formatoDuracion, formatoPrecio } from '../lib/servicios'
import { HorariosDisponibles } from './HorariosDisponibles'

/** La página que ve la clienta. Se usa en la ruta pública y en la vista previa. */
export function PaginaNegocio({ pagina, conHorarios = false }: { pagina: PaginaPublica; conHorarios?: boolean }) {
  return (
    <article className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-linea bg-white shadow-sm">
      <header className="degradado px-6 pb-8 pt-8 text-white">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 text-2xl font-bold">
          {iniciales(pagina.nombre)}
        </div>
        <h1 className="text-2xl font-bold">{pagina.nombre}</h1>
      </header>

      <div className="space-y-4 p-6">
        <section aria-labelledby="titulo-servicios">
          <h2 id="titulo-servicios" className="mb-3 font-semibold">
            Servicios
          </h2>
          {pagina.servicios.length === 0 ? (
            <p className="text-sm text-apagado">Todavía no hay servicios cargados.</p>
          ) : (
            <ul className="space-y-3">
              {pagina.servicios.map((s) => (
                <li key={s.id} className="rounded-2xl border border-linea p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{s.nombre}</p>
                      <p className="mt-1 text-sm text-apagado">{formatoDuracion(s.duracion_min)}</p>
                    </div>
                    <p className="shrink-0 font-semibold text-marca-oscuro">{formatoPrecio(s.precio)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Cuando la clienta ya puede elegir, los adicionales se ven en el formulario de turno. */}
        {pagina.adicionales.length > 0 && !(conHorarios && pagina.agenda_habilitada) && (
          <section aria-labelledby="titulo-adicionales">
            <h2 id="titulo-adicionales" className="mb-3 font-semibold">
              Adicionales
            </h2>
            <ul className="space-y-2">
              {pagina.adicionales.map((a) => (
                <li
                  key={a.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-linea px-4 py-3 text-sm"
                >
                  <span className="min-w-0 font-medium">{a.nombre}</span>
                  <span className="shrink-0 font-semibold text-marca-oscuro">
                    {formatoExtra(a.precio_extra, a.duracion_extra_min)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-apagado">Los podés sumar a cualquier servicio al pedir tu turno.</p>
          </section>
        )}

        {pagina.agenda_habilitada ? (
          conHorarios ? (
            <HorariosDisponibles pagina={pagina} />
          ) : (
            <p className="rounded-xl bg-marca-suave px-3 py-2 text-sm text-marca-oscuro">
              Acá tus clientas van a elegir servicio, día y hora, y te van a pedir el turno con su nombre y teléfono.
            </p>
          )
        ) : (
          <p role="status" className="rounded-xl bg-marca-suave px-3 py-2 text-sm text-marca-oscuro">
            Por ahora no recibe turnos por acá.
          </p>
        )}

        <p className="rounded-xl bg-marca-suave px-3 py-2 text-sm text-marca-oscuro">
          Los turnos los confirma la profesional. El precio se paga en el turno.
        </p>
      </div>
    </article>
  )
}
