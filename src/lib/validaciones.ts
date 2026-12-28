// Validaciones que previenen errores antes de guardar (heurística 05 de Nielsen).
import type { Gasto } from '../data/tipos';

function normalizar(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

/**
 * Busca un gasto ya registrado que parezca el mismo ticket: misma fecha, mismo total
 * (con tolerancia de 50 centavos) y mismo proveedor (si los dos lo tienen).
 * Registrar dos veces un ticket es el error más común y duplica los gastos.
 */
export function ticketParecido(registrados: Gasto[], nuevo: Pick<Gasto, 'fecha' | 'total' | 'proveedor'>): Gasto | null {
  const prov = normalizar(nuevo.proveedor);
  return (
    registrados.find((g) => {
      if (g.fecha !== nuevo.fecha || Math.abs(g.total - nuevo.total) > 0.5) return false;
      const otro = normalizar(g.proveedor);
      return !prov || !otro || prov === otro;
    }) ?? null
  );
}
