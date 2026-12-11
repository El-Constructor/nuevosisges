import 'server-only';
import { db } from '@/lib/db';
import type { Valores } from './acciones';
import { formatoDocumento, type TipoDoc } from '@/lib/contactos/documento';

export async function opcionesFicha() {
  const [productores, grupos] = await Promise.all([
    db.productor.findMany({ where: { activo: true }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } }),
    db.grupo.findMany({ orderBy: [{ fijo: 'desc' }, { nombre: 'asc' }], select: { id: true, nombre: true, fijo: true } }),
  ]);
  return { productores, grupos };
}

type ContactoCompleto = NonNullable<Awaited<ReturnType<typeof contactoParaFicha>>>;

export async function contactoParaFicha(id: number) {
  return db.contacto.findUnique({
    where: { id },
    include: { productor: true, grupos: { include: { grupo: true } }, creadoPor: { select: { login: true } }, actualizadoPor: { select: { login: true } } },
  });
}

/** Ficha de la base → valores del formulario. */
export function aValores(c: ContactoCompleto): Valores {
  const s = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  return {
    razonSocial: c.razonSocial, codigo: s(c.codigo), tipoDocumento: s(c.tipoDocumento) || 'CUIT', documento: formatoDocumento(c.tipoDocumento as TipoDoc, c.documento),
    condicionIva: s(c.condicionIva), productorId: s(c.productorId), domicilio: s(c.domicilio), codigoPostal: s(c.codigoPostal), localidad: s(c.localidad), provincia: s(c.provincia),
    telefono: s(c.telefono), titular: s(c.titular), prefijo: s(c.prefijo), cargo: s(c.cargo), email: s(c.email), emailFactura: s(c.emailFactura), web: s(c.web),
    observaciones: s(c.observaciones), ejemplares: s(c.ejemplares), formaEntrega: c.formaEntrega, activo: c.activo ? 'on' : 'off',
    roles: c.roles, grupos: c.grupos.map((g) => String(g.grupoId)),
  };
}

export const fechaHora = (d: Date) => d.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23', dateStyle: 'short', timeStyle: 'short' });
