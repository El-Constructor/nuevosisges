import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { paresDuplicados } from '@/lib/contactos/duplicados';
import { formatoDocumento, type TipoDoc } from '@/lib/contactos/documento';
import { BotonesUnir } from './BotonesUnir';

const MAXIMO = 100;

export default async function Duplicados({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { unido } = await searchParams;
  const yo = await requerirUsuario({ seccion: 'contactos', permiso: 'unir' });
  const contactos = await db.contacto.findMany({ select: { id: true, razonSocial: true, documento: true, tipoDocumento: true, codigo: true, localidad: true, movimientosSisges: true, creadoEn: true } });
  const porId = new Map(contactos.map((c) => [c.id, c]));
  const pares = paresDuplicados(contactos).sort((x, y) => Number(y.motivos.includes('mismo documento')) - Number(x.motivos.includes('mismo documento')) || porId.get(x.a)!.razonSocial.localeCompare(porId.get(y.a)!.razonSocial));
  const ficha = (id: number) => {
    const c = porId.get(id)!;
    return (
      <>
        <Link href={`/contactos/${c.id}`} target="_blank"><b>{c.razonSocial}</b></Link>
        <br />
        <span className="muted chico">Cód. {c.codigo ?? '—'} · {c.documento ? `${c.tipoDocumento ?? ''} ${formatoDocumento(c.tipoDocumento as TipoDoc, c.documento)}` : 'sin documento'}{c.localidad ? ` · ${c.localidad}` : ''}{c.movimientosSisges ? ` · ${c.movimientosSisges} órdenes` : ''}</span>
      </>
    );
  };
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <p className="chico"><Link href="/contactos">← Contactos</Link></p>
        <h1 style={{ margin: '6px 0 4px' }}>Posibles duplicados</h1>
        <p className="muted chico" style={{ marginBottom: 16 }}>
          Al unir, la ficha que queda se lleva los tipos de cliente, los grupos y los datos que le falten de la otra (y, desde las próximas etapas, sus órdenes, suscripciones y cuenta). La otra se elimina. Queda en el historial.
        </p>
        {unido && <p className="aviso ok" role="status" style={{ marginBottom: 12 }}>Fichas unidas: quedó {unido}.</p>}
        <section className="panel">
          <p className="chico muted" style={{ marginBottom: 8 }}>{pares.length === 1 ? '1 par encontrado' : `${pares.length.toLocaleString('es-AR')} pares encontrados`}{pares.length > MAXIMO ? `; se muestran los primeros ${MAXIMO}` : ''}.</p>
          {pares.length === 0 ? <p className="muted chico">No hay duplicados probables.</p> : (
            <div className="tabla">
              <table>
                <thead><tr><th>Contacto 1</th><th>Contacto 2</th><th>Motivo</th><th>Unir</th></tr></thead>
                <tbody>
                  {pares.slice(0, MAXIMO).map((p) => (
                    <tr key={`${p.a}-${p.b}`}>
                      <td>{ficha(p.a)}</td>
                      <td>{ficha(p.b)}</td>
                      <td><span className="chips">{p.motivos.map((m) => <span key={m} className={`pill ${m === 'nombre parecido' ? 'alerta' : 'mal'}`}>{m}</span>)}</span></td>
                      <td><BotonesUnir a={{ id: p.a, nombre: porId.get(p.a)!.razonSocial }} b={{ id: p.b, nombre: porId.get(p.b)!.razonSocial }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
