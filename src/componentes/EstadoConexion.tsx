import { useEffect, useState } from 'react';
import { almacen } from '../data/almacen';
import { Icono } from './Icono';

/**
 * Le dice al taquero si hay internet y si quedan movimientos sin subir (heurística 01:
 * visibilidad del estado del sistema). Sin esto, no sabe si lo que registró ya está a salvo.
 * Solo aparece en modo nube y cuando hay algo que decir.
 */
export function EstadoConexion() {
  const a = almacen();
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  const [pendientes, setPendientes] = useState(() => a.pendientes());

  useEffect(() => {
    if (a.modo !== 'nube') return;
    const actualizar = () => {
      setEnLinea(navigator.onLine);
      setPendientes(a.pendientes());
    };
    window.addEventListener('online', actualizar);
    window.addEventListener('offline', actualizar);
    const t = window.setInterval(actualizar, 4000);
    return () => {
      window.removeEventListener('online', actualizar);
      window.removeEventListener('offline', actualizar);
      window.clearInterval(t);
    };
  }, [a]);

  if (a.modo !== 'nube' || (enLinea && pendientes === 0)) return null;

  const movs = pendientes === 1 ? '1 movimiento' : `${pendientes} movimientos`;
  return (
    <div className={enLinea ? 'estado-conexion subiendo' : 'estado-conexion'} role="status">
      <Icono nombre={enLinea ? 'nube' : 'sinSenal'} />
      <span>{enLinea ? `Subiendo ${movs}…` : pendientes > 0 ? `Sin internet. ${movs} guardados en el celular; se suben solos al volver la señal.` : 'Sin internet. Puedes seguir vendiendo: se guarda en el celular.'}</span>
    </div>
  );
}
