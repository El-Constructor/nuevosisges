import { z } from 'zod';
import { db } from '../db';
import { registrarCambio } from '../cambios';
import type { Resultado } from '../usuarios';

const nombreGrupo = z.string().trim().min(2, 'El nombre del grupo tiene que tener al menos 2 letras.').max(60);

export async function listarGrupos() {
  const grupos = await db.grupo.findMany({ orderBy: [{ fijo: 'desc' }, { nombre: 'asc' }], include: { _count: { select: { contactos: true } } } });
  return grupos.map((g) => ({ id: g.id, nombre: g.nombre, descripcion: g.descripcion, fijo: g.fijo, contactos: g._count.contactos }));
}

export async function crearGrupo(nombre: unknown, usuarioId: number): Promise<Resultado<{ id: number }>> {
  const p = nombreGrupo.safeParse(nombre);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const existente = await db.grupo.findFirst({ where: { nombre: { equals: p.data, mode: 'insensitive' } } });
  if (existente) return { ok: false, error: `Ya existe el grupo ${existente.nombre}.` };
  const g = await db.$transaction(async (tx) => {
    const g = await tx.grupo.create({ data: { nombre: p.data } });
    await registrarCambio(tx, { usuarioId, entidad: 'grupo', entidadId: g.id, accion: 'alta', detalle: [{ campo: 'Grupo', antes: null, despues: g.nombre }] });
    return g;
  });
  return { ok: true, valor: { id: g.id } };
}

/**
 * Renombra un grupo. Si ya existe otro con ese nombre, los une:
 * los contactos pasan al existente y este se borra (sirve para limpiar las actividades repetidas de SisGes).
 */
export async function renombrarGrupo(id: number, nombre: unknown, usuarioId: number): Promise<Resultado<{ unidoA?: string }>> {
  const p = nombreGrupo.safeParse(nombre);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const g = await db.grupo.findUnique({ where: { id } });
  if (!g) return { ok: false, error: 'El grupo no existe.' };
  if (g.fijo) return { ok: false, error: `${g.nombre} lo usa el sistema: no se puede renombrar.` };
  if (g.nombre === p.data) return { ok: true, valor: {} };
  const otro = await db.grupo.findFirst({ where: { nombre: { equals: p.data, mode: 'insensitive' }, id: { not: id } } });
  if (!otro) {
    await db.$transaction(async (tx) => {
      await tx.grupo.update({ where: { id }, data: { nombre: p.data } });
      await registrarCambio(tx, { usuarioId, entidad: 'grupo', entidadId: id, accion: 'modificacion', detalle: [{ campo: 'Nombre', antes: g.nombre, despues: p.data }] });
    });
    return { ok: true, valor: {} };
  }
  await db.$transaction(async (tx) => {
    const miembros = await tx.contactoGrupo.findMany({ where: { grupoId: id }, select: { contactoId: true } });
    await tx.contactoGrupo.createMany({ data: miembros.map((m) => ({ contactoId: m.contactoId, grupoId: otro.id })), skipDuplicates: true });
    await tx.grupo.delete({ where: { id } });
    await registrarCambio(tx, { usuarioId, entidad: 'grupo', entidadId: otro.id, accion: 'union', detalle: [{ campo: 'Unión de grupos', antes: `${g.nombre} (${miembros.length} contactos)`, despues: `unido a ${otro.nombre}` }] });
  });
  return { ok: true, valor: { unidoA: otro.nombre } };
}

export async function eliminarGrupo(id: number, usuarioId: number): Promise<Resultado> {
  const g = await db.grupo.findUnique({ where: { id }, include: { _count: { select: { contactos: true } } } });
  if (!g) return { ok: false, error: 'El grupo no existe.' };
  if (g.fijo) return { ok: false, error: `${g.nombre} lo usa el sistema: no se puede borrar.` };
  if (g._count.contactos > 0) return { ok: false, error: `No se puede borrar: ${g.nombre} tiene ${g._count.contactos} contactos. Sacalos del grupo o unilo con otro renombrándolo.` };
  await db.$transaction(async (tx) => {
    await tx.grupo.delete({ where: { id } });
    await registrarCambio(tx, { usuarioId, entidad: 'grupo', entidadId: id, accion: 'baja', detalle: [{ campo: 'Grupo', antes: g.nombre, despues: 'borrado' }] });
  });
  return { ok: true, valor: undefined };
}
