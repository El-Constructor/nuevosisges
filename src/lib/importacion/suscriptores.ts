import { similitudNombre, soloNumeros } from '../contactos/normalizar';
import { mapearIva } from './sisges';
import type { Fila } from './leer';

/** Un cliente de SisGes o de Colppy donde buscar el documento. idContacto solo para los de SisGes. */
export type CandidatoSisges = { idContacto: number | null; razonSocial: string; emails: string[]; documento: string | null; condicionIva?: ReturnType<typeof mapearIva> };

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

const mailsDe = (...textos: (string | undefined)[]) => textos.join(';').toLowerCase().split(/[;,\s]+/).filter((m) => m.includes('@'));

/**
 * Clientes del Excel que se descarga de Colppy (Clientes → exportar).
 * Columnas que usa: "Razón Social", "CUIT", "DNI", "Condición IVA", "Email", "Email de Contacto 1" y "Email de Contacto 2".
 */
export function candidatosColppy(filas: Fila[]): CandidatoSisges[] {
  const col = (f: Fila, ...nombres: string[]) => {
    for (const n of nombres) {
      const k = Object.keys(f).find((x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() === n);
      if (k && f[k]) return f[k];
    }
    return '';
  };
  return filas
    .map((f) => {
      const cuit = soloNumeros(col(f, 'cuit'));
      const dni = soloNumeros(col(f, 'dni'));
      return {
        idContacto: null,
        razonSocial: col(f, 'razon social', 'nombre fantasia'),
        emails: mailsDe(col(f, 'email'), col(f, 'email de contacto 1'), col(f, 'email de contacto 2')),
        documento: cuit.length === 11 ? cuit : dni.length >= 7 && dni.length <= 8 ? dni : null,
        condicionIva: mapearIva(col(f, 'condicion iva')),
      };
    })
    .filter((c) => c.razonSocial);
}
