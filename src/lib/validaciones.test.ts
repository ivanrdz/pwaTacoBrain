import { describe, expect, it } from 'vitest';
import { ticketParecido } from './validaciones';
import type { Gasto } from '../data/tipos';

const g = (id: string, proveedor: string, fecha: string, total: number): Gasto => ({ id, proveedor, fecha, total, creadoEn: '', categoria: 'insumos', cuenta: 'efectivo', items: [] });
const registrados = [g('1', 'Carnes El Norte', '2026-12-28', 1850), g('2', 'Tortillería La Esperanza', '2026-12-28', 144)];

describe('ticketParecido', () => {
  it('detecta el mismo ticket aunque el proveedor esté escrito distinto', () => {
    expect(ticketParecido(registrados, { proveedor: 'carnes el norte', fecha: '2026-12-28', total: 1850 })?.id).toBe('1');
    expect(ticketParecido(registrados, { proveedor: 'CARNES EL NORTE.', fecha: '2026-12-28', total: 1850.3 })?.id).toBe('1');
  });

  it('si a uno le falta el proveedor, compara solo fecha y total', () => {
    expect(ticketParecido(registrados, { proveedor: '', fecha: '2026-12-28', total: 144 })?.id).toBe('2');
  });

  it('no confunde tickets de otro día, otro total u otro proveedor', () => {
    expect(ticketParecido(registrados, { proveedor: 'Carnes El Norte', fecha: '2026-12-27', total: 1850 })).toBeNull();
    expect(ticketParecido(registrados, { proveedor: 'Carnes El Norte', fecha: '2026-12-28', total: 1900 })).toBeNull();
    expect(ticketParecido(registrados, { proveedor: 'Abarrotes Don Pepe', fecha: '2026-12-28', total: 1850 })).toBeNull();
  });
});
