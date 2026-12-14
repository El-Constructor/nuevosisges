import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '../db';
import { compararCambios, registrarCambio } from '../cambios';
import type { Resultado } from '../usuarios';
import { claveNombre, documentoBase, palabras, similitudNombre, soloNumeros } from './normalizar';
import { errorDocumento } from './documento';
import { buscarParecidos, veredicto, type Parecido } from './duplicados';
import { CONDICIONES_IVA, FORMAS_ENTREGA, nombreEntrega, nombreIva, nombreRol, ROLES, TIPOS_DOCUMENTO } from './etiquetas';

const texto = (max: number) =>
  z.preprocess((v) => (typeof v === 'string' ? v.trim() : v), z.string().max(max, `Máximo ${max} caracteres.`).optional().transform((v) => v || null));

const mails = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z
    .string()
    .max(255)
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || v.split(/[;,\s]+/).filter(Boolean).every((m) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)), 'Revisá el mail: tiene que ser como nombre@empresa.com.ar (si son varios, separalos con punto y coma).'),
);

export const esquemaContacto = z.object({
  razonSocial: z.string().trim().min(2, 'Falta la razón social.').max(150),
  codigo: texto(10),
  tipoDocumento: z.preprocess((v) => v || null, z.enum(TIPOS_DOCUMENTO).nullable()),
  documento: z.preprocess((v) => (typeof v === 'string' ? soloNumeros(v) || null : null), z.string().nullable()),
  condicionIva: z.preprocess((v) => v || null, z.enum(CONDICIONES_IVA.map((c) => c.valor) as [string, ...string[]]).nullable()),
  productorId: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().positive().nullable()),
  roles: z.array(z.enum(ROLES.map((r) => r.valor) as [string, ...string[]])).default([]),
  grupos: z.array(z.coerce.number().int().positive()).default([]),
  titular: texto(70),
  prefijo: texto(30),
  cargo: texto(50),
  domicilio: texto(100),
  codigoPostal: texto(10),
  localidad: texto(70),
  provincia: texto(40),
  telefono: texto(60),
  email: mails,
  emailFactura: mails,
  web: texto(100),
  observaciones: texto(1000),
  ejemplares: z.coerce.number().int().min(1, 'Los ejemplares tienen que ser al menos 1.').max(500).default(1),
  formaEntrega: z.enum(FORMAS_ENTREGA.map((f) => f.valor) as [string, ...string[]]).default('CORREO'),
  activo: z.boolean().default(true),
});

export type DatosContacto = z.infer<typeof esquemaContacto>;

export type ParecidoConFicha = Parecido & { razonSocial: string; documento: string | null; tipoDocumento: string | null; localidad: string | null; codigo: string | null };

export type ResultadoGuardar =
  | { ok: true; valor: { id: number } }
  | { ok: false; error: string; parecidos?: ParecidoConFicha[]; pideConfirmacion?: boolean };

/** Todos los contactos con los datos que se usan para detectar duplicados. */
async function comparables() {
  return db.contacto.findMany({ select: { id: true, razonSocial: true, documento: true, email: true, emailFactura: true, telefono: true } });
}

async function conFicha(parecidos: Parecido[]): Promise<ParecidoConFicha[]> {
  const fichas = await db.contacto.findMany({ where: { id: { in: parecidos.map((p) => p.id) } }, select: { id: true, razonSocial: true, documento: true, tipoDocumento: true, localidad: true, codigo: true } });
  return parecidos.map((p) => ({ ...p, ...fichas.find((f) => f.id === p.id)! }));
}

/** Para avisar mientras se escribe: fichas parecidas a lo cargado hasta ahora. */
export async function parecidosA(datos: { razonSocial: string; documento?: string | null; email?: string | null; emailFactura?: string | null; telefono?: string | null }, excluirId?: number) {
  if (palabras(datos.razonSocial).length === 0 && soloNumeros(datos.documento).length < 7) return [];
  return conFicha(buscarParecidos(datos, await comparables(), excluirId));
}

