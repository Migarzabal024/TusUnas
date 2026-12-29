/**
 * Normaliza un número de WhatsApp a formato internacional solo con dígitos
 * (por defecto Argentina, móvil: 549 + área + número). Devuelve null si no
 * parece un número válido. Debe coincidir con la restricción de la base:
 * ^[0-9]{10,15}$ (docs/hito-1-4.md, T7; misma regla que la función normalizar_telefono de la base).
 */
export function normalizarWhatsApp(entrada: string): string | null {
  const crudo = entrada.trim()
  let d = crudo.replace(/\D/g, '')
  if (d === '') return null

  // Otro país, escrito con "+": se respeta tal cual.
  if (crudo.startsWith('+') && !d.startsWith('54')) {
    return d.length >= 10 && d.length <= 15 ? d : null
  }

  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('54')) {
    d = d.slice(2)
    if (d.startsWith('9')) d = d.slice(1)
  }
  if (d.startsWith('0')) d = d.slice(1) // prefijo de discado nacional

  // Quita el "15" de celular que se escribe después del código de área.
  if (d.length === 12) {
    for (const largoArea of [2, 3, 4]) {
      if (d.slice(largoArea, largoArea + 2) === '15') {
        d = d.slice(0, largoArea) + d.slice(largoArea + 2)
        break
      }
    }
  }

  return d.length === 10 ? '549' + d : null
}

/** Muestra un número normalizado de forma legible: +54 9 11 5555-1111. */
export function mostrarWhatsApp(normalizado: string): string {
  if (/^549\d{10}$/.test(normalizado)) {
    const n = normalizado.slice(3)
    const largoArea = n.startsWith('11') ? 2 : 3
    const resto = n.slice(largoArea)
    return `+54 9 ${n.slice(0, largoArea)} ${resto.slice(0, resto.length - 4)}-${resto.slice(-4)}`
  }
  return '+' + normalizado
}

export function enlaceWhatsApp(normalizado: string, mensaje?: string): string {
  const base = `https://wa.me/${normalizado}`
  return mensaje ? `${base}?text=${encodeURIComponent(mensaje)}` : base
}
