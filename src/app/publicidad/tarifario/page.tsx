import { requerirUsuario } from '@/lib/auth';
import { tienePermiso } from '@/lib/permisos';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { hoyArgentina } from '@/lib/suscripciones/estado';
import { TIPO_AVISO, fecha, pesos } from '../formato';
import { FormVersion, CeldaPrecio, BorrarVersion } from './Formularios';
import Link from 'next/link';

export default async function Tarifario({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'tarifario' });
  const q = await searchParams;
  const hoy = hoyArgentina();
  const puede = tienePermiso(yo.nivel, 'precios');
  const listas = await db.listaPrecios.findMany({ orderBy: { id: 'asc' }, include: { versiones: { orderBy: { desde: 'desc' }, include: { _count: { select: { avisos: true } } } } } });
  const lista = listas.find((l) => l.clave === q.lista) ?? listas[0];
  if (!lista) return null;
  const vigente = lista.versiones.find((v) => v.desde.toISOString().slice(0, 10) <= hoy) ?? lista.versiones[lista.versiones.length - 1];
  const version = lista.versiones.find((v) => String(v.id) === q.version) ?? vigente;
  const precios = await db.precioMedida.findMany({ where: { versionId: version.id }, include: { medida: true }, orderBy: { medida: { orden: 'asc' } } });
  const editable = puede && version._count.avisos === 0;
  const dobles = precios.some((p) => p.precioImpar != null);
  const enlace = (p: Record<string, string>) => `/publicidad/tarifario?${new URLSearchParams(p)}`;

  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <h1>Tarifario</h1>
        <p className="muted chico" style={{ margin: '4px 0 16px' }}>Cuatro listas de precios, sin IVA. Cada cambio de precios crea una versión nueva con su fecha de vigencia; cada OP usa la versión vigente a su fecha, así las órdenes viejas conservan su precio.</p>
        <nav className="pestanas" aria-label="Lista">
          {listas.map((l) => <Link key={l.id} href={enlace({ lista: l.clave })} aria-current={l.id === lista.id ? 'page' : undefined}>{l.nombre}</Link>)}
        </nav>
        <div className="op-columnas">
          <section className="panel">
            <div className="fila" style={{ justifyContent: 'space-between' }}>
              <h2>{lista.nombre} <span className="chico muted">· {lista.nota}</span></h2>
              <form method="get" className="fila">
                <input type="hidden" name="lista" value={lista.clave} />
                <select name="version" defaultValue={version.id} aria-label="Versión" style={{ width: 'auto' }}>
                  {lista.versiones.map((v) => <option key={v.id} value={v.id}>Desde {fecha(v.desde)}{v.id === vigente.id ? ' · vigente' : v.desde.toISOString().slice(0, 10) > hoy ? ' · futura' : ''}</option>)}
                </select>
                <button className="boton chico">Ver</button>
              </form>
            </div>
            {version.descripcion && <p className="chico muted" style={{ marginTop: 4 }}>{version.descripcion} · {version._count.avisos} avisos la usan</p>}
            <div className="tabla" style={{ marginTop: 12 }}>
              <table>
                <thead><tr><th>Medida</th><th>Tipo</th><th>Detalle</th>{dobles ? <><th className="n">Par</th><th className="n">Impar</th></> : <th className="n">Precio</th>}</tr></thead>
                <tbody>
                  {precios.map((p) => (
                    <tr key={p.medidaId}>
                      <td>{p.medida.nombre}</td>
                      <td className="chico">{TIPO_AVISO[p.medida.tipoAviso]}</td>
                      <td className="chico muted">{p.medida.descripcion ?? p.medida.frecuencia}{p.medida.modulos && !p.medida.porModulo ? ` · ${p.medida.modulos} mód.` : ''}</td>
                      {editable ? (
                        <td className="n" colSpan={dobles ? 2 : 1}><CeldaPrecio versionId={version.id} medidaId={p.medidaId} precio={p.precio == null ? null : Number(p.precio)} precioImpar={p.precioImpar == null ? null : Number(p.precioImpar)} dobles={dobles} /></td>
                      ) : dobles ? (
                        p.precioImpar != null ? <><td className="n">{pesos(Number(p.precio))}</td><td className="n">{pesos(Number(p.precioImpar))}</td></> : <td className="n" colSpan={2}>{pesos(p.precio == null ? null : Number(p.precio))}</td>
                      ) : <td className="n">{pesos(p.precio == null ? null : Number(p.precio))}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="chico muted" style={{ marginTop: 8 }}>Precios por publicación, sin IVA. Elco factura con IVA 10,5 %.{editable ? ' Esta versión todavía no la usa ninguna OP: se pueden corregir sus precios.' : ''}</p>
            {editable && lista.versiones.length > 1 && <BorrarVersion versionId={version.id} />}
          </section>
          <aside className="op-lateral">
            {puede ? <FormVersion listaId={lista.id} nombre={lista.nombre} hoy={hoy} /> : <section className="panel"><p className="chico muted">Para cambiar precios hace falta el permiso «Cambiar precios».</p></section>}
          </aside>
        </div>
      </main>
    </>
  );
}
