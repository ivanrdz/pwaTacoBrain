import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { almacen } from '../data/almacen';
import { borrarCompra, guardarCompra } from '../data/operaciones';
import { CATEGORIAS, NOMBRE_CATEGORIA, type Categoria, type Cuenta, type Gasto, type Insumo, type ItemCompra } from '../data/tipos';
import { dinero } from '../lib/dinero';
import { fechaBonita, fechaISO, rangoDe } from '../lib/fechas';
import { nuevoId } from '../lib/id';
import { comprimirFoto } from '../lib/imagen';
import { ticketParecido } from '../lib/validaciones';
import { Encabezado } from '../componentes/Encabezado';
import { EditorRenglon } from '../componentes/EditorRenglon';
import { Icono } from '../componentes/Icono';
import { TecladoNumerico } from '../componentes/TecladoNumerico';

type Paso = 'listo' | 'leyendo' | 'confirmar' | 'guardado';

export function FotoTicket({ regresar }: { regresar: () => void }) {
  const a = almacen();
  const entrada = useRef<HTMLInputElement>(null);
  const [paso, setPaso] = useState<Paso>('listo');
  const [foto, setFoto] = useState<Blob | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [proveedor, setProveedor] = useState('');
  const [fecha, setFecha] = useState(fechaISO(new Date()));
  const [total, setTotal] = useState<number | null>(null);
  const [categoria, setCategoria] = useState<Categoria>('insumos');
  const [cuenta, setCuenta] = useState<Cuenta>('efectivo');
  const [items, setItems] = useState<ItemCompra[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [editando, setEditando] = useState<number | 'nuevo' | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [teclado, setTeclado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [gastosHoy, setGastosHoy] = useState<Gasto[]>([]);
  const [quitando, setQuitando] = useState<string | null>(null);

  async function cargarGastosHoy() {
    const r = rangoDe('hoy');
    try {
      const g = await a.gastosEntre(r.desde, r.hasta);
      setGastosHoy([...g].sort((x, y) => y.creadoEn.localeCompare(x.creadoEn)));
    } catch {
      /* la lista es de apoyo: si no carga, se puede seguir registrando */
    }
  }

  useEffect(() => {
    a.listarInsumos().then(setInsumos).catch(() => undefined);
    void cargarGastosHoy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a]);

  useEffect(
    () => () => {
      if (vista) URL.revokeObjectURL(vista);
    },
    [vista]
  );

  async function alElegir(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setFoto(archivo);
    setVista(URL.createObjectURL(archivo));
    setProblema(null);
    setPaso('leyendo');
    try {
      const r = await a.leerTicket(archivo);
      setProveedor(r.proveedor ?? '');
      setFecha(r.fecha ?? fechaISO(new Date()));
      setTotal(r.total);
      setCategoria(r.categoria ?? 'insumos');
      setItems(r.items ?? []);
      if (!r.total) {
        setProblema('No pude leer el total. Escríbelo tú.');
        setTeclado(true);
      }
    } catch (e) {
      setProveedor('');
      setFecha(fechaISO(new Date()));
      setTotal(null);
      setCategoria('insumos');
      setItems([]);
      const motivo = (e as Error)?.message;
      if (motivo === 'sin-lector') setProblema('En esta demo escribe el total. En la versión final se lee solo de la foto.');
      else if (motivo === 'limite-ia') setProblema('Hoy ya se leyeron muchos tickets. Escribe el total y se guarda igual.');
      else setProblema(navigator.onLine ? 'No pude leer el ticket. Escribe el total.' : 'Sin internet. Escribe el total y se guarda igual.');
      setTeclado(true);
    }
    setPaso('confirmar');
  }

  async function guardar() {
    if (!total || guardando) return;
    setGuardando(true);
    try {
      // Prevenir el error más común: registrar dos veces el mismo ticket (heurística 05)
      const r = rangoDe('hoy');
      const mismoDia = fecha === fechaISO(r.desde) ? gastosHoy : await a.gastosEntre(new Date(`${fecha}T00:00:00`), new Date(new Date(`${fecha}T00:00:00`).getTime() + 86_400_000));
      const parecido = ticketParecido(mismoDia, { fecha, total, proveedor });
      if (parecido && !window.confirm(`Ya registraste un ticket de ${dinero(parecido.total)}${parecido.proveedor ? ` de ${parecido.proveedor}` : ''} ese día. ¿Es otro ticket distinto?`)) {
        setGuardando(false);
        return;
      }
      const comprimida = foto && a.modo === 'nube' && navigator.onLine ? await comprimirFoto(foto) : undefined;
      await guardarCompra(
        a,
        { id: nuevoId(), proveedor: proveedor.trim(), fecha, total, creadoEn: new Date().toISOString(), categoria, cuenta, items: categoria === 'insumos' ? items : [] },
        comprimida
      );
      await cargarGastosHoy();
      navigator.vibrate?.(60);
      setPaso('guardado');
    } catch {
      setProblema('No se pudo guardar. Intenta otra vez.');
    } finally {
      setGuardando(false);
    }
  }

  async function quitarGasto(g: Gasto) {
    if (quitando) return;
    if (!window.confirm(`¿Quitar el gasto de ${dinero(g.total)}${g.proveedor ? ` de ${g.proveedor}` : ''}? También se saca del inventario.`)) return;
    setQuitando(g.id);
    try {
      await borrarCompra(a, g.id);
      setGastosHoy((l) => l.filter((x) => x.id !== g.id));
    } catch {
      setProblema('No se pudo quitar el gasto. Intenta otra vez.');
    } finally {
      setQuitando(null);
    }
  }

  const gastadoHoy = gastosHoy.length > 0 ? gastosHoy.reduce((s, g) => s + g.total, 0) : null;

  function otraFoto() {
    setPaso('listo');
    setFoto(null);
    setVista(null);
    setTotal(null);
    setProveedor('');
    setItems([]);
    setCategoria('insumos');
    setCuenta('efectivo');
    setProblema(null);
  }

  const sumaRenglones = items.reduce((s, it) => s + it.total, 0);

  return (
    <main className="pantalla foto">
      <Encabezado titulo="Foto al ticket" onRegresar={regresar} />
      <input ref={entrada} type="file" accept="image/*" capture="environment" hidden onChange={alElegir} />

      {paso === 'listo' && (
        <button type="button" className="zona-foto" onClick={() => entrada.current?.click()}>
          <span className="circulo-camara">
            <Icono nombre="camara" tam={56} />
          </span>
          <span className="zona-foto-titulo">Tomar foto</span>
          <span className="zona-foto-sub">Pon el ticket sobre la mesa y toca el botón</span>
        </button>
      )}



      {paso === 'leyendo' && (
        <div className="zona-leyendo">
          {vista && <img src={vista} alt="Foto del ticket" className="miniatura" />}
          <div className="girando" aria-hidden="true" />
          <div className="zona-foto-titulo">Leyendo el ticket…</div>
        </div>
      )}

      {paso === 'confirmar' && (
        <div className="confirmar">
          <div className="confirmar-pregunta">{problema ?? '¿Está bien lo que leí?'}</div>
          <div className="ficha">
            <label className="ficha-fila">
              <span className="ficha-etiqueta">Proveedor</span>
              <input className="ficha-input" value={proveedor} onChange={(e) => setProveedor(e.target.value)} placeholder="¿A quién le pagaste?" />
            </label>
            <label className="ficha-fila">
              <span className="ficha-etiqueta">Fecha</span>
              <span className="ficha-fecha">
                <span>{fechaBonita(fecha)}</span>
                <input type="date" className="ficha-fecha-input" value={fecha} max={fechaISO(new Date())} onChange={(e) => e.target.value && setFecha(e.target.value)} aria-label="Cambiar fecha" />
              </span>
            </label>
            <div className="ficha-fila">
              <span className="ficha-etiqueta">Total</span>
              <button type="button" className="ficha-total" onClick={() => setTeclado(true)}>
                {total ? dinero(total) : 'Escribir'}
                <Icono nombre="lapiz" />
              </button>
            </div>
          </div>

          <div className="campo">
            <span className="campo-etiqueta">¿Qué pagaste?</span>
            <div className="categorias" role="radiogroup" aria-label="Tipo de gasto">
              {CATEGORIAS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={categoria === c} className={categoria === c ? 'categoria elegida' : 'categoria'} onClick={() => setCategoria(c)}>
                  {NOMBRE_CATEGORIA[c]}
                </button>
              ))}
            </div>
          </div>

          <div className="campo">
            <span className="campo-etiqueta">¿Con qué pagaste?</span>
            <div className="segmentos" role="radiogroup" aria-label="Con qué pagaste">
              <button type="button" role="radio" aria-checked={cuenta === 'efectivo'} className={cuenta === 'efectivo' ? 'segmento elegido' : 'segmento'} onClick={() => setCuenta('efectivo')}>
                <Icono nombre="billete" /> Efectivo
              </button>
              <button type="button" role="radio" aria-checked={cuenta === 'banco'} className={cuenta === 'banco' ? 'segmento elegido' : 'segmento'} onClick={() => setCuenta('banco')}>
                <Icono nombre="banco" /> Banco o tarjeta
              </button>
            </div>
          </div>

          {categoria === 'insumos' && (
            <div className="campo">
              <span className="campo-etiqueta">¿Qué compraste? (entra a tu inventario)</span>
              {items.length > 0 && (
                <div className="renglones">
                  {items.map((it, i) => (
                    <button key={i} type="button" className="renglon" onClick={() => setEditando(i)}>
                      <span className="renglon-nombre">{it.nombre}</span>
                      <span className="renglon-cantidad">
                        {it.cantidad} {it.unidad}
                      </span>
                      <span className="renglon-total">{it.total > 0 ? dinero(it.total) : '—'}</span>
                    </button>
                  ))}
                </div>
              )}
              {items.length > 0 && total && Math.abs(sumaRenglones - total) > 0.5 && sumaRenglones > 0 && (
                <p className="nota">Los renglones suman {dinero(sumaRenglones)}; el total del ticket se reparte entre ellos.</p>
              )}
              <button type="button" className="btn btn-claro" onClick={() => setEditando('nuevo')}>
                <Icono nombre="mas" />
                Agregar lo que compraste
              </button>
              {items.length === 0 && <p className="nota">Si no agregas nada, esta compra cuenta directo como costo.</p>}
            </div>
          )}

          {vista && <img src={vista} alt="Foto del ticket" className="miniatura-confirmar" />}
          <button type="button" className="btn btn-verde btn-alto" onClick={guardar} disabled={!total || guardando}>
            <Icono nombre="palomita" />
            {guardando ? 'Guardando…' : 'Sí, guardar'}
          </button>
          <button type="button" className="btn btn-claro" onClick={otraFoto}>
            No, tomar otra foto
          </button>
        </div>
      )}

      {paso === 'guardado' && (
        <div className="guardado">
          <span className="circulo-ok">
            <Icono nombre="palomita" tam={56} />
          </span>
          <div className="zona-foto-titulo">Gasto guardado</div>
          <button type="button" className="btn btn-acento btn-ancho" onClick={otraFoto}>
            Otra foto
          </button>
          <button type="button" className="btn btn-claro btn-ancho" onClick={regresar}>
            Ir al inicio
          </button>
        </div>
      )}

      {(paso === 'listo' || paso === 'guardado') && gastosHoy.length > 0 && (
        <section className="tarjeta lista-hoy" aria-label="Gastos que registraste hoy">
          <div className="tarjeta-pasos-arriba">
            <h2 className="tarjeta-pasos-titulo">Hoy registraste</h2>
            <span className="detalle-gris">{dinero(gastadoHoy ?? 0)}</span>
          </div>
          {gastosHoy.map((g) => (
            <div key={g.id} className="mov">
              <div className="mov-info">
                <span className="mov-titulo">{dinero(g.total)}</span>
                <span className="mov-detalle">
                  {g.proveedor || 'Sin nombre'} · {NOMBRE_CATEGORIA[g.categoria]}
                </span>
              </div>
              <button type="button" className="btn-quitar" onClick={() => quitarGasto(g)} disabled={quitando !== null}>
                {quitando === g.id ? 'Quitando…' : 'Quitar'}
              </button>
            </div>
          ))}
        </section>
      )}

      {teclado && (
        <TecladoNumerico
          titulo="Total del ticket"
          valorInicial={total}
          onCancelar={() => setTeclado(false)}
          onListo={(n) => {
            setTotal(n);
            setProblema(null);
            setTeclado(false);
          }}
        />
      )}

      {editando !== null && (
        <EditorRenglon
          inicial={editando === 'nuevo' ? null : items[editando]}
          insumos={insumos}
          onCancelar={() => setEditando(null)}
          onBorrar={editando === 'nuevo' ? undefined : () => (setItems(items.filter((_, i) => i !== editando)), setEditando(null))}
          onGuardar={(r) => {
            setItems(editando === 'nuevo' ? [...items, r] : items.map((x, i) => (i === editando ? r : x)));
            setEditando(null);
          }}
        />
      )}
    </main>
  );
}
