import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '../db';
import { registrarCambio } from '../cambios';
import { calcularAviso, claveLista, errorDeCupo, errorDePrecio, type OcupacionOnline, type ProductoAviso } from './precios';

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const num = (d: Prisma.Decimal | number | null | undefined) => (d == null ? null : Number(d));

/** Versión vigente de cada lista a una fecha, con sus precios por medida. */
export async function preciosVigentes(fecha: string) {
  const listas = await db.listaPrecios.findMany({
    include: { versiones: { where: { desde: { lte: dia(fecha) } }, orderBy: { desde: 'desc' }, take: 1, include: { precios: true } } },
  });
  const out: Record<string, { versionId: number; desde: string; nombre: string; precios: Record<number, { precio: number | null; precioImpar: number | null }> }> = {};
  for (const l of listas) {
    const v = l.versiones[0];
    if (!v) continue;
    out[l.clave] = { versionId: v.id, desde: iso(v.desde), nombre: l.nombre, precios: Object.fromEntries(v.precios.map((p) => [p.medidaId, { precio: num(p.precio), precioImpar: num(p.precioImpar) }])) };
  }
  return out;
}

const filtroVigentes = { orden: { anulada: false } } satisfies Prisma.AvisoWhereInput;

/** Lo que ya está vendido: páginas por edición, destacados y banners. Para avisar antes de guardar. */
export async function ocupacionActual(edicionIds: number[], excluirOrdenId?: number) {
  const where = { ...filtroVigentes, ...(excluirOrdenId ? { ordenId: { not: excluirOrdenId } } : {}) };
  const [porEdicion, destacados, online] = await Promise.all([
    db.aviso.groupBy({ by: ['edicionId'], where: { ...where, edicionId: { in: edicionIds } }, _sum: { paginas: true, modulos: true } }),
    db.aviso.findMany({ where: { ...where, edicionId: { in: edicionIds }, medida: { unico: true } }, select: { edicionId: true, medidaId: true, orden: { select: { numero: true } } } }),
    db.aviso.findMany({ where: { ...where, producto: 'ONLINE', medida: { grupoCupo: { not: null } } }, select: { periodo: true, cantidad: true, medida: { select: { grupoCupo: true, fijo: true, rotativo: true } }, orden: { select: { numero: true } } } }),
  ]);
  return {
    paginas: Object.fromEntries(porEdicion.map((p) => [p.edicionId!, Number(p._sum.paginas ?? 0)])) as Record<number, number>,
    modulos: Object.fromEntries(porEdicion.map((p) => [p.edicionId!, Number(p._sum.modulos ?? 0)])) as Record<number, number>,
    destacados: destacados.map((d) => ({ edicionId: d.edicionId!, medidaId: d.medidaId, quien: `OP ${d.orden.numero}` })),
    online: online.filter((o) => o.periodo).map((o): OcupacionOnline => ({ grupoCupo: o.medida.grupoCupo!, fijo: o.medida.fijo, rotativo: o.medida.rotativo, periodo: iso(o.periodo!).slice(0, 7), cantidad: o.cantidad, quien: `OP ${o.orden.numero}` })),
  };
}

/** Próximo número de OP: sigue la numeración de SisGes (parámetro op.proximoNumero) o la última cargada. */
async function proximoNumero(tx: Prisma.TransactionClient) {
  const [max, param] = await Promise.all([tx.ordenPublicidad.aggregate({ _max: { numero: true } }), tx.parametro.findUnique({ where: { clave: 'op.proximoNumero' } })]);
  return Math.max((max._max.numero ?? 0) + 1, Number(param?.valor) || 1);
}

export async function numeroSiguiente() {
  return proximoNumero(db);
}