function validar(datos: unknown): { ok: true; d: DatosContacto } | { ok: false; error: string } {
  const p = esquemaContacto.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  const e = errorDocumento(d.tipoDocumento, d.documento, d.roles as never);
  if (e) return { ok: false, error: e };
  if (!d.documento) d.tipoDocumento = null;
  return { ok: true, d };
}

function columnas(d: DatosContacto) {
  return {
    razonSocial: d.razonSocial,
    claveNombre: claveNombre(d.razonSocial),
    codigo: d.codigo,
    tipoDocumento: d.tipoDocumento as never,
    documento: d.documento,
    documentoBase: documentoBase(d.documento),
    condicionIva: d.condicionIva as never,
    productorId: d.productorId,
    roles: d.roles as never,
    titular: d.titular,
    prefijo: d.prefijo,
    cargo: d.cargo,
    domicilio: d.domicilio,
    codigoPostal: d.codigoPostal,
    localidad: d.localidad,
    provincia: d.provincia,
    telefono: d.telefono,
    email: d.email,
    emailFactura: d.emailFactura,
    web: d.web,
    observaciones: d.observaciones,
    ejemplares: d.ejemplares,
    formaEntrega: d.formaEntrega as never,
    activo: d.activo,
  };
}

/** Próximo código numérico libre (los de SisGes son números). */
async function proximoCodigo(tx: Prisma.TransactionClient): Promise<string> {
  const r = await tx.$queryRaw<{ max: number | null }[]>`SELECT MAX(codigo::int) AS max FROM contacto WHERE codigo ~ '^[0-9]{1,9}$'`;
  return String((r[0]?.max ?? 0) + 1);
}

async function gruposValidos(ids: number[]) {
  if (!ids.length) return [];
  const g = await db.grupo.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true } });
  return g;
}

const ETIQUETAS = {
  razonSocial: 'Razón social', codigo: 'Código', documento: 'Documento', condicionIva: 'Condición de IVA', productor: 'Productor', roles: 'Tipo de cliente', grupos: 'Grupos',
  titular: 'Titular', prefijo: 'Prefijo', cargo: 'Cargo', domicilio: 'Domicilio', codigoPostal: 'C.P.', localidad: 'Localidad', provincia: 'Provincia', telefono: 'Teléfono',
  email: 'Mail', emailFactura: 'Mail para factura', web: 'Web', observaciones: 'Observaciones', ejemplares: 'Ejemplares', formaEntrega: 'Forma de entrega', activo: 'Estado',
} as const;

/** Versión legible de una ficha para el historial. */
function legible(c: { razonSocial: string; codigo: string | null; tipoDocumento: string | null; documento: string | null; condicionIva: string | null; roles: string[]; activo: boolean; formaEntrega: string; ejemplares: number } & Record<string, unknown>, productor: string | null, grupos: string[]) {
  return {
    ...c,
    documento: c.documento ? `${c.tipoDocumento} ${c.documento}` : null,
    condicionIva: nombreIva(c.condicionIva) || null,
    productor,
    roles: c.roles.map(nombreRol).sort(),
    grupos: [...grupos].sort(),
    formaEntrega: nombreEntrega(c.formaEntrega),
    ejemplares: String(c.ejemplares),
    activo: c.activo ? 'Activo' : 'Inactivo',
  } as Record<string, unknown>;
}

