/** Reglas de precio de un aviso. Funciones puras: se usan igual en la pantalla y en el servidor. */

export const IVA_PUBLICIDAD = 10.5;
/** Tope de descuento sobre la lista vigente. Gerencia (permiso "sintope") no tiene tope. */
export const TOPE_DESCUENTO = 15;
/** El Constructor: una página tiene 32 módulos de 6 × 4 cm. */
export const MODULOS_POR_PAGINA = 32;
/** Banners rotativos: hasta 3 anunciantes por mes en el mismo espacio. */
export const MAX_ROTATIVOS = 3;

export type ProductoAviso = 'EL_CONSTRUCTOR' | 'AREA_URBANA' | 'ONLINE';
export type MedidaCalculo = { producto: ProductoAviso; nombre: string; porModulo: boolean; modulos: number; fraccion: number; insert: boolean; unico: boolean; grupoCupo: string | null; fijo: boolean; rotativo: boolean };
export type PrecioLista = { precio: number | null; precioImpar: number | null };

export type DatosAviso = { lado?: 'PAR' | 'IMPAR' | null; cantidad?: number; paginasInsert?: number | null; descuento?: number | null; precioFinal?: number | null };
export type AvisoCalculado = { lista: number | null; descuento: number; precio: number; modulos: number; paginas: number; lado: 'PAR' | 'IMPAR' | null; cantidad: number; paginasInsert: number | null };

const redondear2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Calcula precio de lista, descuento, precio final y lo que ocupa.
 * Se puede indicar el descuento (%) o el precio final; el otro se calcula.
 */
export function calcularAviso(m: MedidaCalculo, p: PrecioLista, d: DatosAviso): AvisoCalculado {
  const tieneLados = p.precioImpar != null;
  const lado = tieneLados ? (d.lado === 'IMPAR' ? 'IMPAR' : 'PAR') : null;
  const unitario = lado === 'IMPAR' ? p.precioImpar : p.precio;
  const cantidad = Math.max(1, Math.floor(Number(d.cantidad) || 1));
  let lista: number | null = null;
  let modulos = 0;
  let paginas = 0;
  let paginasInsert: number | null = null;

  if (m.producto === 'ONLINE') {
    lista = unitario == null ? null : unitario * cantidad;
  } else if (m.producto === 'EL_CONSTRUCTOR') {
    modulos = m.porModulo ? cantidad : m.modulos;
    lista = unitario == null ? null : m.porModulo ? unitario * cantidad : unitario;
    paginas = modulos / MODULOS_POR_PAGINA;
  } else if (m.insert) {
    // Insert de Área Urbana: hasta 4 páginas al precio de lista; +20 % cada 2 páginas extra.
    paginasInsert = Math.max(4, Math.ceil((Number(d.paginasInsert) || 4) / 2) * 2);
    lista = unitario == null ? null : unitario * (1 + 0.2 * ((paginasInsert - 4) / 2));
  } else {
    lista = unitario;
    paginas = m.fraccion;
  }

  let descuento = 0;
  let precio: number;
  if (lista == null) {
    precio = Math.max(0, Math.round(Number(d.precioFinal) || 0));
  } else if (d.precioFinal != null && d.precioFinal !== ('' as never)) {
    precio = Math.max(0, Math.round(Number(d.precioFinal)));
    descuento = lista ? redondear2((1 - precio / lista) * 100) : 0;
  } else {
    descuento = redondear2(Math.max(0, Number(d.descuento) || 0));
    precio = Math.round(lista * (1 - descuento / 100));
  }
  return { lista: lista == null ? null : Math.round(lista), descuento, precio, modulos, paginas: Math.round(paginas * 1000) / 1000, lado, cantidad, paginasInsert };
}

/** Errores de precio. sinCargo: la OP no se factura, el precio no importa. */
export function errorDePrecio(a: AvisoCalculado, opciones: { sinTope: boolean; sinCargo: boolean }): string | null {
  if (opciones.sinCargo) return null;
  if (a.lista == null) return a.precio > 0 ? null : 'Este espacio no tiene precio de lista: escribí el precio acordado.';
  if (a.precio > a.lista) return 'El precio no puede superar el de lista.';
  if (!opciones.sinTope && a.descuento > TOPE_DESCUENTO + 0.001) {
    const minimo = Math.ceil(a.lista * (1 - TOPE_DESCUENTO / 100));
    return `El descuento máximo es ${TOPE_DESCUENTO} % sobre la lista vigente. Precio mínimo: $ ${minimo.toLocaleString('es-AR')}.`;
  }
  return null;
}

/** Meses (AAAA-MM) que cubre un aviso online desde su período. */
export function mesesCubiertos(periodo: string, cantidad: number): string[] {
  const [a, m] = periodo.split('-').map(Number);
  return Array.from({ length: Math.max(1, cantidad) }, (_, k) => {
    const d = new Date(Date.UTC(a, m - 1 + k, 1));
    return d.toISOString().slice(0, 7);
  });
}

export type OcupacionOnline = { grupoCupo: string; fijo: boolean; rotativo: boolean; periodo: string; cantidad: number; quien: string };

/** Banner fijo: exclusivo en su espacio y mes. Rotativo: hasta 3, y no si el espacio está vendido como fijo. */
export function errorDeCupo(m: { grupoCupo: string | null; fijo: boolean; rotativo: boolean }, periodo: string, cantidad: number, ocupados: OcupacionOnline[]): string | null {
  if (!m.grupoCupo) return null;
  for (const mes of mesesCubiertos(periodo, cantidad)) {
    const delMes = ocupados.filter((o) => o.grupoCupo === m.grupoCupo && mesesCubiertos(o.periodo, o.cantidad).includes(mes));
    const fijo = delMes.find((o) => o.fijo);
    const rotativos = delMes.filter((o) => o.rotativo).length;
    const nombreMes = new Date(`${mes}-15T12:00:00Z`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    if (m.fijo && fijo) return `Sin lugar en ${nombreMes}: ya hay un fijo (${fijo.quien}). El fijo es exclusivo.`;
    if (m.fijo && rotativos) return `Sin lugar en ${nombreMes}: hay ${rotativos} rotativo${rotativos > 1 ? 's' : ''}. El fijo es exclusivo.`;
    if (m.rotativo && fijo) return `Sin lugar en ${nombreMes}: el espacio está vendido como fijo (${fijo.quien}).`;
    if (m.rotativo && rotativos >= MAX_ROTATIVOS) return `Sin lugar en ${nombreMes}: ya hay ${MAX_ROTATIVOS} anunciantes rotando, que es el máximo.`;
  }
  return null;
}

export const importeConIva = (neto: number) => Math.round(neto * (1 + IVA_PUBLICIDAD / 100) * 100) / 100;

/** Lista de precios que corresponde: Quincenal o Especiales según la edición; Área Urbana; Online. */
export function claveLista(producto: ProductoAviso, tipoEdicion?: string | null): string {
  if (producto === 'ONLINE') return 'online';
  if (producto === 'AREA_URBANA') return 'area-urbana';
  return tipoEdicion === 'ESPECIAL' ? 'especiales' : 'quincenal';
}
