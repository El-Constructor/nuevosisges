/**
 * Carga inicial de publicidad: medidas, listas de precios (media kit 2026, tarifario online julio 2026),
 * ediciones de diciembre de 2026 y 2027 (calendario 2027) y feriados. Se usa solo en el seed.
 */
type M = { clave: string; nombre: string; tipoAviso: 'COMUN' | 'DESTACADO' | 'AGRUPADOS' | 'INFORMES' | 'ONLINE'; descripcion?: string; modulos?: number; porModulo?: boolean; fraccion?: number; insert?: boolean; unico?: boolean; frecuencia?: string; unidad?: string; grupoCupo?: string; fijo?: boolean; rotativo?: boolean };

export const MEDIDAS: Record<'EL_CONSTRUCTOR' | 'AREA_URBANA' | 'ONLINE', M[]> = {
  EL_CONSTRUCTOR: [
    { clave: '1p', nombre: '1 página', tipoAviso: 'COMUN', modulos: 32, descripcion: '25,2 × 34,8 cm' },
    { clave: 'mam', nombre: '½ página americana', tipoAviso: 'COMUN', modulos: 18, descripcion: '18,8 × 26 cm' },
    { clave: 'mh', nombre: '½ página horizontal', tipoAviso: 'COMUN', modulos: 16, descripcion: '25,2 × 17,2 cm' },
    { clave: 'mv', nombre: '½ página vertical', tipoAviso: 'COMUN', modulos: 16, descripcion: '12,4 × 34,8 cm' },
    { clave: 'pie', nombre: 'Pie de página', tipoAviso: 'COMUN', modulos: 8, descripcion: '25,2 × 8,4 cm' },
    { clave: 'cu', nombre: '¼ de página', tipoAviso: 'COMUN', modulos: 8, descripcion: '12,4 × 17,2 cm' },
    { clave: 'oc', nombre: '⅛ de página', tipoAviso: 'COMUN', modulos: 4, descripcion: '12,4 × 8,4 cm' },
    { clave: 'm64', nombre: 'Módulo 6 × 4 cm', tipoAviso: 'COMUN', modulos: 1, porModulo: true, descripcion: 'precio por módulo' },
    { clave: 'dc', nombre: 'Doble central', tipoAviso: 'DESTACADO', modulos: 64, unico: true, descripcion: '53 × 34,8 cm' },
    { clave: 'tapa', nombre: 'Tapa (pie)', tipoAviso: 'DESTACADO', modulos: 4, unico: true, descripcion: 'pie 25,2 × 6 cm' },
    { clave: 'p2', nombre: 'Página 2 (pie)', tipoAviso: 'DESTACADO', modulos: 8, unico: true, descripcion: 'pie 25,2 × 8,4 cm' },
    { clave: 'p3', nombre: 'Página 3', tipoAviso: 'DESTACADO', modulos: 32, unico: true, descripcion: 'página completa' },
    { clave: 'p5', nombre: 'Página 5', tipoAviso: 'DESTACADO', modulos: 32, unico: true, descripcion: 'página completa' },
    { clave: 'p7', nombre: 'Página 7', tipoAviso: 'DESTACADO', modulos: 32, unico: true, descripcion: 'página completa' },
    { clave: 'rcon', nombre: 'Retiración de contratapa', tipoAviso: 'DESTACADO', modulos: 32, unico: true, descripcion: 'página completa' },
    { clave: 'con', nombre: 'Contratapa', tipoAviso: 'DESTACADO', modulos: 32, unico: true, descripcion: 'página completa' },
    { clave: 'ins', nombre: 'Insert / desplegable', tipoAviso: 'DESTACADO', descripcion: 'precio a consultar' },
    { clave: 'dir', nombre: 'Agrupados', tipoAviso: 'AGRUPADOS', modulos: 1, porModulo: true, descripcion: 'por módulo 6 × 4 (ex Directorio)' },
    { clave: 'scv', nombre: 'Sección Costos viales', tipoAviso: 'INFORMES', modulos: 1, porModulo: true, descripcion: 'por módulo 6 × 4' },
    { clave: 'sco', nombre: 'Sección Costos de obra', tipoAviso: 'INFORMES', modulos: 1, porModulo: true, descripcion: 'por módulo 6 × 4' },
    { clave: 'smq', nombre: 'Sección Maquinarias', tipoAviso: 'INFORMES', modulos: 1, porModulo: true, descripcion: 'por módulo 6 × 4' },
    { clave: 'sar', nombre: 'Sección Áridos y Canteras', tipoAviso: 'INFORMES', modulos: 1, porModulo: true, descripcion: 'por módulo 6 × 4' },
    { clave: 'inf', nombre: 'Informes especiales', tipoAviso: 'INFORMES', modulos: 1, porModulo: true, descripcion: 'por módulo 6 × 4' },
  ],
  AREA_URBANA: [
    { clave: '1p', nombre: '1 página al corte', tipoAviso: 'COMUN', fraccion: 1, descripcion: '24 × 34 cm' },
    { clave: 'mam', nombre: '½ página americana', tipoAviso: 'COMUN', fraccion: 0.5, descripcion: '16 × 23,5 cm' },
    { clave: 'mh', nombre: '½ página horizontal', tipoAviso: 'COMUN', fraccion: 0.5, descripcion: '21,5 × 15,5 cm' },
    { clave: 'mv', nombre: '½ página vertical', tipoAviso: 'COMUN', fraccion: 0.5, descripcion: '10,5 × 31,5 cm' },
    { clave: 'cu', nombre: '¼ de página', tipoAviso: 'COMUN', fraccion: 0.25, descripcion: '10,5 × 15,5 cm' },
    { clave: 'oc', nombre: '⅛ de página', tipoAviso: 'COMUN', fraccion: 0.125, descripcion: '10,5 × 7,5 cm' },
    { clave: 'dp', nombre: 'Doble página al corte', tipoAviso: 'DESTACADO', fraccion: 2, unico: true, descripcion: '48 × 34 cm' },
    { clave: 'con', nombre: 'Contratapa', tipoAviso: 'DESTACADO', fraccion: 1, unico: true, descripcion: 'página completa' },
    { clave: 'p3', nombre: 'Página 3', tipoAviso: 'DESTACADO', fraccion: 1, unico: true, descripcion: 'página completa' },
    { clave: 'p5', nombre: 'Página 5', tipoAviso: 'DESTACADO', fraccion: 1, unico: true, descripcion: 'página completa' },
    { clave: 'p7', nombre: 'Página 7', tipoAviso: 'DESTACADO', fraccion: 1, unico: true, descripcion: 'página completa' },
    { clave: 'ret', nombre: 'Retiraciones', tipoAviso: 'DESTACADO', fraccion: 1, descripcion: 'página completa' },
    { clave: 'ins', nombre: 'Insert hasta 4 páginas', tipoAviso: 'DESTACADO', insert: true, descripcion: '+20 % cada 2 páginas extra' },
  ],
  ONLINE: [
    { clave: 'bhs', nombre: 'Banner home superior 728 × 90 · fijo', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'bhs', fijo: true },
    { clave: 'bhhf', nombre: 'Banner home horizontal 728 × 90 · fijo', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'bhh', fijo: true },
    { clave: 'bhhr', nombre: 'Banner home horizontal 728 × 90 · rotativo', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'bhh', rotativo: true },
    { clave: 'bhlf', nombre: 'Banner home lateral 300 × 250 · fijo', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'bhl', fijo: true },
    { clave: 'bhlr', nombre: 'Banner home lateral 300 × 250 · rotativo', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'bhl', rotativo: true },
    { clave: 'pes', nombre: 'Patrocinio exclusivo de sección', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'pes', fijo: true },
    { clave: 'bnae', nombre: 'Banner en notas ampliadas · exclusivo', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'bna', fijo: true },
    { clave: 'bna', nombre: 'Banner en notas ampliadas', tipoAviso: 'ONLINE', frecuencia: 'Mensual', unidad: 'meses', grupoCupo: 'bna', rotativo: true },
    { clave: 'nd', nombre: 'Nota destacada', tipoAviso: 'ONLINE', frecuencia: 'Semanal', unidad: 'semanas' },
    { clave: 'em', nombre: 'Email marketing · 30.000 contactos', tipoAviso: 'ONLINE', frecuencia: 'Por envío', unidad: 'envíos' },
    { clave: 'snl', nombre: 'Sponsor newsletter SPOT', tipoAviso: 'ONLINE', frecuencia: 'Por envío', unidad: 'envíos' },
    { clave: 'snlic', nombre: 'Sponsor newsletter licitaciones', tipoAviso: 'ONLINE', frecuencia: 'Semanal', unidad: 'semanas' },
    { clave: 'li', nombre: 'LinkedIn post', tipoAviso: 'ONLINE', frecuencia: 'Diaria', unidad: 'días' },
    { clave: 'igh', nombre: 'Instagram historia', tipoAviso: 'ONLINE', frecuencia: 'Diaria', unidad: 'días' },
    { clave: 'igf', nombre: 'Instagram feed', tipoAviso: 'ONLINE', frecuencia: 'Diaria', unidad: 'días' },
    { clave: 'fb', nombre: 'Facebook post', tipoAviso: 'ONLINE', frecuencia: 'Diaria', unidad: 'días' },
  ],
};

