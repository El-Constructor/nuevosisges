import { z } from 'zod';
import { db } from '../db';
import { compararCambios, registrarCambio } from '../cambios';
import type { Resultado } from '../usuarios';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Revisá las fechas.');
const fechaOpcional = z.preprocess((v) => v || null, fecha.nullable());

export const esquemaEdicion = z.object({
  producto: z.enum(['EL_CONSTRUCTOR', 'AREA_URBANA']),
  tipo: z.enum(['QUINCENAL', 'ESPECIAL', 'AREA_URBANA']),
  nombre: z.string().trim().min(3, 'Falta el nombre de la edición.').max(150),
  anio: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().min(1).max(999).nullable()),
  numero: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().min(1).max(99999).nullable()),
  fecha,
  fechaAConfirmar: z.boolean().default(false),
  cierre: fechaOpcional,
  armadoDesde: fechaOpcional,
  armadoHasta: fechaOpcional,
  paginasConPublicidad: z.coerce.number().int().min(1, 'Las páginas con publicidad tienen que ser al menos 1.').max(400),
  paginasSinPublicidad: z.coerce.number().int().min(0).max(400).default(0),
});

const d = (x: string | null) => (x ? new Date(`${x}T00:00:00Z`) : null);

function validar(datos: unknown) {
  const p = esquemaEdicion.safeParse(datos);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  const e = p.data;
  if ((e.producto === 'AREA_URBANA') !== (e.tipo === 'AREA_URBANA')) return { ok: false as const, error: 'El tipo no corresponde al producto.' };
  if (e.cierre && e.cierre > e.fecha) return { ok: false as const, error: 'El cierre tiene que ser antes de la fecha de aparición.' };
  if (e.armadoDesde && e.armadoHasta && e.armadoDesde > e.armadoHasta) return { ok: false as const, error: 'El armado termina antes de empezar.' };
  return { ok: true as const, e };
}

const columnas = (e: z.infer<typeof esquemaEdicion>) => ({ ...e, fecha: d(e.fecha)!, cierre: d(e.cierre), armadoDesde: d(e.armadoDesde), armadoHasta: d(e.armadoHasta) });

export async function crearEdicion(datos: unknown, usuarioId: number): Promise<Resultado<{ id: number }>> {
  const v = validar(datos);
  if (!v.ok) return v;
  const ed = await db.$transaction(async (tx) => {
    const ed = await tx.edicion.create({ data: columnas(v.e) });
    await registrarCambio(tx, { usuarioId, entidad: 'edicion', entidadId: ed.id, accion: 'alta', detalle: [{ campo: 'Edición', antes: null, despues: `${v.e.nombre} (${v.e.fecha.split('-').reverse().join('/')})` }] });
    return ed;
  });
  return { ok: true, valor: { id: ed.id } };
}

export async function modificarEdicion(id: number, datos: unknown, usuarioId: number): Promise<Resultado> {
  const v = validar(datos);
  if (!v.ok) return v;
  const antes = await db.edicion.findUnique({ where: { id }, include: { _count: { select: { avisos: true } } } });
  if (!antes) return { ok: false, error: 'La edición no existe.' };
  if (antes._count.avisos > 0 && antes.producto !== v.e.producto) return { ok: false, error: 'Tiene avisos cargados: no se puede cambiar de producto.' };
  const t = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : null);
  const detalle = compararCambios(
    { nombre: antes.nombre, numero: antes.numero, fecha: t(antes.fecha), aConfirmar: antes.fechaAConfirmar ? 'a confirmar' : 'confirmada', cierre: t(antes.cierre), armadoDesde: t(antes.armadoDesde), armadoHasta: t(antes.armadoHasta), cp: antes.paginasConPublicidad, sp: antes.paginasSinPublicidad },
    { nombre: v.e.nombre, numero: v.e.numero, fecha: v.e.fecha, aConfirmar: v.e.fechaAConfirmar ? 'a confirmar' : 'confirmada', cierre: v.e.cierre, armadoDesde: v.e.armadoDesde, armadoHasta: v.e.armadoHasta, cp: v.e.paginasConPublicidad, sp: v.e.paginasSinPublicidad },
    { nombre: 'Nombre', numero: 'Número', fecha: 'Aparición', aConfirmar: 'Fecha', cierre: 'Cierre', armadoDesde: 'Armado desde', armadoHasta: 'Armado hasta', cp: 'Páginas con publicidad', sp: 'Páginas sin publicidad' },
  );
  await db.$transaction(async (tx) => {
    await tx.edicion.update({ where: { id }, data: columnas(v.e) });
    await registrarCambio(tx, { usuarioId, entidad: 'edicion', entidadId: id, accion: 'modificacion', detalle });
  });
  return { ok: true, valor: undefined };
}

export async function eliminarEdicion(id: number, usuarioId: number): Promise<Resultado> {
  const e = await db.edicion.findUnique({ where: { id }, include: { _count: { select: { avisos: true } } } });
  if (!e) return { ok: false, error: 'La edición no existe.' };
  if (e._count.avisos > 0) return { ok: false, error: `No se puede borrar: tiene ${e._count.avisos} avisos.` };
  await db.$transaction(async (tx) => {
    await tx.edicion.delete({ where: { id } });
    await registrarCambio(tx, { usuarioId, entidad: 'edicion', entidadId: id, accion: 'baja', detalle: [{ campo: 'Edición', antes: e.nombre, despues: 'borrada' }] });
  });
  return { ok: true, valor: undefined };
}

/** Cierre que se muestra: el cargado o, si falta, 10 días antes (30 en Área Urbana). */
export function cierreDe(e: { cierre: Date | null; fecha: Date; producto: string }): Date {
  if (e.cierre) return e.cierre;
  const c = new Date(e.fecha);
  c.setUTCDate(c.getUTCDate() - (e.producto === 'AREA_URBANA' ? 30 : 10));
  return c;
}
