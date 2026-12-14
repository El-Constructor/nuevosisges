import { similitudNombre, soloNumeros } from '../contactos/normalizar';
import type { Fila } from './leer';

export type CandidatoSisges = { idContacto: number; razonSocial: string; emails: string[]; documento: string | null };

/** Arma la lista de contactos de SisGes con su CUIT (del registro de CLIENTES más reciente que lo tenga). */
export function candidatosSisges(contactos: Fila[], clientes: Fila[]): CandidatoSisges[] {
  const cuitPor = new Map<number, { doc: string; fecha: string }>();
  for (const c of clientes) {
    const id = Number(c.id);
    const doc = soloNumeros(c.cuit);
    if (!id || doc.length < 7) continue;
    const fecha = c.modificacion || c.alta || '';
    const actual = cuitPor.get(id);
    if (!actual || fecha > actual.fecha) cuitPor.set(id, { doc, fecha });
  }
  return contactos
    .filter((c) => Number(c.id) && c.razon_social)
    .map((c) => ({
      idContacto: Number(c.id),
      razonSocial: c.razon_social,
      emails: [c.email, c.email_factura].join(';').toLowerCase().split(/[;,\s]+/).filter((m) => m.includes('@')),
      documento: cuitPor.get(Number(c.id))?.doc ?? null,
    }));
}

export type Coincidencia = { candidato: CandidatoSisges; por: 'mail' | 'nombre'; similitud: number } | null;

/**
 * Busca al suscriptor en SisGes: primero por mail (si coincide uno solo), después por nombre
 * (muy parecido y claramente mejor que el segundo). Si hay dudas, no elige ninguno.
 */
export function buscarEnSisges(nombre: string, emails: string[], candidatos: CandidatoSisges[]): Coincidencia {
  const mails = emails.map((m) => m.toLowerCase());
  const porMail = candidatos.filter((c) => c.emails.some((m) => mails.includes(m)));
  if (porMail.length === 1) return { candidato: porMail[0], por: 'mail', similitud: similitudNombre(nombre, porMail[0].razonSocial) };
  const pool = porMail.length > 1 ? porMail : candidatos;
  let mejor: CandidatoSisges | null = null;
  let s1 = 0;
  let s2 = 0;
  for (const c of pool) {
    const s = similitudNombre(nombre, c.razonSocial);
    if (s > s1) { s2 = s1; s1 = s; mejor = c; } else if (s > s2) s2 = s;
  }
  if (mejor && s1 >= 0.9 && s1 - s2 >= 0.03) return { candidato: mejor, por: 'nombre', similitud: s1 };
  return null;
}