type P = number | null | [number, number];
export const LISTAS: { clave: string; nombre: string; nota: string; producto: keyof typeof MEDIDAS; desde: string; precios: Record<string, P> }[] = [
  {
    clave: 'quincenal', nombre: 'Quincenal', nota: 'El Constructor, ediciones quincenales', producto: 'EL_CONSTRUCTOR', desde: '2026-07-01',
    precios: { '1p': [1617000, 2023000], mam: [1260000, 1582000], mh: [1050000, 1316000], mv: [1050000, 1316000], pie: [980000, 1225000], cu: [686000, 854000], oc: [441000, 553000], m64: 140000, dc: 4368000, tapa: 1001000, p2: 1113000, p3: 2695000, p5: 2450000, p7: 2226000, rcon: 2023000, con: 2226000, dir: 56000, scv: 119000, sco: 119000, smq: 119000, sar: 119000, inf: 126000 },
  },
  {
    clave: 'especiales', nombre: 'Especiales', nota: 'Minería, Camino, Construcción y Anuario', producto: 'EL_CONSTRUCTOR', desde: '2026-07-01',
    precios: { '1p': [1918000, 2394000], mam: [1498000, 1869000], mh: [1246000, 1554000], mv: [1246000, 1554000], pie: [1176000, 1463000], cu: [812000, 1015000], oc: [525000, 658000], m64: 165200, tapa: 5278000, p3: 3192000, p5: 2898000, p7: 2639000, rcon: 3353000, con: 4018000, dir: 140000, ins: null },
  },
  {
    clave: 'area-urbana', nombre: 'Área Urbana', nota: 'Revista bimestral', producto: 'AREA_URBANA', desde: '2026-04-01',
    precios: { '1p': 1820000, mam: 1313000, mh: 1092000, mv: 1092000, cu: 663000, oc: 390000, dp: 3640000, con: 2457000, p3: 2424500, p5: 2197000, p7: 2002000, ret: 2002000, ins: 3640000 },
  },
  {
    clave: 'online', nombre: 'Online', nota: 'Sitio web, newsletter y redes', producto: 'ONLINE', desde: '2026-07-01',
    precios: { bhs: 2940000, bhhf: 2520000, bhhr: 1008000, bhlf: 1680000, bhlr: 672000, pes: 1680000, bnae: 1680000, bna: 504000, nd: 504000, em: 1176000, snl: 672000, snlic: 504000, li: 336000, igh: 252000, igf: 168000, fb: 168000 },
  },
];