const esquemaAviso = z.object({
  producto: z.enum(['EL_CONSTRUCTOR', 'AREA_URBANA', 'ONLINE']),
  edicionId: z.coerce.number().int().positive().nullable().optional(),
  medidaId: z.coerce.number().int().positive(),
  lado: z.enum(['PAR', 'IMPAR']).nullable().optional(),
  cantidad: z.coerce.number().int().min(1).max(366).default(1),
  paginasInsert: z.coerce.number().int().min(4).max(40).nullable().optional(),
  periodo: z.string().regex(/^\d{4}-\d{2}$/).nullable().optional(),
  descuento: z.coerce.number().min(0).max(100).nullable().optional(),
  precioFinal: z.coerce.number().min(0).nullable().optional(),
});

export const esquemaOrden = z.object({
  clienteId: z.coerce.number().int().positive({ message: 'Elegí el cliente.' }),
  agenciaId: z.coerce.number().int().positive().nullable().optional(),
  productorId: z.coerce.number().int().positive({ message: 'Elegí el productor.' }),
  condicion: z.enum(['CONTADO', 'CUOTAS', 'CONTRAPUBLICACION', 'SIN_CARGO']),
  cuotas: z.coerce.number().int().min(1).max(3).default(1),
  observaciones: z.string().trim().max(1000).optional().transform((v) => v || null),
  avisos: z.array(esquemaAviso).min(1, 'La OP no tiene avisos.').max(200),
});

export type EntradaOrden = z.input<typeof esquemaOrden>;
export type ResultadoOrden = { ok: true; valor: { numero: number; avisos: number; advertencias: string[] } } | { ok: false; error: string };

/**
 * Guarda una OP con todos sus controles: cliente y agencia válidos, precio de la lista vigente,
 * tope de descuento (salvo permiso "sintope"), destacados ya vendidos y cupo de banners.
 * Que una edición se pase de páginas no impide guardar: se devuelve como advertencia.
 */
