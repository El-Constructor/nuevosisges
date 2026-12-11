import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { tienePermiso } from '@/lib/permisos';
import { Barra } from '@/components/Barra';
import { buscarContactos } from '@/lib/contactos/contactos';
import { formatoDocumento, type TipoDoc } from '@/lib/contactos/documento';
import { nombreRol, ROLES } from '@/lib/contactos/etiquetas';

type Fila = Awaited<ReturnType<typeof buscarContactos>>['filas'][number];

export default async function Contactos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'contactos' });
  const q = await searchParams;
  const filtro = q.filtro ?? '';
  const grupoId = filtro.startsWith('g') ? Number(filtro.slice(1)) || undefined : undefined;
  const rol = filtro.startsWith('r') ? filtro.slice(1) : undefined;
  const [r, grupos, total] = await Promise.all([
    buscarContactos({ q: q.q, rol, grupoId, activos: q.activos === '1', pagina: Number(q.pagina) || 1 }),
    db.grupo.findMany({ orderBy: [{ fijo: 'desc' }, { nombre: 'asc' }], select: { id: true, nombre: true } }),
    db.contacto.count(),
  ]);
  const enlace = (pagina: number) => `/contactos?${new URLSearchParams({ ...(q.q ? { q: q.q } : {}), ...(filtro ? { filtro } : {}), ...(q.activos ? { activos: q.activos } : {}), pagina: String(pagina) })}`;

  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <div className="fila" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <h1>Contactos</h1>
          <div className="fila">
            <Link href="/contactos/grupos" className="boton">Grupos</Link>
            {tienePermiso(yo.nivel, 'unir') && <Link href="/contactos/duplicados" className="boton">Revisar duplicados</Link>}
            <Link href="/contactos/nuevo" className="boton primario">Nuevo contacto</Link>
          </div>
        </div>
        <p className="muted chico" style={{ marginBottom: 16 }}>Una sola ficha por empresa o persona. El tipo de cliente y los grupos definen para qué se usa. {total.toLocaleString('es-AR')} contactos en total.</p>
        {q.eliminado && <p className="aviso ok" style={{ marginBottom: 12 }}>Contacto eliminado.</p>}

        <form className="panel campos" method="get" role="search">
          <label className="campo">Buscar<input type="search" name="q" defaultValue={q.q} placeholder="Razón social, código o CUIT" autoFocus /></label>
          <label className="campo">Filtrar
            <select name="filtro" defaultValue={filtro}>
              <option value="">Todos</option>
              <optgroup label="Tipo de cliente">{ROLES.map((x) => <option key={x.valor} value={`r${x.valor}`}>{x.nombre}</option>)}</optgroup>
              <optgroup label="Grupos">{grupos.map((g) => <option key={g.id} value={`g${g.id}`}>{g.nombre}</option>)}</optgroup>
            </select>
          </label>
          <label className="fila chico" style={{ alignSelf: 'end', gap: 6, paddingBottom: 10 }}><input type="checkbox" name="activos" value="1" defaultChecked={q.activos === '1'} /> Solo activos</label>
          <button className="boton primario" style={{ alignSelf: 'end', justifySelf: 'start' }}>Buscar</button>
        </form>

        <section className="panel">
          <p className="chico muted" style={{ marginBottom: 8 }}>{r.total.toLocaleString('es-AR')} {r.total === 1 ? 'contacto' : 'contactos'}{q.q ? ` para "${q.q}"` : ''}</p>
          <Tabla filas={r.filas} />
          {r.paginas > 1 && (
            <nav className="paginas chico" aria-label="Páginas">
              {r.pagina > 1 && <Link href={enlace(r.pagina - 1)}>← Anterior</Link>}
              <span>Página {r.pagina} de {r.paginas}</span>
              {r.pagina < r.paginas && <Link href={enlace(r.pagina + 1)}>Siguiente →</Link>}
            </nav>
          )}
          {r.parecidos.length > 0 && (
            <>
              <p className="chico" style={{ margin: '16px 0 8px' }}><b>Nombres parecidos</b> <span className="muted">(puede que lo hayan cargado escrito distinto)</span></p>
              <Tabla filas={r.parecidos} />
            </>
          )}
        </section>
      </main>
    </>
  );
}

function Tabla({ filas }: { filas: Fila[] }) {
  if (!filas.length) return <p className="muted chico">Ningún contacto coincide.</p>;
  return (
    <div className="tabla">
      <table>
        <thead><tr><th>Código</th><th>Razón social</th><th>Documento</th><th>Localidad</th><th>Tipo y grupos</th></tr></thead>
        <tbody>
          {filas.map((c) => (
            <tr key={c.id}>
              <td className="chico">{c.codigo ?? '—'}</td>
              <td><Link href={`/contactos/${c.id}`}><b>{c.razonSocial}</b></Link></td>
              <td className="chico">{c.documento ? `${c.tipoDocumento ?? ''} ${formatoDocumento(c.tipoDocumento as TipoDoc, c.documento)}` : <span className="muted">sin documento</span>}</td>
              <td className="chico">{[c.localidad, c.provincia].filter(Boolean).join(', ') || '—'}</td>
              <td>
                <span className="chips">
                  {c.roles.map((x) => <span key={x} className="pill acento">{nombreRol(x)}</span>)}
                  {c.grupos.map((g) => <span key={g.grupo.nombre} className={`pill ${g.grupo.nombre === 'PROSPECTOS' ? 'alerta' : ''}`}>{g.grupo.nombre}</span>)}
                  {!c.activo && <span className="pill mal">Inactivo</span>}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
