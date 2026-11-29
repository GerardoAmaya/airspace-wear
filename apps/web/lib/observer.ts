// El navegador puede entregar varios avisos del mismo elemento en un solo
// lote (por ejemplo "fuera" y "dentro" seguidos tras restaurar el scroll al
// recargar). Con un solo elemento observado, el último es el estado actual;
// leer solo el primero dejaba secciones "fuera de vista" para siempre.
export function lastEntry(entries: IntersectionObserverEntry[]): IntersectionObserverEntry {
  return entries[entries.length - 1]!;
}
