export const pesos = (n: number | null) => (n == null ? 'A consultar' : `$ ${Math.round(n).toLocaleString('es-AR')}`);
export const fecha = (d: Date | string) => (typeof d === 'string' ? d : d.toISOString().slice(0, 10)).split('-').reverse().join('/');
export const CONDICION: Record<string, string> = { CONTADO: 'Contado', CUOTAS: 'Cuotas', CONTRAPUBLICACION: 'Contrapublicación', SIN_CARGO: 'Sin cargo' };
export const TIPO_AVISO: Record<string, string> = { COMUN: 'Común', DESTACADO: 'Destacado', AGRUPADOS: 'Agrupados', INFORMES: 'Informes', ONLINE: 'Online' };
export const PRODUCTO: Record<string, string> = { EL_CONSTRUCTOR: 'El Constructor', AREA_URBANA: 'Área Urbana', ONLINE: 'Online' };
export function nombreAviso(a: { cantidad: number; paginasInsert: number | null; medida: { nombre: string; porModulo: boolean; producto: string; unidad: string | null } }) {
  let s = a.medida.nombre;
  if (a.medida.porModulo) s += ` · ${a.cantidad} mód.`;
  if (a.medida.producto === 'ONLINE') s += ` · ${a.cantidad} ${a.medida.unidad ?? ''}`;
  if (a.paginasInsert) s += ` · ${a.paginasInsert} págs.`;
  return s;
}
/** Número con coma decimal: 0,81. */
export const numero = (n: number, decimales = 2) => n.toLocaleString('es-AR', { maximumFractionDigits: decimales });