export async function guardarOrden(entrada: unknown, usuario: { id: number; sinTope: boolean }, fecha: string): Promise<ResultadoOrden> {
  const p = esquemaOrden.safeParse(entrada);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const o = p.data;
  const sinCargo = o.condicion === 'SIN_CARGO';
  const cuotas = o.condicion === 'CUOTAS' ? o.cuotas : 1;
  if (o.condicion === 'CUOTAS' && cuotas < 2) return { ok: false, error: 'En cuotas tienen que ser 2 o 3 vencimientos.' };

  const [cliente, agencia, productor] = await Promise.all([
    db.contacto.findUnique({ where: { id: o.clienteId } }),
    o.agenciaId ? db.contacto.findUnique({ where: { id: o.agenciaId } }) : null,
    db.productor.findUnique({ where: { id: o.productorId } }),
  ]);
  if (!cliente || !cliente.activo || !cliente.roles.includes('PUBLICIDAD')) return { ok: false, error: 'El cliente tiene que estar activo y marcado como Publicidad en Contactos.' };
  if (!cliente.documento) return { ok: false, error: `${cliente.razonSocial} no tiene CUIT: completalo en Contactos antes de hacer la OP.` };
  if (o.agenciaId && (!agencia || !agencia.activo || !agencia.roles.includes('AGENCIA'))) return { ok: false, error: 'La agencia tiene que estar activa y marcada como Agencia en Contactos.' };
  if (!productor || !productor.activo) return { ok: false, error: 'El productor no existe o está inactivo.' };
  if (!productor.vendePublicidad) return { ok: false, error: `${productor.nombre} no vende publicidad.` };

  const medidas = new Map((await db.medida.findMany({ where: { id: { in: o.avisos.map((a) => a.medidaId) } } })).map((m) => [m.id, m]));
  const edicionIds = [...new Set(o.avisos.map((a) => a.edicionId).filter((x): x is number => !!x))];
  const ediciones = new Map((await db.edicion.findMany({ where: { id: { in: edicionIds } } })).map((e) => [e.id, e]));
  const listas = await preciosVigentes(fecha);

  return db.$transaction(async (tx) => {
    // Una OP a la vez: evita vender dos veces el mismo destacado o repetir número.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(4242)`;
    const ocupado = await ocupacionActualTx(tx, edicionIds);
    const advertencias: string[] = [];
    const filas: Prisma.AvisoCreateManyOrdenInput[] = [];
    const paginasNuevas: Record<number, number> = {};

    for (const [i, a] of o.avisos.entries()) {
      const n = `Aviso ${i + 1}`;
      const m = medidas.get(a.medidaId);
      if (!m || !m.activa || m.producto !== a.producto) throw new Error(`${n}: la medida no existe para ese producto.`);
      const ed = a.edicionId ? ediciones.get(a.edicionId) : null;
      if (a.producto !== 'ONLINE' && (!ed || ed.producto !== a.producto)) throw new Error(`${n}: elegí una edición de ${a.producto === 'AREA_URBANA' ? 'Área Urbana' : 'El Constructor'}.`);
      if (a.producto === 'ONLINE' && !a.periodo) throw new Error(`${n}: elegí el mes de inicio.`);
      const lista = listas[claveLista(a.producto as ProductoAviso, ed?.tipo)];
      const precio = lista?.precios[m.id];
      if (!lista || !precio) throw new Error(`${n}: ${m.nombre} no está en la lista ${lista?.nombre ?? ''} vigente.`);

      const c = calcularAviso({ ...m, producto: m.producto as ProductoAviso, fraccion: Number(m.fraccion) }, precio, { ...a, ...(sinCargo ? { descuento: 0, precioFinal: null } : {}) });
      const error = errorDePrecio(c, { sinTope: usuario.sinTope, sinCargo });
      if (error) throw new Error(`${n} (${m.nombre}): ${error}`);
      if (m.unico && ed) {
        const vendido = ocupado.destacados.find((d) => d.edicionId === ed.id && d.medidaId === m.id);
        if (vendido) throw new Error(`${m.nombre} ya está vendido en la edición del ${iso(ed.fecha).split('-').reverse().join('/')} (${vendido.quien}).`);
        ocupado.destacados.push({ edicionId: ed.id, medidaId: m.id, quien: 'esta misma OP' });
      }
      if (a.producto === 'ONLINE') {
        const cupo = errorDeCupo(m, a.periodo!, c.cantidad, ocupado.online);
        if (cupo) throw new Error(`${m.nombre}: ${cupo}`);
        if (m.grupoCupo) ocupado.online.push({ grupoCupo: m.grupoCupo, fijo: m.fijo, rotativo: m.rotativo, periodo: a.periodo!, cantidad: c.cantidad, quien: 'esta misma OP' });
      }
      if (ed) paginasNuevas[ed.id] = (paginasNuevas[ed.id] ?? 0) + c.paginas;

      filas.push({
        producto: a.producto, edicionId: ed?.id ?? null, medidaId: m.id, versionId: lista.versionId, lado: c.lado, cantidad: c.cantidad, paginasInsert: c.paginasInsert,
        periodo: a.periodo ? dia(`${a.periodo}-01`) : null, precioLista: c.lista, descuento: sinCargo ? 100 : c.descuento, precio: sinCargo ? 0 : c.precio, modulos: c.modulos, paginas: c.paginas,
      });
    }
    for (const [id, pags] of Object.entries(paginasNuevas)) {
      const ed = ediciones.get(Number(id))!;
      const total = (ocupado.paginas[ed.id] ?? 0) + pags;
      if (total > ed.paginasConPublicidad) advertencias.push(`La edición del ${iso(ed.fecha).split('-').reverse().join('/')} pasa de ${ed.paginasConPublicidad} páginas con publicidad (queda en ${total.toLocaleString('es-AR', { maximumFractionDigits: 2 })}).`);
    }

    const numero = await proximoNumero(tx);
    const op = await tx.ordenPublicidad.create({
      data: { numero, fecha: dia(fecha), clienteId: cliente.id, agenciaId: agencia?.id ?? null, productorId: productor.id, condicion: o.condicion, cuotas, observaciones: o.observaciones, creadoPorId: usuario.id, avisos: { createMany: { data: filas } } },
    });
    const total = filas.reduce((s, f) => s + Number(f.precio), 0);
    await registrarCambio(tx, { usuarioId: usuario.id, entidad: 'op', entidadId: op.id, accion: 'alta', detalle: [{ campo: 'OP', antes: null, despues: `n.º ${numero} · ${cliente.razonSocial} · ${filas.length} avisos · $ ${total.toLocaleString('es-AR')} sin IVA` }] });
    return { ok: true as const, valor: { numero, avisos: filas.length, advertencias } };
  }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : 'No se pudo guardar la OP.' }));
}

