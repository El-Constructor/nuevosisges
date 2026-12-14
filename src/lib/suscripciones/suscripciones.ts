import { db } from '../db';
import { claveNombre } from '../contactos/normalizar';
import { registrarCambio } from '../cambios';
import type { Resultado } from '../usuarios';
import { estadoSuscripcion, hoyArgentina, sumarDias, sumarMeses, type Estado } from './estado';

export type FiltroSuscripciones = { estado?: Estado | 'ACTIVAS'; modalidad?: 'DEBITO' | 'TRANSFERENCIA'; entrega?: string; q?: string };

/** Lista de suscripciones con su estado a hoy. Pocas centenas: se filtra en memoria. */
export async function listarSuscripciones(f: FiltroSuscripciones, hoy = hoyArgentina()) {
  const todas = await db.suscripcion.findMany({
    where: {
      ...(f.modalidad ? { modalidad: f.modalidad } : {}),
      contacto: {
        ...(f.entrega ? { formaEntrega: f.entrega as never } : {}),
        ...(f.q ? { AND: claveNombre(f.q).split(' ').filter(Boolean).map((t) => ({ claveNombre: { contains: t } })) } : {}),
      },
    },
    include: { plan: true, contacto: { select: { id: true, razonSocial: true, codigo: true, documento: true, formaEntrega: true, localidad: true, provincia: true } } },
    orderBy: { vencimiento: 'asc' },
  });
  const conEstado = todas.map((s) => ({ ...s, estado: estadoSuscripcion(s, hoy) }));
  const cuenta = (e: Estado) => conEstado.filter((s) => s.estado === e).length;
  const resumen = { POR_VENCER: cuenta('POR_VENCER'), VIGENTE: cuenta('VIGENTE'), EN_GRACIA: cuenta('EN_GRACIA'), PARA_DAR_DE_BAJA: cuenta('PARA_DAR_DE_BAJA'), BAJA: cuenta('BAJA') };
  const estado = f.estado ?? 'ACTIVAS';
  const filas = conEstado.filter((s) => (estado === 'ACTIVAS' ? s.estado !== 'BAJA' : s.estado === estado));
  return { filas, resumen };
}

/** Confirma la baja: deja de recibir el periódico. Queda en el historial del contacto. */
export async function darDeBaja(id: number, motivo: string, usuarioId: number, hoy = hoyArgentina()): Promise<Resultado> {
  const s = await db.suscripcion.findUnique({ where: { id }, include: { plan: true } });
  if (!s) return { ok: false, error: 'La suscripción no existe.' };
  if (s.baja) return { ok: false, error: 'Ya estaba dada de baja.' };
  await db.$transaction(async (tx) => {
    await tx.suscripcion.update({ where: { id }, data: { baja: new Date(`${hoy}T00:00:00Z`), motivoBaja: motivo.trim().slice(0, 200) || null } });
    const otrasActivas = await tx.suscripcion.count({ where: { contactoId: s.contactoId, baja: null, id: { not: id } } });
    await registrarCambio(tx, { usuarioId, entidad: 'contacto', entidadId: s.contactoId, accion: 'modificacion', detalle: [{ campo: 'Suscripción', antes: `${s.plan.nombre}, vence ${s.vencimiento.toISOString().slice(0, 10).split('-').reverse().join('/')}`, despues: `baja${motivo.trim() ? ` (${motivo.trim()})` : ''}` }] });
    if (!otrasActivas) {
      const c = await tx.contacto.findUniqueOrThrow({ where: { id: s.contactoId } });
      if (c.roles.includes('SUSCRIPTOR')) await tx.contacto.update({ where: { id: c.id }, data: { roles: c.roles.filter((r) => r !== 'SUSCRIPTOR') } });
    }
  });
  return { ok: true, valor: undefined };
}

export { sumarDias, sumarMeses };
