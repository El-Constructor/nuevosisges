import { db } from './db';
import { esPermisoValido, esSeccionValida, PERMISOS, SECCIONES } from './permisos';
import { registrarCambio, type DetalleCambio } from './cambios';
import type { Resultado } from './usuarios';

const nombreSeccion = (k: string) => SECCIONES.find((s) => s.clave === k)?.nombre ?? k;
const nombrePermiso = (k: string) => PERMISOS.find((p) => p.clave === k)?.nombre ?? k;

/** Cambia qué secciones ve un nivel y qué permisos tiene. */
export async function modificarNivel(id: number, secciones: string[], permisos: string[], hechoPor: number): Promise<Resultado> {
  if (!secciones.every(esSeccionValida) || !permisos.every(esPermisoValido)) return { ok: false, error: 'Hay una sección o un permiso que no existe.' };
  const nivel = await db.nivel.findUnique({ where: { id } });
  if (!nivel) return { ok: false, error: 'El nivel no existe.' };

  // Que nunca quede el sistema sin nadie que pueda administrar usuarios.
  if (nivel.permisos.includes('usuarios') && !permisos.includes('usuarios')) {
    const otros = await db.usuario.count({ where: { activo: true, nivelId: { not: id }, nivel: { permisos: { has: 'usuarios' } } } });
    if (otros === 0) return { ok: false, error: 'Tiene que quedar al menos un nivel con usuarios activos que pueda administrar usuarios.' };
  }

  const fmt = (lista: string[], nombre: (k: string) => string) => lista.map(nombre).sort().join(', ') || '(ninguna)';
  const detalle: DetalleCambio[] = [];
  const sa = fmt(nivel.secciones, nombreSeccion), sd = fmt(secciones, nombreSeccion);
  if (sa !== sd) detalle.push({ campo: 'Secciones', antes: sa, despues: sd });
  const pa = fmt(nivel.permisos, nombrePermiso), pd = fmt(permisos, nombrePermiso);
  if (pa !== pd) detalle.push({ campo: 'Permisos especiales', antes: pa, despues: pd });

  await db.$transaction(async (tx) => {
    await tx.nivel.update({ where: { id }, data: { secciones, permisos } });
    await registrarCambio(tx, { usuarioId: hechoPor, entidad: 'nivel', entidadId: id, accion: 'modificacion', detalle });
  });
  return { ok: true, valor: undefined };
}
