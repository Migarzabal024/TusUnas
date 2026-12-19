import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function Pantalla({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
      {children}
    </main>
  )
}

export function Tarjeta({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-linea bg-white p-6 shadow-sm sm:p-8">{children}</div>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <Pantalla>
      <p role="status" className="text-center text-slate-500">
        {texto}
      </p>
    </Pantalla>
  )
}

export function Aviso({ tipo, children }: { tipo: 'error' | 'info'; children: ReactNode }) {
  const estilos =
    tipo === 'error'
      ? 'border-red-200 bg-red-50 text-red-800'
      : 'border-marca/30 bg-marca-suave text-marca-oscuro'
  return (
    <p
      role={tipo === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border px-3 py-2 text-sm ${estilos}`}
    >
      {children}
    </p>
  )
}

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: 'principal' | 'secundario' | 'peligro'
}

export function Boton({ variante = 'principal', className = '', ...props }: BotonProps) {
  const base =
    'inline-flex w-full items-center justify-center rounded-full px-4 py-3 text-base font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-marca focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
  const estilo =
    variante === 'principal'
      ? 'degradado text-white hover:opacity-90'
      : variante === 'peligro'
        ? 'border border-red-300 bg-white text-red-700 hover:bg-red-50'
        : 'border border-linea bg-white text-tinta hover:bg-marca-suave'
  return <button className={`${base} ${estilo} ${className}`} {...props} />
}

/** Logo y nombre de la aplicación. */
export function Marca({ tamano = 'normal' }: { tamano?: 'normal' | 'grande' }) {
  const caja = tamano === 'grande' ? 'h-14 w-14 rounded-2xl' : 'h-9 w-9 rounded-xl'
  const texto = tamano === 'grande' ? 'text-3xl' : 'text-xl'
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`degradado inline-flex items-center justify-center ${caja}`}>
        <img src="/logo.png" alt="" className="h-3/4 w-3/4 object-contain brightness-0 invert" />
      </span>
      <span className={`font-bold text-tinta ${texto}`}>
        Tus<span className="text-marca">Uñas</span>
      </span>
    </span>
  )
}

export const CLASE_CAMPO =
  'w-full rounded-xl border border-linea bg-white px-3 py-3 text-base focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/30'
