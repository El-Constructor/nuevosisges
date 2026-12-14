import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requerirUsuario } from '@/lib/auth';
import { tienePermiso } from '@/lib/permisos';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { IVA_PUBLICIDAD } from '@/lib/publicidad/precios';
import { formatoDocumento } from '@/lib/contactos/documento';
import { nombreIva } from '@/lib/contactos/etiquetas';
import { CONDICION, fecha, nombreAviso, pesos, PRODUCTO } from '../../formato';
import { BotonAnular } from './BotonAnular';
import { BotonImprimir } from './BotonImprimir';

export default async function OrdenPublicidad({ params, searchParams }: { params: Promise<{ numero: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'op' });
  const numero = Number((await params).numero);
  if (!Number.isInteger(numero)) notFound();
  const q = await searchParams;
  const op = await db.ordenPublicidad.findUnique({
    where: { numero },
    include: {
      cliente: true, agencia: true, productor: true, creadoPor: { select: { login: true } },
      avisos: { include: { medida: true, edicion: true, version: { include: { lista: true } } }, orderBy: { id: 'asc' } },
    },
  });
  if (!op) notFound();
  const neto = op.avisos.reduce((s, a) => s + Number(a.precio), 0);
  const lista = op.avisos.reduce((s, a) => s + Number(a.precioLista ?? a.precio), 0);
  const vencimiento =
    op.condicion === 'CONTADO' ? 'Una factura, un vencimiento.'
      : op.condicion === 'CUOTAS' ? `Una factura con ${op.cuotas} vencimientos.`
        : op.condicion === 'CONTRAPUBLICACION' ? `Vence el día que sale cada aviso: ${[...new Set(op.avisos.filter((a) => a.edicion).map((a) => fecha(a.edicion!.fecha)))].join(', ')}.`
          : 'No se factura.';

  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor" style={{ maxWidth: 1050 }}>
        <p className="chico no-imprimir"><Link href="/publicidad/ordenes">← Órdenes</Link> · <Link href="/publicidad/op">Nueva OP</Link></p>
        {q.nueva && <p className="aviso ok no-imprimir" style={{ margin: '8px 0' }}>OP {op.numero} guardada.</p>}
        {q.aviso && <p className="aviso alerta no-imprimir" style={{ margin: '8px 0' }}>{q.aviso}</p>}
        <div className="fila" style={{ justifyContent: 'space-between', margin: '6px 0 12px' }}>
          <h1>Orden de publicidad n.º {op.numero}</h1>
          <div className="fila no-imprimir"><BotonImprimir />{op.anulada && <span className="pill mal">Anulada</span>}</div>
        </div>
        {op.anulada && <p className="aviso error" style={{ marginBottom: 12 }}>Anulada el {fecha(op.anuladaEn!)}: {op.motivoAnulacion}. No cuenta para la ocupación ni se factura.</p>}

        <section className="panel">
          <div className="campos">
            <div><p className="grupo" style={{ margin: 0 }}>Cliente</p><p><Link href={`/contactos/${op.cliente.id}`}><b>{op.cliente.razonSocial}</b></Link></p>
              <p className="chico muted">{op.cliente.documento ? `CUIT ${formatoDocumento('CUIT', op.cliente.documento)}` : 'sin CUIT'} · {nombreIva(op.cliente.condicionIva) || 'IVA sin cargar'}<br />{[op.cliente.domicilio, op.cliente.localidad, op.cliente.provincia].filter(Boolean).join(', ')}</p></div>
            <div><p className="grupo" style={{ margin: 0 }}>Condiciones</p><p>{CONDICION[op.condicion]}{op.condicion === 'CUOTAS' ? ` (${op.cuotas})` : ''}</p><p className="chico muted">{vencimiento}{op.agencia ? ` Se factura a la agencia ${op.agencia.razonSocial}.` : ''}</p></div>
            <div><p className="grupo" style={{ margin: 0 }}>Fecha y productor</p><p>{fecha(op.fecha)} · {op.productor.nombre}</p><p className="chico muted">Cargada por {op.creadoPor?.login ?? '—'}</p></div>
          </div>
        </section>

        <section className="panel">
          <div className="tabla">
            <table>
              <thead><tr><th>Producto</th><th>Edición / período</th><th>Medida</th><th>Pág.</th><th>Lista</th><th className="n">Precio lista</th><th className="n">Desc.</th><th className="n">Importe</th></tr></thead>
              <tbody>
                {op.avisos.map((a) => (
                  <tr key={a.id}>
                    <td className="chico">{PRODUCTO[a.producto]}</td>
                    <td className="chico">{a.edicion ? `${fecha(a.edicion.fecha)} · ${a.edicion.nombre}` : a.periodo ? `desde ${a.periodo.toISOString().slice(0, 7).split('-').reverse().join('/')}` : '—'}</td>
                    <td>{nombreAviso(a)}</td>
                    <td>{a.lado === 'IMPAR' ? 'Impar' : a.lado === 'PAR' ? 'Par' : '—'}</td>
                    <td className="chico">{a.version.lista.nombre} {fecha(a.version.desde).slice(3)}</td>
                    <td className="n">{pesos(a.precioLista == null ? null : Number(a.precioLista))}</td>
                    <td className="n">{a.precioLista == null ? '—' : `${Number(a.descuento)} %`}</td>
                    <td className="n">{op.condicion === 'SIN_CARGO' ? 'Sin cargo' : pesos(Number(a.precio))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="kv" style={{ maxWidth: 360, marginLeft: 'auto' }}>
            <dt>Valor de lista</dt><dd>{pesos(lista)}</dd>
            <dt>Subtotal</dt><dd>{pesos(neto)}</dd>
            <dt>IVA {String(IVA_PUBLICIDAD).replace('.', ',')} %</dt><dd>{pesos((neto * IVA_PUBLICIDAD) / 100)}</dd>
            <dt><b>Total</b></dt><dd><b>{pesos(neto * (1 + IVA_PUBLICIDAD / 100))}</b></dd>
          </dl>
          {op.observaciones && <p className="chico" style={{ marginTop: 10 }}><b>Observaciones:</b> {op.observaciones}</p>}
        </section>

        {!op.anulada && tienePermiso(yo.nivel, 'anular') && (
          <section className="panel no-imprimir"><BotonAnular numero={op.numero} /></section>
        )}
      </main>
    </>
  );
}
