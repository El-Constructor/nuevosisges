import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { claveNombre } from '@/lib/contactos/normalizar';
import { CONDICION, fecha, pesos } from '../formato';

export default async function Ordenes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'op' });
  const q = await searchParams;
  const texto = (q.q ?? '').trim();
  const numero = /^\d+$/.test(texto) ? Number(texto) : null;
  const ordenes = await db.ordenPublicidad.findMany({
    where: texto ? (numero ? { numero } : { cliente: { AND: claveNombre(texto).split(' ').filter(Boolean).map((t) => ({ claveNombre: { contains: t } })) } }) : {},
    include: { cliente: { select: { razonSocial: true } }, productor: { select: { nombre: true } }, avisos: { select: { precio: true } } },
    orderBy: { numero: 'desc' },
    take: 100,
  });
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <div className="fila" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h1>Órdenes de publicidad</h1>
          <Link href="/publicidad/op" className="boton primario">Nueva OP</Link>
        </div>
        <form className="panel fila" method="get" role="search">
          <label className="campo" style={{ flex: 1 }}>Buscar<input type="search" name="q" defaultValue={texto} placeholder="Número de OP o cliente" /></label>
          <button className="boton primario" style={{ alignSelf: 'end' }}>Buscar</button>
        </form>
        <section className="panel">
          {ordenes.length === 0 ? <p className="muted chico">No hay órdenes{texto ? ' que coincidan' : ' todavía'}.</p> : (
            <div className="tabla">
              <table>
                <thead><tr><th>OP</th><th>Fecha</th><th>Cliente</th><th>Productor</th><th>Condición</th><th className="n">Avisos</th><th className="n">Importe sin IVA</th><th></th></tr></thead>
                <tbody>
                  {ordenes.map((o) => (
                    <tr key={o.id}>
                      <td><Link href={`/publicidad/op/${o.numero}`}><b>{o.numero}</b></Link></td>
                      <td>{fecha(o.fecha)}</td>
                      <td>{o.cliente.razonSocial}</td>
                      <td>{o.productor.nombre}</td>
                      <td>{CONDICION[o.condicion]}{o.condicion === 'CUOTAS' ? ` (${o.cuotas})` : ''}</td>
                      <td className="n">{o.avisos.length}</td>
                      <td className="n">{pesos(o.avisos.reduce((s, a) => s + Number(a.precio), 0))}</td>
                      <td>{o.anulada && <span className="pill mal">Anulada</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="chico muted" style={{ marginTop: 8 }}>Se muestran las últimas 100.</p>
        </section>
      </main>
    </>
  );
}
