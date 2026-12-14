'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { accionGuardarOP } from '../acciones';
import type { DatosNuevaOP } from '../datos';
import { calcularAviso, claveLista, errorDeCupo, errorDePrecio, IVA_PUBLICIDAD, MODULOS_POR_PAGINA, TOPE_DESCUENTO, type AvisoCalculado, type ProductoAviso } from '@/lib/publicidad/precios';
import { formatoDocumento } from '@/lib/contactos/documento';
import { nombreIva } from '@/lib/contactos/etiquetas';

type Edicion = DatosNuevaOP['ediciones'][number];
type Medida = DatosNuevaOP['medidas'][number];
type Condicion = 'CONTADO' | 'CUOTAS' | 'CONTRAPUBLICACION' | 'SIN_CARGO';

/** Un aviso ya agregado a la OP. */
type Linea = { producto: ProductoAviso; edicionId: number | null; medidaId: number; periodo: string | null; lado: 'PAR' | 'IMPAR' | null; cantidad: number; paginasInsert: number | null; precioFinal: number | null; descuento: number; calc: AvisoCalculado; lista: string };

const PRODUCTOS: { valor: ProductoAviso; nombre: string }[] = [
  { valor: 'EL_CONSTRUCTOR', nombre: 'El Constructor' },
  { valor: 'AREA_URBANA', nombre: 'Área Urbana' },
  { valor: 'ONLINE', nombre: 'Online' },
];
const TIPOS = [
  { valor: 'COMUN', nombre: 'Común' },
  { valor: 'DESTACADO', nombre: 'Destacado' },
  { valor: 'AGRUPADOS', nombre: 'Agrupados' },
  { valor: 'INFORMES', nombre: 'Informes' },
];
const FRECUENCIAS = ['Mensual', 'Semanal', 'Por envío', 'Diaria'];
const CONDICIONES: { valor: Condicion; nombre: string }[] = [
  { valor: 'CONTADO', nombre: 'Contado' },
  { valor: 'CUOTAS', nombre: 'Cuotas' },
  { valor: 'CONTRAPUBLICACION', nombre: 'Contrapublicación' },
  { valor: 'SIN_CARGO', nombre: 'Sin cargo' },
];

