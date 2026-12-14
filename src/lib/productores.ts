import { z } from 'zod';
import { db } from './db';
import { compararCambios, registrarCambio } from './cambios';
import type { Resultado } from './usuarios';

const pct = z.coerce.number().min(0, 'Los porcentajes van de 0 a 50.').max(50, 'Los porcentajes van de 0 a 50.');
export const esquemaProductor = z.object({
  nombre: z.string().trim().min(2, 'Falta el nombre.').max(60),
  generaComision: z.boolean(),
  vendePublicidad: z.boolean(),
  vendeSuscripciones: z.boolean(),
  porcentaje: pct,
  suscVenta: pct,
  suscCobranza: pct,
  suscDebito: pct,
  activo: z.boolean(),
});

export async function crearProductor(nombre: unknown, usuarioId: number): Promise<Resultado<{ id: number }>> {
  const p = z.string().trim().min(2, 'Falta el nombre.').max(60).safeParse(nombre);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  if (await db.productor.findFirst({ where: { nombre: { equals: p.data, mode: 'insensitive' } } })) return { ok: false, error: `Ya existe el productor ${p.data}.` };
  const r = await db.$transaction(async (tx) => {
    const r = await tx.productor.create({ data: { nombre: p.data } });
    await registrarCambio(tx, { usuarioId, entidad: 'productor', entidadId: r.id, accion: 'alta', detalle: [{ campo: 'Productor', antes: null, despues: p.data }] });
    return r;
  });
  return { ok: true, valor: { id: r.id } };
}

export async function modificarProductor(id: number, datos: unknown, usuarioId: number): Promise<Resultado> {
  const p = esquemaProductor.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const antes = await db.productor.findUnique({ where: { id } });
  if (!antes) return { ok: false, error: 'El productor no existe.' };
  if (p.data.nombre !== antes.nombre && (await db.productor.findFirst({ where: { nombre: { equals: p.data.nombre, mode: 'insensitive' }, id: { not: id } } }))) return { ok: false, error: `Ya existe el productor ${p.data.nombre}.` };
  const v = (x: { generaComision: boolean; vendePublicidad: boolean; vendeSuscripciones: boolean; activo: boolean; porcentaje: unknown; suscVenta: unknown; suscCobranza: unknown; suscDebito: unknown; nombre: string }) => ({
    nombre: x.nombre, vende: [x.vendePublicidad && 'publicidad', x.vendeSuscripciones && 'suscripciones'].filter(Boolean).join(' y ') || 'nada', comision: x.generaComision ? 'Sí' : 'No', porcentaje: `${Number(x.porcentaje)} %`, suscVenta: `${Number(x.suscVenta)} %`, suscCobranza: `${Number(x.suscCobranza)} %`, suscDebito: `${Number(x.suscDebito)} %`, activo: x.activo ? 'Activo' : 'Inactivo',
  });
  const detalle = compararCambios(v(antes), v(p.data), { nombre: 'Nombre', vende: 'Vende', comision: 'Genera comisión', porcentaje: 'Comisión publicidad', suscVenta: 'Susc. venta', suscCobranza: 'Susc. cobranza', suscDebito: 'Susc. débito', activo: 'Estado' });
  await db.$transaction(async (tx) => {
    await tx.productor.update({ where: { id }, data: p.data });
    await registrarCambio(tx, { usuarioId, entidad: 'productor', entidadId: id, accion: 'modificacion', detalle });
  });
  return { ok: true, valor: undefined };
}