export async function crearContacto(datos: unknown, confirmado: boolean, usuarioId: number): Promise<ResultadoGuardar> {
  const v = validar(datos);
  if (!v.ok) return v;
  const d = v.d;
  const ver = veredicto(buscarParecidos(d, await comparables()), d.documento, confirmado);
  if (ver.tipo !== 'ok') return { ok: false, error: ver.mensaje, parecidos: await conFicha(ver.parecidos), pideConfirmacion: ver.tipo === 'confirmar' };
  if (d.codigo && (await db.contacto.findUnique({ where: { codigo: d.codigo } }))) return { ok: false, error: `El código ${d.codigo} ya lo usa otro contacto.` };
  const grupos = await gruposValidos(d.grupos);
  const productor = d.productorId ? await db.productor.findUnique({ where: { id: d.productorId } }) : null;
  if (d.productorId && !productor) return { ok: false, error: 'El productor elegido no existe.' };

  const c = await db.$transaction(async (tx) => {
    const codigo = d.codigo ?? (await proximoCodigo(tx));
    const nuevo = await tx.contacto.create({
      data: { ...columnas(d), codigo, creadoPorId: usuarioId, actualizadoPorId: usuarioId, grupos: { create: grupos.map((g) => ({ grupoId: g.id })) } },
    });
    await registrarCambio(tx, { usuarioId, entidad: 'contacto', entidadId: nuevo.id, accion: 'alta', detalle: [{ campo: 'Contacto', antes: null, despues: `${d.razonSocial} (código ${codigo})` }] });
    return nuevo;
  });
  return { ok: true, valor: { id: c.id } };
}

export async function modificarContacto(id: number, datos: unknown, usuarioId: number): Promise<ResultadoGuardar> {
  const antes = await db.contacto.findUnique({ where: { id }, include: { productor: true, grupos: { include: { grupo: true } } } });
  if (!antes) return { ok: false, error: 'El contacto no existe.' };
  const v = validar(datos);
  if (!v.ok) return v;
  const d = v.d;
  if (!d.codigo) d.codigo = antes.codigo;

  // Solo se revisan duplicados si cambió el nombre o el documento; y al editar solo frena el duplicado seguro.
  if (claveNombre(d.razonSocial) !== antes.claveNombre || documentoBase(d.documento) !== antes.documentoBase) {
    const seguros = buscarParecidos(d, await comparables(), id).filter((p) => p.seguro);
    if (seguros.length) return { ok: false, error: 'ESTE CONTACTO YA EXISTE. No se puede continuar. Ya hay otra ficha con ese documento o ese nombre: si son la misma, unilas desde "Revisar duplicados".', parecidos: await conFicha(seguros) };
  }
  if (d.codigo && d.codigo !== antes.codigo && (await db.contacto.findUnique({ where: { codigo: d.codigo } }))) return { ok: false, error: `El código ${d.codigo} ya lo usa otro contacto.` };
  const grupos = await gruposValidos(d.grupos);
  const productor = d.productorId ? await db.productor.findUnique({ where: { id: d.productorId } }) : null;
  if (d.productorId && !productor) return { ok: false, error: 'El productor elegido no existe.' };

  const cols = columnas(d);
  const detalle = compararCambios(
    legible(antes, antes.productor?.nombre ?? null, antes.grupos.map((g) => g.grupo.nombre)),
    legible({ ...antes, ...cols } as never, productor?.nombre ?? null, grupos.map((g) => g.nombre)),
    ETIQUETAS,
  );
  await db.$transaction(async (tx) => {
    await tx.contacto.update({ where: { id }, data: { ...cols, actualizadoPorId: usuarioId } });
    await tx.contactoGrupo.deleteMany({ where: { contactoId: id } });
    if (grupos.length) await tx.contactoGrupo.createMany({ data: grupos.map((g) => ({ contactoId: id, grupoId: g.id })) });
    await registrarCambio(tx, { usuarioId, entidad: 'contacto', entidadId: id, accion: 'modificacion', detalle });
  });
  return { ok: true, valor: { id } };
}

