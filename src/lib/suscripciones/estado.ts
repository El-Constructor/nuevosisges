/** Estado de una suscripción a una fecha. Se calcula; no se guarda (salvo la baja, que se confirma a mano). */
export type Estado = 'VIGENTE' | 'POR_VENCER' | 'EN_GRACIA' | 'PARA_DAR_DE_BAJA' | 'BAJA';

export const ESTADOS: { valor: Estado; nombre: string; ayuda: string }[] = [
  { valor: 'POR_VENCER', nombre: 'Por vencer', ayuda: 'Vence en los próximos 30 días: llamar (transferencia) o controlar el cobro (débito).' },
  { valor: 'VIGENTE', nombre: 'Vigente', ayuda: '' },
  { valor: 'EN_GRACIA', nombre: 'En gracia', ayuda: 'Venció hace menos de un mes: sigue recibiendo.' },
  { valor: 'PARA_DAR_DE_BAJA', nombre: 'Para dar de baja', ayuda: 'Venció hace más de un mes: confirmar la baja.' },
  { valor: 'BAJA', nombre: 'Baja', ayuda: '' },
];

const dia = (d: Date | string) => (typeof d === 'string' ? d : d.toISOString()).slice(0, 10);

function sumarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

export function estadoSuscripcion(s: { vencimiento: Date | string; baja: Date | string | null }, hoy: string): Estado {
  if (s.baja) return 'BAJA';
  const v = dia(s.vencimiento);
  if (v >= hoy) return v <= sumarDias(hoy, 30) ? 'POR_VENCER' : 'VIGENTE';
  return hoy <= sumarMeses(v, 1) ? 'EN_GRACIA' : 'PARA_DAR_DE_BAJA';
}

export function sumarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export { sumarMeses };

/** Hoy en Argentina, AAAA-MM-DD. */
export const hoyArgentina = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
