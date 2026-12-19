// Debe coincidir con la restricción de la base (docs/etapa-1.md, R5).
export const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/

/** Convierte un nombre comercial en un identificador de enlace sugerido. */
export function sugerirSlug(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
}

/** Limpia lo que la persona escribe a mano en el campo del enlace. */
export function limpiarSlugEscrito(valor: string): string {
  return valor
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 40)
}

export function slugValido(slug: string): boolean {
  return SLUG_REGEX.test(slug)
}