/** Motivo por el que no se puede eliminar, o null. Solo se eliminan fichas sin movimientos. */
export async function motivoNoEliminar(id: number): Promise<string | null> {
  const c = await db.contacto.findUnique({ where: { id }, select: { movimientosSisges: true } });
  if (!c) return 'El contacto no existe.';
  if (c.movimientosSisges > 0) return `No se puede eliminar: tiene ${c.movimientosSisges} órdenes en SisGes. Podés marcarlo como inactivo.`;
  const suscripciones = await db.suscripcion.count({ where: { contactoId: id } });
  if (suscripciones > 0) return `No se puede eliminar: tiene ${suscripciones === 1 ? 'una suscripción' : `${suscripciones} suscripciones`}. Podés marcarlo como inactivo.`;
  const ordenes = await db.ordenPublicidad.count({ where: { OR: [{ clienteId: id }, { agenciaId: id }] } });
  if (ordenes > 0) return `No se puede eliminar: tiene ${ordenes === 1 ? 'una orden de publicidad' : `${ordenes} órdenes de publicidad`}. Podés marcarlo como inactivo.`;
  // Etapa de Colppy: la cuenta corriente también impide eliminar.
  return null;
}

export async function eliminarContacto(id: number, usuarioId: number): Promise<Resultado> {
  const motivo = await motivoNoEliminar(id);
  if (motivo) return { ok: false, error: motivo };
  const c = await db.contacto.findUniqueOrThrow({ where: { id } });
  await db.$transaction(async (tx) => {
    await tx.contacto.delete({ where: { id } });
    await registrarCambio(tx, { usuarioId, entidad: 'contacto', entidadId: id, accion: 'baja', detalle: [{ campo: 'Contacto', antes: `${c.razonSocial} (código ${c.codigo ?? '—'})`, despues: 'eliminado' }] });
  });
  return { ok: true, valor: undefined };
}

const COMPLETABLES = ['codigo', 'tipoDocumento', 'documento', 'documentoBase', 'condicionIva', 'productorId', 'titular', 'prefijo', 'cargo', 'domicilio', 'codigoPostal', 'localidad', 'provincia', 'telefono', 'email', 'emailFactura', 'web', 'observaciones'] as const;

/**
 * Une dos fichas duplicadas: la que queda se lleva todo lo de la otra
 * (roles, grupos, datos que le falten y, en las etapas siguientes, OP, suscripciones y cuenta corriente).
 * La otra se elimina. Queda en el historial de la que queda.
 */
export async function unirContactos(conservarId: number, eliminarId: number, usuarioId: number): Promise<Resultado> {
  if (conservarId === eliminarId) return { ok: false, error: 'Elegí dos contactos distintos.' };
  const [k, x] = await Promise.all([
    db.contacto.findUnique({ where: { id: conservarId }, include: { grupos: true } }),
    db.contacto.findUnique({ where: { id: eliminarId }, include: { grupos: true } }),
  ]);
  if (!k || !x) return { ok: false, error: 'Alguno de los dos contactos ya no existe.' };

  const completar: Record<string, unknown> = {};
  for (const campo of COMPLETABLES) if ((k[campo] === null || k[campo] === '') && x[campo] !== null && x[campo] !== '') completar[campo] = x[campo];
  if (completar.codigo) delete completar.codigo; // el código de la eliminada se libera; no se mueve para no chocar
  const gruposNuevos = x.grupos.map((g) => g.grupoId).filter((g) => !k.grupos.some((kg) => kg.grupoId === g));

  await db.$transaction(async (tx) => {
    await tx.suscripcion.updateMany({ where: { contactoId: x.id }, data: { contactoId: k.id } });
    await tx.ordenPublicidad.updateMany({ where: { clienteId: x.id }, data: { clienteId: k.id } });
    await tx.ordenPublicidad.updateMany({ where: { agenciaId: x.id }, data: { agenciaId: k.id } });
    await tx.contacto.delete({ where: { id: x.id } });
    await tx.contacto.update({
      where: { id: k.id },
      data: {
        ...completar,
        roles: [...new Set([...k.roles, ...x.roles])],
        sisgesIdsCliente: [...new Set([...k.sisgesIdsCliente, ...x.sisgesIdsCliente])],
        movimientosSisges: k.movimientosSisges + x.movimientosSisges,
        activo: k.activo || x.activo,
        actualizadoPorId: usuarioId,
      },
    });
    if (gruposNuevos.length) await tx.contactoGrupo.createMany({ data: gruposNuevos.map((grupoId) => ({ contactoId: k.id, grupoId })) });
    const datos = Object.keys(completar).filter((c) => c !== 'documentoBase' && c !== 'tipoDocumento');
    await registrarCambio(tx, {
      usuarioId,
      entidad: 'contacto',
      entidadId: k.id,
      accion: 'union',
      detalle: [{ campo: 'Unión de duplicados', antes: `${x.razonSocial} (código ${x.codigo ?? '—'}, ${x.documento ?? 'sin documento'})`, despues: `ficha eliminada; se sumaron ${datos.length ? `datos (${datos.map((c) => ETIQUETAS[c as keyof typeof ETIQUETAS] ?? c).join(', ')}), ` : ''}roles y grupos` }],
    });
    await registrarCambio(tx, { usuarioId, entidad: 'contacto', entidadId: x.id, accion: 'baja', detalle: [{ campo: 'Contacto', antes: `${x.razonSocial} (código ${x.codigo ?? '—'})`, despues: `unido a ${k.razonSocial} (código ${k.codigo ?? '—'})` }] });
  });
  return { ok: true, valor: undefined };
}

