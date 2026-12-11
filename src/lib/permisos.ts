/** Secciones del menú. La clave es la que se guarda en Nivel.secciones. */
export const SECCIONES = [
  { clave: 'op', nombre: 'Nueva OP', grupo: 'Publicidad', ruta: '/publicidad/op', descripcion: 'Cargar una orden de publicidad' },
  { clave: 'edicion', nombre: 'Planilla de edición', grupo: 'Publicidad', ruta: '/publicidad/edicion', descripcion: 'Avisos y ocupación de cada edición' },
  { clave: 'tarifario', nombre: 'Tarifario', grupo: 'Publicidad', ruta: '/publicidad/tarifario', descripcion: 'Listas de precios y medidas' },
  { clave: 'contactos', nombre: 'Contactos', grupo: 'Clientes', ruta: '/contactos', descripcion: 'Fichas, grupos y duplicados' },
  { clave: 'suscripciones', nombre: 'Suscripciones', grupo: 'Clientes', ruta: '/suscripciones', descripcion: 'Vencimientos, altas y planes' },
  { clave: 'cobranzas', nombre: 'Cobranzas', grupo: 'Clientes', ruta: '/cobranzas', descripcion: 'Deudores, cuentas y pendientes de facturar' },
  { clave: 'comisiones', nombre: 'Comisiones', grupo: 'Gestión', ruta: '/comisiones', descripcion: 'Lo que le corresponde a cada productor' },
  { clave: 'productores', nombre: 'Productores', grupo: 'Gestión', ruta: '/productores', descripcion: 'Comisiones y topes de descuento' },
  { clave: 'mailing', nombre: 'Mailing', grupo: 'Gestión', ruta: '/mailing', descripcion: 'Mails automáticos de vencimientos y cobranza' },
  { clave: 'utilidades', nombre: 'Utilidades', grupo: 'Gestión', ruta: '/utilidades', descripcion: 'Expedición, usuarios, control horario' },
] as const;

export type ClaveSeccion = (typeof SECCIONES)[number]['clave'];

/** Permisos especiales, además de ver secciones. */
export const PERMISOS = [
  { clave: 'precios', nombre: 'Cambiar precios' },
  { clave: 'unir', nombre: 'Unir contactos duplicados' },
  { clave: 'anular', nombre: 'Anular una OP' },
  { clave: 'sintope', nombre: 'Descuento sin tope' },
  { clave: 'usuarios', nombre: 'Administrar usuarios y niveles' },
] as const;

export type ClavePermiso = (typeof PERMISOS)[number]['clave'];

const TODAS = SECCIONES.map((s) => s.clave);

/** Niveles con los que arranca el sistema (los mismos del prototipo). Se pueden cambiar desde Utilidades. */
export const NIVELES_INICIALES: { nombre: string; secciones: ClaveSeccion[]; permisos: ClavePermiso[] }[] = [
  { nombre: 'Gerencia', secciones: [...TODAS], permisos: ['precios', 'unir', 'anular', 'sintope', 'usuarios'] },
  { nombre: 'Administración general', secciones: [...TODAS], permisos: ['precios', 'unir', 'anular', 'usuarios'] },
  { nombre: 'Administración', secciones: ['contactos', 'suscripciones', 'cobranzas', 'comisiones', 'mailing'], permisos: ['unir'] },
  { nombre: 'Ventas', secciones: ['op', 'edicion', 'contactos', 'cobranzas'], permisos: [] },
  { nombre: 'Suscripciones', secciones: ['contactos', 'suscripciones', 'cobranzas', 'mailing', 'utilidades'], permisos: [] },
];

export type NivelPermisos = { secciones: string[]; permisos: string[] };

export function puedeVer(nivel: NivelPermisos, seccion: ClaveSeccion): boolean {
  return nivel.secciones.includes(seccion);
}

export function tienePermiso(nivel: NivelPermisos, permiso: ClavePermiso): boolean {
  return nivel.permisos.includes(permiso);
}

export function esSeccionValida(clave: string): clave is ClaveSeccion {
  return (TODAS as string[]).includes(clave);
}

export function esPermisoValido(clave: string): clave is ClavePermiso {
  return PERMISOS.some((p) => p.clave === clave);
}