type E = { producto: 'EL_CONSTRUCTOR' | 'AREA_URBANA'; tipo: 'QUINCENAL' | 'ESPECIAL' | 'AREA_URBANA'; nombre: string; anio: number; numero?: number; fecha: string; cierre: string; armado?: [string, string]; aConfirmar?: boolean; cp: number; sp: number };

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** 24 quincenales 2027, los lunes. 1.ª del mes: Maquinarias; 2.ª: Áridos y Canteras. Cierre el viernes, armado lunes a miércoles. */
const Q27: [string, string, [string, string]][] = [
  ['2027-01-11', '2027-01-01', ['2027-01-04', '2027-01-06']], ['2027-01-25', '2027-01-15', ['2027-01-18', '2027-01-20']],
  ['2027-02-08', '2027-01-29', ['2027-02-01', '2027-02-03']], ['2027-02-22', '2027-02-12', ['2027-02-15', '2027-02-17']],
  ['2027-03-08', '2027-02-26', ['2027-03-01', '2027-03-03']], ['2027-03-22', '2027-03-12', ['2027-03-15', '2027-03-17']],
  ['2027-04-05', '2027-03-26', ['2027-03-29', '2027-03-31']], ['2027-04-19', '2027-04-09', ['2027-04-12', '2027-04-14']],
  ['2027-05-10', '2027-04-30', ['2027-05-03', '2027-05-05']], ['2027-05-24', '2027-05-14', ['2027-05-17', '2027-05-19']],
  ['2027-06-07', '2027-05-28', ['2027-05-31', '2027-06-02']], ['2027-06-21', '2027-06-11', ['2027-06-14', '2027-06-16']],
  ['2027-07-05', '2027-06-25', ['2027-06-28', '2027-06-30']], ['2027-07-19', '2027-07-09', ['2027-07-12', '2027-07-14']],
  ['2027-08-09', '2027-07-30', ['2027-08-02', '2027-08-04']], ['2027-08-23', '2027-08-13', ['2027-08-16', '2027-08-18']],
  ['2027-09-06', '2027-08-27', ['2027-08-30', '2027-09-01']], ['2027-09-20', '2027-09-10', ['2027-09-13', '2027-09-15']],
  ['2027-10-04', '2027-09-24', ['2027-09-27', '2027-09-29']], ['2027-10-18', '2027-10-08', ['2027-10-11', '2027-10-13']],
  ['2027-11-01', '2027-10-22', ['2027-10-25', '2027-10-27']], ['2027-11-15', '2027-11-05', ['2027-11-08', '2027-11-10']],
  ['2027-12-06', '2027-11-26', ['2027-12-01', '2027-12-01']], ['2027-12-20', '2027-12-10', ['2027-12-13', '2027-12-15']],
];

