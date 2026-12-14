import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { planillaEdicion } from '@/lib/publicidad/ordenes';
import { cierreDe } from '@/lib/publicidad/ediciones';
import { hoyArgentina } from '@/lib/suscripciones/estado';
import { CONDICION, fecha, nombreAviso, numero, pesos, PRODUCTO, TIPO_AVISO } from '../formato';
import { BotonCopiar } from './BotonCopiar';

type Resumen = Record<string, { avisos: number; paginas: number; importe: number }>;

export default async function PlanillaEdicion({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'edicion' });
  const q = await searchParams;
  const ediciones = await db.edicion.findMany({ orderBy: { fecha: 'asc' }, select: { id: true, producto: true, nombre: true, fecha: true } });
  const hoy = hoyArgentina();
  const porDefecto = ediciones.find((e) => e.fecha.toISOString().slice(0, 10) >= hoy) ?? ediciones[ediciones.length - 1];
  const id = Number(q.ed) || porDefecto?.id;
  const p = id ? await planillaEdicion(id) : null;

  const sumar = (r: Resumen, k: string, a: { paginas: unknown; precio: unknown }) => {
    r[k] ??= { avisos: 0, paginas: 0, importe: 0 };
    r[k].avisos++;
    r[k].paginas += Number(a.paginas);
    r[k].importe += Number(a.precio);
  };
  const porProductor: Resumen = {};
  const porTipo: Resumen = {};
  let paginas = 0, modulos = 0, importe = 0, sinCargo = 0;
  for (const a of p?.avisos ?? []) {
    sumar(porProductor, a.orden.productor.nombre, a);
    sumar(porTipo, TIPO_AVISO[a.medida.tipoAviso], a);
    paginas += Number(a.paginas);
    modulos += a.modulos;
    importe += Number(a.precio);
    if (a.orden.condicion === 'SIN_CARGO') sinCargo++;
  }
  const ed = p?.edicion;
  const ec = ed?.producto === 'EL_CONSTRUCTOR';
  const pct = ed ? (paginas / ed.paginasConPublicidad) * 100 : 0;
  const tsv = p ? [
    ['OP', 'Cliente', 'Factura a', 'Medida', 'Tipo', 'Pág.', ec ? 'Módulos' : 'Páginas', 'Productor', 'Condición', 'Lista', 'Desc. %', 'Importe'].join('\t'),
    ...p.avisos.map((a) => [a.orden.numero, a.orden.cliente.razonSocial, a.orden.agencia?.razonSocial ?? '', nombreAviso(a), TIPO_AVISO[a.medida.tipoAviso], a.lado === 'IMPAR' ? 'Impar' : a.lado === 'PAR' ? 'Par' : '', ec ? a.modulos : Number(a.paginas), a.orden.productor.nombre, CONDICION[a.orden.condicion], a.version.lista.nombre, Number(a.descuento), Number(a.precio)].join('\t')),
  ].join('\n') : '';

  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <div className="fila" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <h1>Planilla de edición</h1>
          <Link href="/publicidad/ediciones" className="boton">Ediciones y fechas</Link>
        </div>
        <p className="muted chico" style={{ marginBottom: 12 }}>Todo lo vendido en la edición: lo que en SisGes estaba en Producción y Comercial, en una sola pantalla.</p>
        <form className="panel fila" method="get">
          <label className="campo" style={{ flex: 1 }}>Edición
            <select name="ed" defaultValue={id}>
              {ediciones.map((e) => <option key={e.id} value={e.id}>{PRODUCTO[e.producto]} · {fecha(e.fecha)} · {e.nombre}</option>)}
            </select>
          </label>
          <button className="boton primario" style={{ alignSelf: 'end' }}>Ver</button>
          {p && p.avisos.length > 0 && <div style={{ alignSelf: 'end' }}><BotonCopiar texto={tsv} /></div>}
        </form>
        {!ed ? <p className="muted">No hay ediciones cargadas.</p> : (
          <>
            <div className="kpis" style={{ marginTop: 16 }}>
              <div className="kpi"><small>Ocupación</small><strong>{Math.round(pct)} %</strong><span>{numero(paginas)} de {ed.paginasConPublicidad} págs. con publicidad</span></div>
              <div className="kpi"><small>{ec ? 'Módulos' : 'Páginas'}</small><strong>{ec ? modulos : numero(paginas)}</strong><span>{ec ? '1 página = 32 módulos' : 'en fracciones de página'}</span></div>
              <div className="kpi"><small>Importe</small><strong>{pesos(importe)}</strong><span>sin IVA</span></div>
              <div className="kpi"><small>Avisos</small><strong>{p!.avisos.length}</strong><span>{sinCargo} sin cargo</span></div>
            </div>
            <div className="panel" style={{ marginTop: 16 }}>
              <div className="barra-ocupacion" role="img" aria-label={`Ocupación ${Math.round(pct)} %`}><i className={pct > 100 ? 'pasada' : ''} style={{ width: `${Math.min(100, pct)}%` }} /></div>
              <p className="chico muted" style={{ marginTop: 8 }}>
                Aparición {fecha(ed.fecha)}{ed.fechaAConfirmar ? ' (a confirmar)' : ''}{ed.numero ? ` · año ${ed.anio ?? '—'} · n.º ${ed.numero}` : ''} · cierre {fecha(cierreDe(ed))}{ed.armadoDesde ? ` · armado ${fecha(ed.armadoDesde)}${ed.armadoHasta ? ` a ${fecha(ed.armadoHasta)}` : ''}` : ''} · {ed.paginasSinPublicidad} páginas sin publicidad
              </p>
            </div>
            <section className="panel">
              <h2>Avisos</h2>
              {p!.avisos.length === 0 ? <p className="muted chico" style={{ marginTop: 8 }}>Esta edición todavía no tiene avisos. Cargalos desde <Link href="/publicidad/op">Nueva OP</Link>.</p> : (
                <div className="tabla" style={{ marginTop: 12 }}>
                  <table>
                    <thead><tr><th>OP</th><th>Cliente</th><th>Factura a</th><th>Medida</th><th>Tipo</th><th>Pág.</th><th className="n">{ec ? 'Mód.' : 'Págs.'}</th><th>Productor</th><th>Condición</th><th className="n">Desc.</th><th className="n">Importe</th></tr></thead>
                    <tbody>
                      {p!.avisos.map((a) => (
                        <tr key={a.id}>
                          <td><Link href={`/publicidad/op/${a.orden.numero}`}>{a.orden.numero}</Link></td>
                          <td>{a.orden.cliente.razonSocial}</td>
                          <td className="chico">{a.orden.agencia ? a.orden.agencia.razonSocial : '—'}</td>
                          <td>{nombreAviso(a)}</td>
                          <td className="chico">{TIPO_AVISO[a.medida.tipoAviso]}</td>
                          <td className="chico">{a.lado === 'IMPAR' ? 'Impar' : a.lado === 'PAR' ? 'Par' : '—'}</td>
                          <td className="n">{ec ? a.modulos : numero(Number(a.paginas), 3)}</td>
                          <td>{a.orden.productor.nombre}</td>
                          <td className="chico">{a.orden.condicion === 'SIN_CARGO' ? <span className="pill alerta">Sin cargo</span> : `${CONDICION[a.orden.condicion]}${a.orden.condicion === 'CUOTAS' ? ` (${a.orden.cuotas})` : ''}`}</td>
                          <td className="n">{a.precioLista == null ? '—' : `${Number(a.descuento)} %`}</td>
                          <td className="n">{pesos(Number(a.precio))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <div className="campos" style={{ marginTop: 16 }}>
              <TablaResumen titulo="Por productor" datos={porProductor} total={paginas} />
              <TablaResumen titulo="Por tipo de aviso" datos={porTipo} total={paginas} />
            </div>
          </>
        )}
      </main>
    </>
  );
}

function TablaResumen({ titulo, datos, total }: { titulo: string; datos: Resumen; total: number }) {
  const filas = Object.entries(datos).sort((a, b) => b[1].paginas - a[1].paginas);
  return (
    <section className="panel" style={{ margin: 0 }}>
      <h2>{titulo}</h2>
      {filas.length === 0 ? <p className="muted chico" style={{ marginTop: 8 }}>Sin datos.</p> : (
        <div className="tabla" style={{ marginTop: 10 }}>
          <table>
            <thead><tr><th></th><th className="n">Avisos</th><th className="n">Págs.</th><th className="n">Part.</th><th className="n">Importe</th></tr></thead>
            <tbody>
              {filas.map(([k, v]) => (
                <tr key={k}><td>{k}</td><td className="n">{v.avisos}</td><td className="n">{numero(v.paginas)}</td><td className="n">{total ? `${Math.round((v.paginas / total) * 100)} %` : '—'}</td><td className="n">{pesos(v.importe)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
