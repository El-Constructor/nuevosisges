/** Planes vigentes (precios finales, exentos de IVA). Área Urbana aumenta en enero de 2027. */
export const PLANES_INICIALES = [
  { clave: 'combo-mensual', nombre: 'Combo Full Mensual', producto: 'EL_CONSTRUCTOR', meses: 1, digital: true, seVende: true, precios: [{ desde: '2026-01-01', precio: 30000 }] },
  { clave: 'combo-semestral', nombre: 'Combo Full Semestral', producto: 'EL_CONSTRUCTOR', meses: 6, digital: true, seVende: true, precios: [{ desde: '2026-01-01', precio: 143000 }] },
  { clave: 'combo-anual', nombre: 'Combo Full Anual', producto: 'EL_CONSTRUCTOR', meses: 12, digital: true, seVende: true, precios: [{ desde: '2026-01-01', precio: 240000 }] },
  { clave: 'periodico-anual', nombre: 'Periódico Anual', producto: 'EL_CONSTRUCTOR', meses: 12, digital: false, seVende: true, precios: [{ desde: '2026-01-01', precio: 93600 }] },
  { clave: 'periodico-bianual', nombre: 'Periódico Bianual (ya no se vende)', producto: 'EL_CONSTRUCTOR', meses: 24, digital: false, seVende: false, renuevaComo: 'periodico-anual', precios: [] },
  { clave: 'au-anual', nombre: 'Área Urbana Anual', producto: 'AREA_URBANA', meses: 12, digital: false, seVende: true, precios: [{ desde: '2026-01-01', precio: 60000 }, { desde: '2027-01-01', precio: 75000 }] },
  { clave: 'au-suelto', nombre: 'Área Urbana · ejemplar suelto', producto: 'AREA_URBANA', meses: 0, digital: false, seVende: true, precios: [{ desde: '2026-01-01', precio: 18000 }] },
] as const;

/** Reconoce el plan escrito a mano en la planilla ("COMBO FULL ANUAL", "ELCO BIANUAL", "combo semestral"…). */
export function planDeTexto(texto: string): string | null {
  const t = texto.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/BIA[NB]UAL/.test(t)) return 'periodico-bianual';
  if (t.includes('MENSUAL')) return 'combo-mensual';
  if (t.includes('SEMESTRAL')) return 'combo-semestral';
  if (t.includes('AREA URBANA') || t.includes('AREAURBANA')) return 'au-anual';
  if (t.includes('COMBO') && t.includes('ANUAL')) return 'combo-anual';
  if (t.includes('ANUAL')) return 'periodico-anual'; // "ELCO ANUAL"
  return null;
}