export const POR_PAGINA = 50;

/**
 * Busca por razón social, código o documento. Si casi no hay coincidencias exactas,
 * suma los nombres parecidos ("Hormigon del sur" encuentra "Hormigones del Sur S.A.").
 */
export async function buscarContactos(f: { q?: string; rol?: string; grupoId?: number; activos?: boolean; pagina?: number }) {
  const q = (f.q ?? '').trim();
  const pagina = Math.max(1, f.pagina ?? 1);
  const filtro: Prisma.ContactoWhereInput = {
    ...(f.rol && ROLES.some((r) => r.valor === f.rol) ? { roles: { has: f.rol as never } } : {}),
    ...(f.grupoId ? { grupos: { some: { grupoId: f.grupoId } } } : {}),
    ...(f.activos ? { activo: true } : {}),
  };
  const clave = claveNombre(q);
  const nums = soloNumeros(q);
  const porTexto: Prisma.ContactoWhereInput[] = [];
  if (clave) porTexto.push({ AND: clave.split(' ').map((t) => ({ claveNombre: { contains: t } })) });
  if (q) porTexto.push({ codigo: q });
  if (nums.length >= 5) porTexto.push({ documento: { contains: nums } });
  const where: Prisma.ContactoWhereInput = q ? { AND: [filtro, { OR: porTexto.length ? porTexto : [{ id: -1 }] }] } : filtro;

  const seleccion = { id: true, codigo: true, razonSocial: true, tipoDocumento: true, documento: true, localidad: true, provincia: true, roles: true, activo: true, grupos: { select: { grupo: { select: { nombre: true } } } } } as const;
  const [total, filas] = await Promise.all([
    db.contacto.count({ where }),
    db.contacto.findMany({ where, select: seleccion, orderBy: { razonSocial: 'asc' }, skip: (pagina - 1) * POR_PAGINA, take: POR_PAGINA }),
  ]);

  let parecidos: typeof filas = [];
  if (clave && total < 5 && pagina === 1) {
    const todos = await db.contacto.findMany({ where: filtro, select: { id: true, razonSocial: true } });
    const ids = todos
      .filter((c) => !filas.some((x) => x.id === c.id))
      .map((c) => ({ id: c.id, s: similitudNombre(q, c.razonSocial) }))
      .filter((c) => c.s >= 0.7)
      .sort((a, b) => b.s - a.s)
      .slice(0, 10)
      .map((c) => c.id);
    if (ids.length) {
      const encontrados = await db.contacto.findMany({ where: { id: { in: ids } }, select: seleccion });
      parecidos = ids.map((i) => encontrados.find((e) => e.id === i)!);
    }
  }
  return { total, pagina, paginas: Math.max(1, Math.ceil(total / POR_PAGINA)), filas, parecidos };
}