async function ocupacionActualTx(tx: Prisma.TransactionClient, edicionIds: number[]) {
  const where = filtroVigentes;
  const [porEdicion, destacados, online] = await Promise.all([
    tx.aviso.groupBy({ by: ['edicionId'], where: { ...where, edicionId: { in: edicionIds } }, _sum: { paginas: true } }),
    tx.aviso.findMany({ where: { ...where, edicionId: { in: edicionIds }, medida: { unico: true } }, select: { edicionId: true, medidaId: true, orden: { select: { numero: true } } } }),
    tx.aviso.findMany({ where: { ...where, producto: 'ONLINE', medida: { grupoCupo: { not: null } } }, select: { periodo: true, cantidad: true, medida: { select: { grupoCupo: true, fijo: true, rotativo: true } }, orden: { select: { numero: true } } } }),
  ]);
  return {
    paginas: Object.fromEntries(porEdicion.map((p) => [p.edicionId!, Number(p._sum.paginas ?? 0)])) as Record<number, number>,
    destacados: destacados.map((d) => ({ edicionId: d.edicionId!, medidaId: d.medidaId, quien: `OP ${d.orden.numero}` })),
    online: online.filter((x) => x.periodo).map((x): OcupacionOnline => ({ grupoCupo: x.medida.grupoCupo!, fijo: x.medida.fijo, rotativo: x.medida.rotativo, periodo: iso(x.periodo!).slice(0, 7), cantidad: x.cantidad, quien: `OP ${x.orden.numero}` })),
  };
}

/** Anula una OP (permiso "anular"). No se borra: queda anulada, con motivo, y libera sus espacios. */
export async function anularOrden(numero: number, motivo: string, usuarioId: number) {
  const op = await db.ordenPublicidad.findUnique({ where: { numero } });
  if (!op) return { ok: false as const, error: 'La OP no existe.' };
  if (op.anulada) return { ok: false as const, error: 'La OP ya estaba anulada.' };
  if (motivo.trim().length < 3) return { ok: false as const, error: 'Escribí el motivo de la anulación.' };
  await db.$transaction(async (tx) => {
    await tx.ordenPublicidad.update({ where: { id: op.id }, data: { anulada: true, anuladaEn: new Date(), motivoAnulacion: motivo.trim().slice(0, 300) } });
    await registrarCambio(tx, { usuarioId, entidad: 'op', entidadId: op.id, accion: 'anulacion', detalle: [{ campo: 'OP', antes: `n.º ${numero} vigente`, despues: `anulada: ${motivo.trim()}` }] });
  });
  return { ok: true as const, valor: undefined };
}

/** Todo lo vendido en una edición, para la planilla. */
export async function planillaEdicion(edicionId: number) {
  const ed = await db.edicion.findUnique({ where: { id: edicionId } });
  if (!ed) return null;
  const avisos = await db.aviso.findMany({
    where: { edicionId, ...filtroVigentes },
    include: {
      medida: true,
      version: { include: { lista: true } },
      orden: { include: { cliente: { select: { id: true, razonSocial: true } }, agencia: { select: { razonSocial: true } }, productor: { select: { nombre: true } } } },
    },
    orderBy: [{ orden: { numero: 'desc' } }, { id: 'asc' }],
  });
  return { edicion: ed, avisos };
}
