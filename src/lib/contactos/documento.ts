import { soloNumeros } from './normalizar';

export type TipoDoc = 'CUIT' | 'CUIL' | 'DNI';
export type Rol = 'PUBLICIDAD' | 'SUSCRIPTOR' | 'AGENCIA';

/** Valida CUIT o CUIL con el dígito verificador. */
export function errorCuit(valor: string, nombre: 'CUIT' | 'CUIL' = 'CUIT'): string | null {
  const d = soloNumeros(valor);
  if (d.length !== 11) return `El ${nombre} tiene que tener 11 números (ahora tiene ${d.length}).`;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(d[i]), 0);
  let dv = 11 - (suma % 11);
  if (dv === 11) dv = 0;
  if (dv === 10 || dv !== Number(d[10])) return `El ${nombre} no es válido: revisá los números (el dígito verificador no coincide).`;
  return null;
}

/**
 * Reglas del documento según para qué se usa el contacto:
 * anunciantes y agencias, CUIT; suscriptores, CUIT, CUIL o DNI; prospectos y demás, opcional.
 */
export function errorDocumento(tipo: TipoDoc | null, valor: string | null, roles: Rol[]): string | null {
  const d = soloNumeros(valor);
  const anunciante = roles.includes('PUBLICIDAD') || roles.includes('AGENCIA');
  const obligatorio = anunciante || roles.includes('SUSCRIPTOR');
  if (anunciante && d && tipo !== 'CUIT') return 'Los anunciantes y las agencias necesitan CUIT.';
  if (!d) return obligatorio ? (anunciante ? 'El CUIT es obligatorio para anunciantes y agencias.' : 'El documento es obligatorio para suscriptores: CUIT, CUIL o DNI.') : null;
  if (!tipo) return 'Elegí el tipo de documento.';
  if (tipo === 'DNI') return d.length === 7 || d.length === 8 ? null : `El DNI tiene que tener 7 u 8 números (ahora tiene ${d.length}).`;
  return errorCuit(d, tipo);
}

export function formatoDocumento(tipo: TipoDoc | null, valor: string | null): string {
  const d = soloNumeros(valor);
  if (!d) return '';
  if (tipo === 'DNI') return Number(d).toLocaleString('es-AR');
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : d;
}
