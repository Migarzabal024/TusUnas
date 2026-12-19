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
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">{children}</div>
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
      : 'border-teal-200 bg-teal-50 text-teal-900'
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
  variante?: 'principal' | 'secundario'
}

export function Boton({ variante = 'principal', className = '', ...props }: BotonProps) {
  const base =
    'inline-flex w-full items-center justify-center rounded-lg px-4 py-3 text-base font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-marca focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
  const estilo =
    variante === 'principal'
      ? 'bg-marca text-white hover:bg-marca-oscuro'
      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
  return <button className={`${base} ${estilo} ${className}`} {...props} />
}
