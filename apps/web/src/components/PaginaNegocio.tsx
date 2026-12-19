import { ETIQUETA_MODALIDAD } from '../lib/negocio'
import { iniciales } from '../lib/pagina'
import type { PaginaPublica } from '../lib/pagina'
import { formatoDuracion, formatoPrecio } from '../lib/servicios'
import { enlaceWhatsApp } from '../lib/telefono'

/** La página que ve la clienta. Se usa en la ruta pública y en la vista previa. */
export function PaginaNegocio({ pagina }: { pagina: PaginaPublica }) {
  return (
    <article className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-linea bg-white shadow-sm">
      <header className="degradado px-6 pb-8 pt-8 text-white">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 text-2xl font-bold">
          {iniciales(pagina.nombre)}
        </div>
        <h1 className="text-2xl font-bold">{pagina.nombre}</h1>
        {pagina.descripcion && <p className="mt-2 text-sm text-white/90">{pagina.descripcion}</p>}
        <ul className="mt-4 flex flex-wrap gap-2">
          {pagina.modalidades.map((m) => (
            <li key={m} className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium">
              {ETIQUETA_MODALIDAD[m]}
            </li>
          ))}
        </ul>
      </header>

      <div className="space-y-4 p-6">
        {pagina.pausado && (
          <p role="status" className="rounded-xl bg-marca-suave px-3 py-2 text-sm text-marca-oscuro">
            En este momento no está recibiendo reservas.
          </p>
        )}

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
                      {s.descripcion && <p className="text-sm text-apagado">{s.descripcion}</p>}
                      <p className="mt-1 text-sm text-apagado">
                        {formatoDuracion(s.duracion_min)}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold text-marca-oscuro">{formatoPrecio(s.precio)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="rounded-xl bg-marca-suave px-3 py-2 text-sm text-marca-oscuro">
          Muy pronto vas a poder reservar tu turno desde acá. Mientras tanto, escribinos.
        </p>

        {pagina.contacto_whatsapp && (
          <a
            href={enlaceWhatsApp(pagina.contacto_whatsapp, `Hola ${pagina.nombre}, quiero consultar por un turno.`)}
            target="_blank"
            rel="noreferrer noopener"
            className="degradado inline-flex w-full items-center justify-center rounded-full px-4 py-3 text-base font-semibold text-white hover:opacity-90"
          >
            Consultar por WhatsApp
          </a>
        )}
      </div>
    </article>
  )
}
