import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { PanelUsuarios } from './Panel';
import type { DetalleCambio } from '@/lib/cambios';

export default async function Usuarios() {
  const yo = await requerirUsuario({ seccion: 'utilidades', permiso: 'usuarios' });
  const [usuarios, niveles, historial] = await Promise.all([
    db.usuario.findMany({ orderBy: { login: 'asc' }, select: { id: true, login: true, nombre: true, activo: true, nivelId: true, debeCambiarClave: true } }),
    db.nivel.findMany({ orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } }),
    db.cambio.findMany({ where: { entidad: { in: ['usuario', 'nivel'] } }, orderBy: { fecha: 'desc' }, take: 50, include: { usuario: { select: { login: true } } } }),
  ]);
  const logins = new Map(usuarios.map((u) => [String(u.id), u.login]));
  const nivelesPorId = new Map(niveles.map((n) => [String(n.id), n.nombre]));
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <h1 style={{ marginBottom: 16 }}>Usuarios</h1>
        <PanelUsuarios usuarios={usuarios} niveles={niveles} yo={yo.id} />
        <section className="panel">
          <h2>Historial de cambios</h2>
          <div className="tabla" style={{ marginTop: 12 }}>
            <table>
              <thead><tr><th>Fecha</th><th>Hecho por</th><th>Sobre</th><th>Cambio</th></tr></thead>
              <tbody>
                {historial.flatMap((c) =>
                  (c.detalle as DetalleCambio[]).map((d, i) => (
                    <tr key={`${c.id}-${i}`}>
                      <td className="chico">{c.fecha.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23', dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td>{c.usuario?.login ?? 'sistema'}</td>
                      <td>{c.entidad === 'usuario' ? `Usuario ${logins.get(c.entidadId) ?? c.entidadId}` : `Nivel ${nivelesPorId.get(c.entidadId) ?? c.entidadId}`}</td>
                      <td>{d.campo}: {d.antes ?? '—'} → {d.despues ?? '—'}</td>
                    </tr>
                  )),
                )}
                {historial.length === 0 && <tr><td colSpan={4} className="muted">Sin cambios todavía.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
