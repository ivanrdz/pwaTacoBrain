import type { ReactNode } from 'react';
import { Icono } from './Icono';

/**
 * Encabezado de cada pantalla: regresar a la izquierda (siempre en el mismo lugar), título y,
 * si la pantalla lo necesita, una acción a la derecha con ícono y texto (nunca solo ícono).
 */
export function Encabezado({ titulo, onRegresar, oscuro = false, accion }: { titulo: string; onRegresar: () => void; oscuro?: boolean; accion?: ReactNode }) {
  return (
    <header className="encabezado">
      <button type="button" className={oscuro ? 'btn-regresar oscuro' : 'btn-regresar'} onClick={onRegresar} aria-label="Regresar al inicio">
        <Icono nombre="regresar" />
      </button>
      <h1>{titulo}</h1>
      {accion && <div className="encabezado-accion">{accion}</div>}
    </header>
  );
}
