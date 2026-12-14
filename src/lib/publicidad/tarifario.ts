import { z } from 'zod';
import { db } from '../db';
import { registrarCambio } from '../cambios';
import type { Resultado } from '../usuarios';

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10).split('-').reverse().join('/');

/** Redondea a $ 1.000, como el media kit. */
export const redondearMil = (x: number) => Math.round(x / 1000) * 1000;

/**
 * Nueva versión de una lista (permiso "precios"): parte de la versión vigente a esa fecha y aplica un aumento.
 * Las OP ya cargadas conservan su versión; desde esa fecha las nuevas usan la nueva.
 */
export async function nuevaVersion(listaId: number, desdeIso: string, porcentaje: number, usuarioId: number, hoy: string): Promise<Resultado<{ id: number }>> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desdeIso)) return { ok: false, error: 'Elegí la fecha desde la que rige.' };
  if (desdeIso < hoy) return { ok: false, error: 'La nueva versión no puede empezar antes de hoy.' };
  if (!Number.isFinite(porcentaje) || porcentaje < -50 || porcentaje > 300) return { ok: false, error: 'Revisá el porcentaje de aumento.' };
  const lista = await db.listaPrecios.findUnique({ where: { id: listaId } });
  if (!lista) return { ok: false, error: 'La lista no existe.' };
  if (await db.versionLista.findUnique({ where: { listaId_desde: { listaId, desde: dia(desdeIso) } } })) return { ok: false, error: 'Ya hay una versión con esa fecha. Elegí otra o modificá esa.' };
  const base = await db.versionLista.findFirst({ where: { listaId, desde: { lte: dia(desdeIso) } }, orderBy: { desde: 'desc' }, include: { precios: true } });
  if (!base) return { ok: false, error: 'No hay una versión anterior de la cual partir.' };
  const f = (x: unknown) => (x == null ? null : redondearMil(Number(x) * (1 + porcentaje / 100)));
  const v = await db.$transaction(async (tx) => {
    const v = await tx.versionLista.create({ data: { listaId, desde: dia(desdeIso), descripcion: `${porcentaje >= 0 ? '+' : ''}${porcentaje} % sobre la del ${fmt(base.desde)}`, creadoPorId: usuarioId } });
    await tx.precioMedida.createMany({ data: base.precios.map((p) => ({ versionId: v.id, medidaId: p.medidaId, precio: f(p.precio), precioImpar: f(p.precioImpar) })) });
    await registrarCambio(tx, { usuarioId, entidad: 'lista', entidadId: listaId, accion: 'alta', detalle: [{ campo: `Lista ${lista.nombre}`, antes: `vigente desde ${fmt(base.desde)}`, despues: `nueva versión desde ${fmt(v.desde)} (${v.descripcion})` }] });
    return v;
  });
  return { ok: true, valor: { id: v.id } };
}

const precio = z.preprocess((v) => (v === '' || v == null ? null : Number(String(v).replace(/\./g, '').replace(',', '.'))), z.number().min(0).max(1e11).nullable());

/** Cambia un precio de una versión que todavía no usó ninguna OP (permiso "precios"). */
export async function modificarPrecio(versionId: number, medidaId: number, datos: { precio: unknown; precioImpar: unknown }, usuarioId: number): Promise<Resultado> {
  const p = z.object({ precio, precioImpar: precio }).safeParse(datos);
  if (!p.success) return { ok: false, error: 'Revisá el precio: solo números.' };
  const v = await db.versionLista.findUnique({ where: { id: versionId }, include: { lista: true, _count: { select: { avisos: true } } } });
  if (!v) return { ok: false, error: 'La versión no existe.' };
  if (v._count.avisos > 0) return { ok: false, error: 'Esta versión ya la usan OP cargadas: para cambiar precios, creá una versión nueva.' };
  const actual = await db.precioMedida.findUnique({ where: { versionId_medidaId: { versionId, medidaId } }, include: { medida: true } });
  if (!actual) return { ok: false, error: 'Esa medida no está en la lista.' };
  await db.$transaction(async (tx) => {
    await tx.precioMedida.update({ where: { versionId_medidaId: { versionId, medidaId } }, data: { precio: p.data.precio, precioImpar: p.data.precioImpar } });
    const t = (x: unknown) => (x == null ? 'a consultar' : `$ ${Number(x).toLocaleString('es-AR')}`);
    await registrarCambio(tx, { usuarioId, entidad: 'lista', entidadId: v.listaId, accion: 'modificacion', detalle: [{ campo: `${v.lista.nombre} desde ${fmt(v.desde)} · ${actual.medida.nombre}`, antes: `${t(actual.precio)}${actual.precioImpar != null ? ` / ${t(actual.precioImpar)}` : ''}`, despues: `${t(p.data.precio)}${p.data.precioImpar != null ? ` / ${t(p.data.precioImpar)}` : ''}` }] });
  });
  return { ok: true, valor: undefined };
}

/** Borra una versión que nadie usó y que no es la única de la lista. */
export async function eliminarVersion(versionId: number, usuarioId: number): Promise<Resultado> {
  const v = await db.versionLista.findUnique({ where: { id: versionId }, include: { lista: true, _count: { select: { avisos: true } } } });
  if (!v) return { ok: false, error: 'La versión no existe.' };
  if (v._count.avisos > 0) return { ok: false, error: 'No se puede borrar: la usan OP cargadas.' };
  if ((await db.versionLista.count({ where: { listaId: v.listaId } })) <= 1) return { ok: false, error: 'Es la única versión de la lista.' };
  await db.$transaction(async (tx) => {
    await tx.versionLista.delete({ where: { id: versionId } });
    await registrarCambio(tx, { usuarioId, entidad: 'lista', entidadId: v.listaId, accion: 'baja', detalle: [{ campo: `Lista ${v.lista.nombre}`, antes: `versión desde ${fmt(v.desde)}`, despues: 'borrada' }] });
  });
  return { ok: true, valor: undefined };
}
