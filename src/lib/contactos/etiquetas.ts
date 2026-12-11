/** Textos de pantalla de los valores fijos. Se puede importar desde componentes de cliente. */
export const ROLES = [
  { valor: 'PUBLICIDAD', nombre: 'Publicidad' },
  { valor: 'SUSCRIPTOR', nombre: 'Suscriptor' },
  { valor: 'AGENCIA', nombre: 'Agencia' },
] as const;

export const CONDICIONES_IVA = [
  { valor: 'RESPONSABLE_INSCRIPTO', nombre: 'Responsable inscripto' },
  { valor: 'MONOTRIBUTO', nombre: 'Monotributo' },
  { valor: 'EXENTO', nombre: 'Exento' },
  { valor: 'CONSUMIDOR_FINAL', nombre: 'Consumidor final' },
] as const;

export const FORMAS_ENTREGA = [
  { valor: 'CORREO', nombre: 'Correo Argentino' },
  { valor: 'MOTO', nombre: 'Moto mensajería' },
  { valor: 'GESTIONES_GLOBALES', nombre: 'Gestiones Globales' },
] as const;

export const TIPOS_DOCUMENTO = ['CUIT', 'CUIL', 'DNI'] as const;

/** Grupos que usa el sistema para la expedición. */
export const GRUPOS_FIJOS = [
  { nombre: 'PROSPECTOS', descripcion: 'Reciben el periódico por gentileza, sin orden de suscripción.' },
  { nombre: 'COLABORADORES', descripcion: 'Periodistas, columnistas, entrevistados y otros que reciben el diario.' },
  { nombre: 'ACUERDOS CÁMARAS', descripcion: 'Reciben la cantidad de ejemplares pactada para sus asociados.' },
] as const;

const buscar = (lista: readonly { valor: string; nombre: string }[], v: string | null | undefined) => lista.find((x) => x.valor === v)?.nombre ?? '';
export const nombreRol = (v: string) => buscar(ROLES, v);
export const nombreIva = (v: string | null | undefined) => buscar(CONDICIONES_IVA, v);
export const nombreEntrega = (v: string | null | undefined) => buscar(FORMAS_ENTREGA, v);