const pesos = (n: number | null) => (n == null ? 'A consultar' : `$ ${Math.round(n).toLocaleString('es-AR')}`);
const fecha = (iso: string) => iso.split('-').reverse().join('/');
const corta = (iso: string) => fecha(iso).slice(0, 5);
const mesSiguiente = (hoy: string) => {
  const [a, m] = hoy.split('-').map(Number);
  return new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 7);
};
const nombreMes = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function FormularioOP({ datos, hoy, sinTope, clienteInicial }: { datos: DatosNuevaOP; hoy: string; sinTope: boolean; clienteInicial: number | null }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const inicial = datos.clientes.find((c) => c.id === clienteInicial) ?? null;

  // Cliente y condiciones
  const [clienteId, setClienteId] = useState<number | null>(inicial?.id ?? null);
  const [busqueda, setBusqueda] = useState(inicial?.razonSocial ?? '');
  const [productorId, setProductorId] = useState<number | null>(inicial?.productorId && datos.productores.some((p) => p.id === inicial.productorId) ? inicial.productorId : null);
  const [condicion, setCondicion] = useState<Condicion>('CONTADO');
  const [cuotas, setCuotas] = useState(3);
  const [conAgencia, setConAgencia] = useState(false);
  const [agenciaId, setAgenciaId] = useState<number | null>(null);
  const [observaciones, setObservaciones] = useState('');

  // Armado de un aviso
  const [producto, setProducto] = useState<ProductoAviso>('EL_CONSTRUCTOR');
  const [edicionIds, setEdicionIds] = useState<number[]>([]);
  const [medidaId, setMedidaId] = useState<number | null>(null);
  const [lado, setLado] = useState<'PAR' | 'IMPAR'>('PAR');
  const [cantidad, setCantidad] = useState(1);
  const [paginasInsert, setPaginasInsert] = useState(4);
  const [periodo, setPeriodo] = useState(mesSiguiente(hoy));
  const [descuento, setDescuento] = useState('0');
  const [precioFinal, setPrecioFinal] = useState('');

  const [lineas, setLineas] = useState<Linea[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cliente = datos.clientes.find((c) => c.id === clienteId) ?? null;
  const productor = datos.productores.find((p) => p.id === productorId) ?? null;
  const sinCargo = condicion === 'SIN_CARGO';
  const ediciones = datos.ediciones.filter((e) => e.producto === producto);
  const edicionesMarcadas = edicionIds.map((id) => datos.ediciones.find((e) => e.id === id)!).filter(Boolean);
  const medida = datos.medidas.find((m) => m.id === medidaId) ?? null;
  const feriados = useMemo(() => new Set(datos.feriados), [datos.feriados]);
  const feriado = (d: string) => (feriados.has(d) ? ' (feriado)' : '');

  const coincidencias = useMemo(() => {
    const q = busqueda.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (!q || cliente?.razonSocial === busqueda) return [];
    const digitos = q.replace(/\D/g, '');
    return datos.clientes
      .filter((c) => c.razonSocial.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q) || (digitos.length >= 5 && (c.documento ?? '').includes(digitos)))
      .slice(0, 8);
  }, [busqueda, cliente, datos.clientes]);

  /** Lista de precios para un aviso: según producto y, en El Constructor, si la edición es especial. */
  const listaPara = (ed: Edicion | null) => datos.listas[claveLista(producto, ed?.tipo)];

  function calcular(ed: Edicion | null): { calc: AvisoCalculado; lista: string } | null {
    if (!medida) return null;
    const l = listaPara(ed);
    const precio = l?.precios[medida.id];
    if (!l || !precio) return null;
    const pf = precioFinal.trim() === '' ? null : Number(precioFinal);
    return { calc: calcularAviso({ ...medida, producto }, precio, { lado, cantidad, paginasInsert, descuento: Number(descuento) || 0, precioFinal: pf }), lista: l.nombre };
  }

  /** Destacado vendido en una edición (ya guardado o en esta OP). */
  const vendido = (edicionId: number, mId: number) =>
    datos.destacados.find((d) => d.edicionId === edicionId && d.medidaId === mId)?.quien ?? (lineas.some((l) => l.edicionId === edicionId && l.medidaId === mId) ? 'esta OP' : null);

  const cupo = (m: Medida, per: string, cant: number) =>
    errorDeCupo(m, per, cant, [
      ...datos.online,
      ...lineas.filter((l) => l.producto === 'ONLINE').map((l) => {
        const lm = datos.medidas.find((x) => x.id === l.medidaId)!;
        return { grupoCupo: lm.grupoCupo ?? '', fijo: lm.fijo, rotativo: lm.rotativo, periodo: l.periodo!, cantidad: l.cantidad, quien: 'esta OP' };
      }),
    ]);

  const paginasEnOP = (edicionId: number) => lineas.filter((l) => l.edicionId === edicionId).reduce((s, l) => s + l.calc.paginas, 0);

  // Vista previa del aviso que se está armando
  const destinos: (Edicion | null)[] = producto === 'ONLINE' ? [null] : edicionesMarcadas;
  const previa = medida ? destinos.map((ed) => ({ ed, r: calcular(ed) })) : [];
  const problema = (() => {
    if (!medida) return null;
    if (producto !== 'ONLINE' && !edicionesMarcadas.length) return 'Marcá al menos una edición.';
    for (const { ed, r } of previa) {
      if (!r) return `${medida.nombre} no está en la lista ${listaPara(ed)?.nombre ?? ''} vigente.`;
      const e = errorDePrecio(r.calc, { sinTope, sinCargo });
      if (e) return e;
      if (medida.unico && ed) {
        const v = vendido(ed.id, medida.id);
        if (v) return `${medida.nombre} ya está vendido en la edición del ${fecha(ed.fecha)} (${v}).`;
      }
    }
    if (producto === 'ONLINE') return cupo(medida, periodo, Math.max(1, cantidad));
    return null;
  })();
  const advertencias = previa.flatMap(({ ed, r }) => {
    if (!ed || !r) return [];
    const out: string[] = [];
    const total = ed.paginasVendidas + paginasEnOP(ed.id) + r.calc.paginas;
    if (total > ed.paginasConPublicidad) out.push(`Con este aviso la edición del ${fecha(ed.fecha)} pasa de ${ed.paginasConPublicidad} páginas con publicidad.`);
    if (ed.cierre < hoy) out.push(`La edición del ${fecha(ed.fecha)} ya cerró (${fecha(ed.cierre)}).`);
    return out;
  });

  function agregar() {
    if (!medida || problema) return;
    const nuevas: Linea[] = previa.map(({ ed, r }) => ({
      producto, edicionId: ed?.id ?? null, medidaId: medida.id, periodo: producto === 'ONLINE' ? periodo : null, lado: r!.calc.lado, cantidad: r!.calc.cantidad,
      paginasInsert: r!.calc.paginasInsert, precioFinal: precioFinal.trim() === '' ? null : Number(precioFinal), descuento: Number(descuento) || 0, calc: r!.calc, lista: r!.lista,
    }));
    setLineas([...lineas, ...nuevas]);
    setMedidaId(null);
    setPrecioFinal('');
    setDescuento('0');
    setCantidad(1);
  }

  const neto = sinCargo ? 0 : lineas.reduce((s, l) => s + l.calc.precio, 0);
  const valorLista = lineas.reduce((s, l) => s + (l.calc.lista ?? l.calc.precio), 0);
  const fechasContra = [...new Set(lineas.filter((l) => l.edicionId).map((l) => fecha(datos.ediciones.find((e) => e.id === l.edicionId)!.fecha)))];
  const facturacion =
    condicion === 'CONTADO' ? 'Una factura, un vencimiento.'
      : condicion === 'CUOTAS' ? `Una factura con ${cuotas} vencimientos.`
        : condicion === 'CONTRAPUBLICACION' ? `Vence el día que sale el aviso${fechasContra.length ? `: ${fechasContra.join(', ')}` : ''}.`
          : 'No se factura. Cuenta para la ocupación de la edición.';
  const comision = sinCargo ? 'No genera comisión.' : productor ? (productor.generaComision ? `${productor.nombre}: ${productor.porcentaje} % sobre lo cobrado en el mes.` : `${productor.nombre}: no genera comisión.`) : '';

  function guardar() {
    setError(null);
    iniciar(async () => {
      const r = await accionGuardarOP({
        clienteId, productorId, condicion, cuotas: condicion === 'CUOTAS' ? cuotas : 1, agenciaId: conAgencia ? agenciaId : null, observaciones,
        avisos: lineas.map((l) => ({ producto: l.producto, edicionId: l.edicionId, medidaId: l.medidaId, periodo: l.periodo, lado: l.lado, cantidad: l.cantidad, paginasInsert: l.paginasInsert, descuento: l.descuento, precioFinal: l.precioFinal })),
      });
      if (!r.ok) return setError(r.error);
      const q = new URLSearchParams({ nueva: '1', ...(r.advertencias.length ? { aviso: r.advertencias.join(' ') } : {}) });
      router.push(`/publicidad/op/${r.numero}?${q}`);
    });
  }

  const puedeGuardar = !!cliente && !!cliente.documento && !!productor && lineas.length > 0 && (!conAgencia || !!agenciaId) && !enviando;

  return (
    <div className="op">
      <div className="fila" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
        <h1>Nueva orden de publicidad</h1>
        <span className="fila"><span className="pill acento">N.º {datos.numero} (se confirma al guardar) · {fecha(hoy)}</span><Link href="/publicidad/ordenes" className="chico">Ver órdenes</Link></span>
      </div>
      <p className="muted chico" style={{ marginBottom: 16 }}>Elegí el cliente, sumá los avisos y guardá. El precio sale de la lista vigente; el sistema controla el tope de descuento, los destacados ya vendidos y el cupo de los banners.</p>

      <div className="op-columnas">
        <div>
          <section className="panel">
            <h2 className="paso"><i>1</i> Cliente y condiciones</h2>
            <div className="campos" style={{ marginTop: 12 }}>
              <div className="campo ancho buscador">
                <label htmlFor="op-cliente">Cliente</label>
                <input id="op-cliente" type="search" value={busqueda} placeholder="Escribí la razón social o el CUIT" autoComplete="off"
                  onChange={(e) => { setBusqueda(e.target.value); setClienteId(null); }} aria-describedby="op-cliente-ayuda" />
                {coincidencias.length > 0 && (
                  <ul className="sugerencias" role="listbox" aria-label="Clientes">
                    {coincidencias.map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => { setClienteId(c.id); setBusqueda(c.razonSocial); if (c.productorId && datos.productores.some((p) => p.id === c.productorId)) setProductorId(c.productorId); }}>
                          <b>{c.razonSocial}</b> <span className="muted chico">{c.documento ? formatoDocumento('CUIT', c.documento) : 'sin CUIT'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <span id="op-cliente-ayuda" className="chico muted">
                  Solo aparecen los contactos activos marcados como Publicidad. ¿No está? <Link href="/contactos/nuevo" target="_blank">Cargalo en Contactos</Link> y recargá esta página.
                </span>
              </div>
              <label className="campo">Productor
                <select value={productorId ?? ''} onChange={(e) => setProductorId(Number(e.target.value) || null)}>
                  <option value="">Elegí</option>
                  {datos.productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </label>
              <label className="campo">Condición de pago
                <select value={condicion} onChange={(e) => setCondicion(e.target.value as Condicion)}>
                  {CONDICIONES.map((c) => <option key={c.valor} value={c.valor}>{c.nombre}</option>)}
                </select>
              </label>
              {condicion === 'CUOTAS' && (
                <label className="campo">Vencimientos
                  <select value={cuotas} onChange={(e) => setCuotas(Number(e.target.value))}><option value={2}>2</option><option value={3}>3</option></select>
                </label>
              )}
            </div>
            <div className="fila" style={{ marginTop: 12 }}>
              <label className="fila chico" style={{ gap: 6 }}><input type="checkbox" checked={conAgencia} onChange={(e) => setConAgencia(e.target.checked)} /> Facturar a una agencia (SI-AGE)</label>
              {conAgencia && (
                <select value={agenciaId ?? ''} onChange={(e) => setAgenciaId(Number(e.target.value) || null)} style={{ width: 'auto' }} aria-label="Agencia">
                  <option value="">Elegí la agencia</option>
                  {datos.agencias.map((a) => <option key={a.id} value={a.id}>{a.razonSocial}</option>)}
                </select>
              )}
            </div>
            {cliente && (
              <p className="chico muted" style={{ marginTop: 10 }}>
                {cliente.documento ? `CUIT ${formatoDocumento('CUIT', cliente.documento)}` : <span className="pill mal">sin CUIT: completalo en Contactos</span>} · {nombreIva(cliente.condicionIva) || 'IVA sin cargar'} · {[cliente.localidad, cliente.provincia].filter(Boolean).join(', ') || 'sin localidad'} · factura a {cliente.emailFactura || cliente.email || 'sin mail'}
              </p>
            )}
          </section>

          <section className="panel">
            <h2 className="paso"><i>2</i> Agregar un aviso</h2>
            <div className="pestanas" role="group" aria-label="Producto" style={{ marginTop: 12 }}>
              {PRODUCTOS.map((p) => (
                <button key={p.valor} type="button" aria-pressed={producto === p.valor} onClick={() => { setProducto(p.valor); setEdicionIds([]); setMedidaId(null); }}>{p.nombre}</button>
              ))}
            </div>

            {producto !== 'ONLINE' ? (
              <>
                <p className="chico muted">Ediciones: marcá una o varias. El aviso se carga en cada una.</p>
                <div className="ediciones">
                  {ediciones.map((e) => {
                    const pct = Math.round(((e.paginasVendidas + paginasEnOP(e.id)) / e.paginasConPublicidad) * 100);
                    return (
                      <label key={e.id} className="edicion">
                        <input type="checkbox" checked={edicionIds.includes(e.id)} onChange={(x) => setEdicionIds(x.target.checked ? [...edicionIds, e.id] : edicionIds.filter((i) => i !== e.id))} />
                        <span>
                          <b>{fecha(e.fecha)}</b>{e.fechaAConfirmar && ' (a confirmar)'} · {e.nombre}{e.numero ? ` · n.º ${e.numero}` : ''}
                          <br />
                          <span className="chico muted">
                            {e.tipo === 'ESPECIAL' ? 'Lista Especiales' : e.tipo === 'QUINCENAL' ? 'Lista Quincenal' : 'Lista Área Urbana'} · cierre {fecha(e.cierre)}{feriado(e.cierre)}
                            {e.cierre < hoy && <b style={{ color: 'var(--bad)' }}> · cerrada</b>}
                            {e.armadoDesde && ` · armado ${corta(e.armadoDesde)}${e.armadoHasta && e.armadoHasta !== e.armadoDesde ? `–${corta(e.armadoHasta)}` : ''}`}
                            {feriado(e.fecha) && ` · sale${feriado(e.fecha)}`} · ocupación {pct} %
                          </span>
                        </span>
                      </label>
                    );
                  })}
                  {ediciones.length === 0 && <p className="muted chico">No hay ediciones cargadas. Agregalas en <Link href="/publicidad/ediciones">Ediciones</Link>.</p>}
                </div>
              </>
            ) : (
              <label className="campo" style={{ maxWidth: 220 }}>Mes de inicio<input type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} /></label>
            )}

            {(producto === 'ONLINE' || edicionIds.length > 0) && (
              <Medidas
                medidas={datos.medidas.filter((m) => m.producto === producto)}
                producto={producto}
                lista={listaPara(edicionesMarcadas[0] ?? null)}
                elegida={medidaId}
                elegir={(id) => { setMedidaId(id); setPrecioFinal(''); setDescuento('0'); setCantidad(1); }}
                ocupado={(m) => (m.unico ? edicionesMarcadas.map((e) => { const v = vendido(e.id, m.id); return v ? `Vendido · ${v}${edicionesMarcadas.length > 1 ? ` (${corta(e.fecha)})` : ''}` : null; }).find(Boolean) ?? null : producto === 'ONLINE' && m.grupoCupo && cupo(m, periodo, 1) ? `Sin lugar en ${nombreMes(periodo)}` : null)}
              />
            )}

            {medida && previa[0]?.r && (
              <div className="panel detalle-aviso">
                <h3>{medida.nombre}</h3>
                <p className="chico muted">{medida.descripcion ?? medida.frecuencia} · lista {previa[0].r.lista}</p>
                <div className="campos" style={{ marginTop: 10 }}>
                  {previa[0].r.calc.lado && (
                    <label className="campo">Página<select value={lado} onChange={(e) => setLado(e.target.value as 'PAR' | 'IMPAR')}><option value="PAR">Par</option><option value="IMPAR">Impar</option></select></label>
                  )}
                  {(medida.porModulo || producto === 'ONLINE') && (
                    <label className="campo">{producto === 'ONLINE' ? `Cantidad (${medida.unidad})` : 'Módulos'}<input type="number" min={1} max={producto === 'ONLINE' ? 52 : 32} value={cantidad} onChange={(e) => setCantidad(Math.max(1, Number(e.target.value) || 1))} /></label>
                  )}
                  {medida.insert && (
                    <label className="campo">Páginas del insert<input type="number" min={4} step={2} value={paginasInsert} onChange={(e) => setPaginasInsert(Number(e.target.value) || 4)} /></label>
                  )}
                  <label className="campo">Precio de lista<input type="text" value={pesos(previa[0].r.calc.lista)} disabled /></label>
                  <label className="campo">Descuento %<input type="number" min={0} max={100} step={0.5} value={previa[0].r.calc.lista == null ? 0 : precioFinal ? previa[0].r.calc.descuento : descuento} disabled={previa[0].r.calc.lista == null || sinCargo} onChange={(e) => { setDescuento(e.target.value); setPrecioFinal(''); }} /></label>
                  <label className="campo">Precio final{previa.length > 1 ? ' por edición' : ''}<input type="number" min={0} step={1000} value={precioFinal || String(previa[0].r.calc.precio)} disabled={sinCargo} onChange={(e) => setPrecioFinal(e.target.value)} /></label>
                </div>
                {previa.length > 1 && previa.every((p) => p.r) && (
                  <p className="chico" style={{ marginTop: 8 }}><b>{previa.length} ediciones: {previa.map((p) => pesos(p.r!.calc.precio)).join(' + ')} = {pesos(previa.reduce((s, p) => s + p.r!.calc.precio, 0))}</b>{new Set(previa.map((p) => p.r!.lista)).size > 1 && ' (las especiales usan otra lista)'}</p>
                )}
                <p className="chico muted" style={{ marginTop: 8 }}>
                  {sinCargo ? 'OP sin cargo: no se factura.' : `Tope de descuento: ${sinTope ? 'sin tope (Gerencia)' : `${TOPE_DESCUENTO} % sobre la lista vigente`}. Escribí el porcentaje o el precio final; el otro se calcula solo.`}
                </p>
                {problema && <p className="aviso error" role="alert" style={{ marginTop: 8 }}>{problema}</p>}
                {!problema && advertencias.map((a) => <p key={a} className="aviso alerta" style={{ marginTop: 8 }}>{a}</p>)}
                <button type="button" className="boton primario" style={{ marginTop: 12 }} disabled={!!problema} onClick={agregar}>
                  {previa.length > 1 ? `Agregar a las ${previa.length} ediciones` : 'Agregar aviso a la OP'}
                </button>
              </div>
            )}
          </section>

          <section className="panel">
            <h2 className="paso"><i>3</i> Avisos de esta OP</h2>
            {lineas.length === 0 ? <p className="muted chico" style={{ marginTop: 8 }}>Todavía no hay avisos.</p> : (
              <div className="tabla" style={{ marginTop: 12 }}>
                <table>
                  <thead><tr><th>Edición / período</th><th>Medida</th><th>Pág.</th><th>Lista</th><th className="n">Precio lista</th><th className="n">Desc.</th><th className="n">Importe</th><th></th></tr></thead>
                  <tbody>
                    {lineas.map((l, i) => {
                      const m = datos.medidas.find((x) => x.id === l.medidaId)!;
                      const ed = datos.ediciones.find((e) => e.id === l.edicionId);
                      return (
                        <tr key={i}>
                          <td className="chico">{ed ? `${fecha(ed.fecha)} · ${ed.nombre}` : `desde ${nombreMes(l.periodo!)}`}</td>
                          <td>{m.nombre}{m.porModulo ? ` · ${l.cantidad} mód.` : ''}{l.producto === 'ONLINE' ? ` · ${l.cantidad} ${m.unidad}` : ''}{l.paginasInsert ? ` · ${l.paginasInsert} págs.` : ''}</td>
                          <td>{l.lado === 'IMPAR' ? 'Impar' : l.lado === 'PAR' ? 'Par' : '—'}</td>
                          <td className="chico">{l.lista}</td>
                          <td className="n">{pesos(l.calc.lista)}</td>
                          <td className="n">{l.calc.lista == null ? '—' : `${l.calc.descuento} %`}</td>
                          <td className="n">{sinCargo ? <span className="pill">Sin cargo</span> : pesos(l.calc.precio)}</td>
                          <td><button type="button" className="boton chico" onClick={() => setLineas(lineas.filter((_, j) => j !== i))} aria-label={`Quitar ${m.nombre}`}>Quitar</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <label className="campo" style={{ marginTop: 12 }}>Observaciones<textarea rows={2} maxLength={1000} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></label>
          </section>
        </div>

        <aside className="op-lateral">
          <section className="panel">
            <h2>Resumen</h2>
            <dl className="kv">
              <dt>Avisos</dt><dd>{lineas.length}</dd>
              <dt>Valor de lista</dt><dd>{pesos(valorLista)}</dd>
              <dt>Bonificado</dt><dd>{pesos(valorLista - neto)}</dd>
              <dt>Subtotal</dt><dd>{pesos(neto)}</dd>
              <dt>IVA {String(IVA_PUBLICIDAD).replace('.', ',')} %</dt><dd>{pesos(neto * IVA_PUBLICIDAD / 100)}</dd>
            </dl>
            <p className="total"><span>Total con IVA</span><b>{pesos(neto * (1 + IVA_PUBLICIDAD / 100))}</b></p>
            <p className="chico" style={{ marginTop: 10 }}><b>Facturación.</b> {facturacion}{conAgencia && agenciaId ? ` Se factura a ${datos.agencias.find((a) => a.id === agenciaId)?.razonSocial}.` : ''}</p>
            {comision && <p className="chico" style={{ marginTop: 6 }}><b>Comisión.</b> {comision}{conAgencia && !sinCargo ? ' La agencia lleva 15 %.' : ''}</p>}
            {error && <p className="aviso error" role="alert" style={{ marginTop: 10 }}>{error}</p>}
            {!cliente && <p className="chico muted" style={{ marginTop: 10 }}>Falta elegir el cliente.</p>}
            {cliente && !productor && <p className="chico muted" style={{ marginTop: 10 }}>Falta elegir el productor.</p>}
            <button type="button" className="boton primario ancho" style={{ marginTop: 12 }} disabled={!puedeGuardar} onClick={guardar}>{enviando ? 'Guardando…' : 'Guardar OP'}</button>
          </section>
          {producto !== 'ONLINE' && edicionesMarcadas.map((e) => {
            const vendidas = e.paginasVendidas;
            const enEsta = paginasEnOP(e.id);
            const pct = ((vendidas + enEsta) / e.paginasConPublicidad) * 100;
            return (
              <section className="panel" key={e.id}>
                <h2>Ocupación</h2>
                <p className="chico muted">{fecha(e.fecha)} · {e.nombre}</p>
                <p style={{ marginTop: 6 }}><b>{Math.round(pct)} %</b> <span className="chico muted">{((vendidas + enEsta)).toLocaleString('es-AR', { maximumFractionDigits: 2 })} de {e.paginasConPublicidad} págs.</span></p>
                <div className="barra-ocupacion" role="img" aria-label={`Ocupación ${Math.round(pct)} %`}>
                  <i style={{ width: `${Math.min(100, (vendidas / e.paginasConPublicidad) * 100)}%` }} className={pct > 100 ? 'pasada' : ''} />
                  <i className="esta" style={{ width: `${Math.max(0, Math.min(100 - (vendidas / e.paginasConPublicidad) * 100, (enEsta / e.paginasConPublicidad) * 100))}%` }} />
                </div>
                <p className="chico muted" style={{ marginTop: 6 }}>
                  {e.producto === 'EL_CONSTRUCTOR' ? `${e.modulosVendidos} módulos vendidos · 1 página = ${MODULOS_POR_PAGINA} módulos` : 'Área Urbana se mide en fracciones de página.'} · <Link href={`/publicidad/edicion?ed=${e.id}`}>Ver planilla</Link>
                </p>
              </section>
            );
          })}
        </aside>
      </div>
    </div>
  );
}

function Medidas({ medidas, producto, lista, elegida, elegir, ocupado }: { medidas: Medida[]; producto: ProductoAviso; lista: DatosNuevaOP['listas'][string] | undefined; elegida: number | null; elegir: (id: number) => void; ocupado: (m: Medida) => string | null }) {
  if (!lista) return <p className="aviso error">No hay lista de precios vigente para este producto.</p>;
  const grupos = producto === 'ONLINE'
    ? FRECUENCIAS.map((f) => ({ titulo: f, ms: medidas.filter((m) => m.frecuencia === f) }))
    : TIPOS.map((t) => ({ titulo: t.nombre, ms: medidas.filter((m) => m.tipoAviso === t.valor) }));
  return (
    <>
      <p className="chico" style={{ margin: '12px 0 4px' }}><span className="pill acento">Lista {lista.nombre} · vigente desde {fecha(lista.desde)}</span></p>
      {grupos.map(({ titulo, ms }) => {
        const conPrecio = ms.filter((m) => lista.precios[m.id]);
        if (!conPrecio.length) return null;
        return (
          <div key={titulo}>
            <p className="grupo">{titulo}</p>
            <div className="medidas">
              {conPrecio.map((m) => {
                const p = lista.precios[m.id];
                const o = ocupado(m);
                return (
                  <button key={m.id} type="button" className="medida" aria-pressed={elegida === m.id} disabled={!!o} onClick={() => elegir(m.id)}>
                    <b>{m.nombre}</b>
                    <span className="chico muted">{m.descripcion ?? m.frecuencia}{producto === 'EL_CONSTRUCTOR' && m.modulos && !m.porModulo ? ` · ${m.modulos} mód.` : ''}</span>
                    <span className="chico precio">
                      {o ?? (p.precio == null ? 'A consultar' : p.precioImpar != null ? `Par ${pesos(p.precio)} · Impar ${pesos(p.precioImpar)}` : `${pesos(p.precio)}${m.porModulo ? ' por módulo' : m.unidad ? ` por ${m.unidad.replace(/s$/, '').replace(/e$/, '')}` : ''}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}
