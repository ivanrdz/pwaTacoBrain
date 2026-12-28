import { useEffect, useState } from 'react';
import { almacen } from '../data/almacen';
import { calcularDecisiones, type Decisiones } from '../data/operaciones';
import { dinero } from '../lib/dinero';
import { rangoDe } from '../lib/fechas';
import { EstadoConexion } from '../componentes/EstadoConexion';
import { Icono, type NombreIcono } from '../componentes/Icono';
import type { Pantalla } from '../App';

const CLAVE_PASOS = 'tb:primeros-pasos-ocultos';

function leerOcultos(): boolean {
  try {
    return localStorage.getItem(CLAVE_PASOS) === '1';
  } catch {
    return false;
  }
}

interface Paso {
  texto: string;
  hecho: boolean;
  ir: Pantalla;
}

/** Los pasos para que los números salgan bien desde el primer día (heurística 10: ayuda donde se necesita). */
function pasosPendientes(d: Decisiones): Paso[] {
  return [
    { texto: 'Pon tus productos, precios y qué lleva cada uno', hecho: d.productos.some((p) => (p.producto.receta?.length ?? 0) > 0), ir: 'productos' },
    { texto: 'Anota tus gastos fijos del mes', hecho: d.fijos.fuente === 'anotados', ir: 'dinero' },
    { texto: 'Anota con cuánto dinero empiezas', hecho: d.config.cajaInicial > 0 || d.config.bancoInicial > 0, ir: 'dinero' },
    { texto: 'Cobra tu primera venta', hecho: d.er4Semanas.numVentas > 0, ir: 'vender' }
  ];
}

const hoyLargo = () => {
  const t = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

function BotonGrande({ icono, texto, sub, onClick, principal = false }: { icono: NombreIcono; texto: string; sub?: string; onClick: () => void; principal?: boolean }) {
  return (
    <button type="button" className={principal ? 'boton-grande principal' : 'boton-grande'} onClick={onClick}>
      <span className="icono-acento">
        <Icono nombre={icono} tam={principal ? 48 : 40} />
      </span>
      <span className="boton-grande-pila">
        <span className="boton-grande-texto">{texto}</span>
        {sub && <span className="boton-grande-sub">{sub}</span>}
      </span>
    </button>
  );
}

export function Inicio({ ir }: { ir: (p: Pantalla) => void }) {
  const [nombre, setNombre] = useState('');
  const [hoy, setHoy] = useState<{ ventas: number; num: number; gastos: number } | null>(null);
  const [decisiones, setDecisiones] = useState<Decisiones | null>(null);
  const [pasosOcultos, setPasosOcultos] = useState(leerOcultos);
  const a = almacen();

  useEffect(() => {
    let vivo = true;
    const r = rangoDe('hoy');
    Promise.all([a.nombreNegocio(), a.ventasEntre(r.desde, r.hasta), a.gastosEntre(r.desde, r.hasta)])
      .then(([n, v, g]) => {
        if (!vivo) return;
        setNombre(n);
        setHoy({ ventas: v.reduce((s, x) => s + x.total, 0), num: v.length, gastos: g.reduce((s, x) => s + x.total, 0) });
      })
      .catch(() => vivo && setHoy({ ventas: 0, num: 0, gastos: 0 }));
    calcularDecisiones(a)
      .then((d) => vivo && setDecisiones(d))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [a]);

  function ocultarPasos() {
    setPasosOcultos(true);
    try {
      localStorage.setItem(CLAVE_PASOS, '1');
    } catch {
      /* sin almacenamiento: se vuelve a mostrar la próxima vez */
    }
  }

  const equilibrio = decisiones?.equilibrio?.diario ?? null;
  const pasos = decisiones ? pasosPendientes(decisiones) : [];
  const hechos = pasos.filter((p) => p.hecho).length;
  const mostrarPasos = !pasosOcultos && pasos.length > 0 && hechos < pasos.length;

  return (
    <main className="pantalla inicio">
      <header className="inicio-arriba">
        <div>
          <div className="fecha">{hoyLargo()}</div>
          <h1 className="negocio">{nombre || ' '}</h1>
        </div>
        <button type="button" className="btn-con-texto" onClick={() => ir('productos')}>
          <Icono nombre="ajustes" />
          <span>Ajustes</span>
        </button>
      </header>

      <EstadoConexion />
      {a.modo === 'demo' && <div className="aviso-demo">Demo: lo que registres se guarda solo en este celular.</div>}

      <section className="tarjeta-hoy" aria-label="Resumen de hoy">
        <div className="tarjeta-hoy-fila">
          <div>
            <div className="etiqueta">Vendido hoy</div>
            <div className="cifra-grande">{hoy ? dinero(hoy.ventas) : '…'}</div>
          </div>
          <div className="derecha">
            <div className="etiqueta">Gastado hoy</div>
            <div className="cifra-media">{hoy ? dinero(hoy.gastos) : '…'}</div>
          </div>
        </div>
        <div className="detalle">{hoy ? (hoy.num === 1 ? '1 venta cobrada' : `${hoy.num} ventas cobradas`) : ' '}</div>
        {hoy && equilibrio !== null && (
          <div className="equilibrio-hoy">
            <div className="equilibrio-texto">
              {hoy.ventas >= equilibrio ? '¡Hoy ya cubriste tus gastos!' : `Te faltan ${dinero(equilibrio - hoy.ventas)} para cubrir tus gastos de hoy`}
            </div>
            <div className="barra barra-oscura" role="presentation">
              <div className={hoy.ventas >= equilibrio ? 'barra-relleno verde' : 'barra-relleno'} style={{ width: `${Math.min(100, (hoy.ventas / equilibrio) * 100)}%` }} />
            </div>
          </div>
        )}
      </section>

      {mostrarPasos && (
        <section className="tarjeta-pasos" aria-label="Para empezar">
          <div className="tarjeta-pasos-arriba">
            <h2 className="tarjeta-pasos-titulo">Para empezar</h2>
            <span className="detalle-gris">
              {hechos} de {pasos.length}
            </span>
          </div>
          <div className="segmentos-avance" role="presentation">
            {pasos.map((p, i) => (
              <span key={i} className={p.hecho ? 'segmento-avance hecho' : 'segmento-avance'} />
            ))}
          </div>
          {pasos
            .filter((p) => !p.hecho)
            .map((p) => (
              <button key={p.texto} type="button" className="paso" onClick={() => ir(p.ir)}>
                <span>{p.texto}</span>
                <Icono nombre="siguiente" />
              </button>
            ))}
          <button type="button" className="btn-texto" onClick={ocultarPasos}>
            Ya no mostrar
          </button>
        </section>
      )}

      <BotonGrande principal icono="vender" texto="Vender" onClick={() => ir('vender')} />
      <BotonGrande icono="camara" texto="Foto al ticket" sub="Registra lo que compraste" onClick={() => ir('foto')} />
      <BotonGrande icono="caja" texto="Inventario" sub="Saca lo que usaste hoy" onClick={() => ir('inventario')} />
      <BotonGrande icono="microfono" texto="¿Cómo me fue?" sub="Pregunta y escucha tu semana" onClick={() => ir('reporte')} />
      <BotonGrande icono="foco" texto="Mi negocio" sub="Consejos, metas y precios" onClick={() => ir('negocio')} />
    </main>
  );
}