export const EDICIONES: E[] = [
  { producto: 'EL_CONSTRUCTOR', tipo: 'ESPECIAL', nombre: 'Anuario 2026', anio: 126, numero: 5328, fecha: '2026-12-18', cierre: '2026-12-08', cp: 100, sp: 4 },
  { producto: 'EL_CONSTRUCTOR', tipo: 'QUINCENAL', nombre: 'Infraestructura – Áridos y Canteras / Costos viales', anio: 126, numero: 5329, fecha: '2026-12-21', cierre: '2026-12-11', cp: 36, sp: 4 },
  ...Q27.map(([fecha, cierre, armado], i): E => {
    const mes = MESES[Number(fecha.slice(5, 7)) - 1];
    const primera = i % 2 === 0;
    return {
      producto: 'EL_CONSTRUCTOR', tipo: 'QUINCENAL', anio: 127, fecha, cierre, armado, cp: 36, sp: 4,
      nombre: primera ? `Maquinarias (1.ª de ${mes}) · Municipios – Maquinarias / Costos de obra` : `Áridos y Canteras (2.ª de ${mes}) · Infraestructura – Áridos y Canteras / Costos viales`,
    };
  }),
  // Especiales 2027: el cierre está confirmado; la fecha de aparición, a confirmar.
  { producto: 'EL_CONSTRUCTOR', tipo: 'ESPECIAL', nombre: 'Día de la Minería 2027', anio: 127, fecha: '2027-05-03', cierre: '2027-04-16', armado: ['2027-04-26', '2027-04-29'], aConfirmar: true, cp: 48, sp: 4 },
  { producto: 'EL_CONSTRUCTOR', tipo: 'ESPECIAL', nombre: 'Día del Camino 2027', anio: 127, fecha: '2027-09-27', cierre: '2027-09-03', armado: ['2027-09-20', '2027-09-23'], aConfirmar: true, cp: 48, sp: 4 },
  { producto: 'EL_CONSTRUCTOR', tipo: 'ESPECIAL', nombre: 'Día de la Construcción 2027', anio: 127, fecha: '2027-11-08', cierre: '2027-10-15', armado: ['2027-11-01', '2027-11-04'], aConfirmar: true, cp: 48, sp: 4 },
  { producto: 'EL_CONSTRUCTOR', tipo: 'ESPECIAL', nombre: 'Anuario 2027', anio: 127, fecha: '2027-12-13', cierre: '2027-11-19', armado: ['2027-12-06', '2027-12-09'], aConfirmar: true, cp: 100, sp: 4 },
  { producto: 'AREA_URBANA', tipo: 'AREA_URBANA', nombre: 'AU 111 · marzo 2027', anio: 23, numero: 111, fecha: '2027-03-05', cierre: '2027-02-05', armado: ['2027-02-22', '2027-02-25'], cp: 60, sp: 0 },
  { producto: 'AREA_URBANA', tipo: 'AREA_URBANA', nombre: 'AU 112 · mayo 2027', anio: 23, numero: 112, fecha: '2027-05-05', cierre: '2027-04-08', armado: ['2027-04-19', '2027-04-23'], cp: 60, sp: 0 },
  { producto: 'AREA_URBANA', tipo: 'AREA_URBANA', nombre: 'AU 113 · julio 2027', anio: 23, numero: 113, fecha: '2027-07-06', cierre: '2027-06-04', armado: ['2027-06-21', '2027-06-24'], cp: 60, sp: 0 },
  { producto: 'AREA_URBANA', tipo: 'AREA_URBANA', nombre: 'AU 114 · septiembre 2027', anio: 24, numero: 114, fecha: '2027-09-07', cierre: '2027-08-06', armado: ['2027-08-23', '2027-08-26'], cp: 60, sp: 0 },
  { producto: 'AREA_URBANA', tipo: 'AREA_URBANA', nombre: 'AU 115 · noviembre 2027', anio: 24, numero: 115, fecha: '2027-11-05', cierre: '2027-10-07', armado: ['2027-10-18', '2027-10-21'], cp: 60, sp: 0 },
];

export const FERIADOS: [string, string][] = [
  ['2027-01-01', 'Año Nuevo'], ['2027-02-08', 'Carnaval'], ['2027-02-09', 'Carnaval'], ['2027-03-24', 'Día de la Memoria'], ['2027-03-26', 'Viernes Santo'],
  ['2027-04-02', 'Malvinas'], ['2027-05-25', 'Revolución de Mayo'], ['2027-06-17', 'Güemes'], ['2027-07-09', 'Independencia'], ['2027-08-17', 'San Martín'],
  ['2027-10-12', 'Diversidad Cultural'], ['2027-12-08', 'Inmaculada Concepción'],
];
