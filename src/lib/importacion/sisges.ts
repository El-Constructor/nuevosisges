import type { Fila } from './leer';
import { claveNombre, documentoBase, palabras, soloNumeros } from '../contactos/normalizar';
import { errorCuit, type Rol, type TipoDoc } from '../contactos/documento';
import { GRUPOS_FIJOS } from '../contactos/etiquetas';

export type Tablas = { contactos: Fila[]; clientes: Fila[]; actividades: Fila[]; movimientos: Fila[] };

export type Criterio = {
  /** Se traen los contactos con órdenes (de publicidad o suscripción) desde esta fecha (AAAA-MM-DD)... */
  desde: string;
  /** ...los dados de alta desde esa fecha... */
  incluirAltasRecientes: boolean;
  /** ...y los que están en PROSPECTOS, COLABORADORES o ACUERDOS CÁMARAS. */
  incluirGruposFijos: boolean;
};

export type ContactoAImportar = {
  sisgesIdContacto: number;
  sisgesIdsCliente: number[];
  codigo: string | null;
  razonSocial: string;
  claveNombre: string;
  tipoDocumento: TipoDoc | null;
  documento: string | null;
  documentoBase: string | null;
  condicionIva: 'RESPONSABLE_INSCRIPTO' | 'MONOTRIBUTO' | 'EXENTO' | 'CONSUMIDOR_FINAL' | null;
  roles: Rol[];
  productor: string | null;
  grupos: string[];
  titular: string | null;
  prefijo: string | null;
  cargo: string | null;
  domicilio: string | null;
  codigoPostal: string | null;
  localidad: string | null;
  provincia: string | null;
  telefono: string | null;
  email: string | null;
  emailFactura: string | null;
  web: string | null;
  observaciones: string | null;
  activo: boolean;
  movimientosSisges: number;
  creadoEn: Date | null;
  motivo: 'movimientos' | 'alta reciente' | 'grupo';
};

export type Informe = {
  leidos: number;
  importados: number;
  porMotivo: Record<string, number>;
  descartados: { baja: number; sinActividad: number; sinNombre: number };
  roles: Record<Rol, number>;
  documentoInvalido: { razonSocial: string; documento: string }[];
  faltaDocumento: { razonSocial: string; roles: Rol[] }[];
  codigosRepetidos: string[];
  productoresSinAsignar: Record<string, number>;
  grupos: Record<string, number>;
  agencias: { razonSocial: string; ordenes: number }[];
};

const vacio = (s: string | undefined) => {
  const v = (s ?? '').trim();
  return v === '' ? null : v;
};
const fecha = (s: string | undefined) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
const normal = (s: string) => palabras(s).join(' ');

export function mapearIva(nombre: string | undefined): ContactoAImportar['condicionIva'] {
  const n = normal(nombre ?? '');
  if (!n) return null;
  if (n.includes('inscrip')) return 'RESPONSABLE_INSCRIPTO';
  if (n.includes('monotrib')) return 'MONOTRIBUTO';
  if (n.includes('exent')) return 'EXENTO';
  if (n.includes('final') || n.includes('consumidor')) return 'CONSUMIDOR_FINAL';
  return null;
}

/** El grupo fijo que corresponde a una actividad de SisGes, si es uno de ellos. */
export function grupoFijo(actividad: string): string | null {
  const n = normal(actividad);
  if (n.includes('prospect')) return 'PROSPECTOS';
  if (n.includes('colaborador')) return 'COLABORADORES';
  if (n.includes('camara') && (n.includes('acuerdo') || n.includes('convenio'))) return 'ACUERDOS CÁMARAS';
  return null;
}

function tipoDocumento(digitos: string, roles: Rol[]): TipoDoc | null {
  if (digitos.length === 11) {
    const persona = ['20', '23', '24', '27'].includes(digitos.slice(0, 2));
    return persona && !roles.includes('PUBLICIDAD') && !roles.includes('AGENCIA') ? 'CUIL' : 'CUIT';
  }
  if (digitos.length === 7 || digitos.length === 8) return 'DNI';
  return null;
}

/** Arma el plan de importación: qué contactos se traen, con qué datos, y el informe. No escribe nada. */
export function planificar(t: Tablas, criterio: Criterio, productoresActuales: string[]): { contactos: ContactoAImportar[]; informe: Informe } {
  const movs = new Map<number, { tipo: string; cantidad: number; ultima: string | null }[]>();
  for (const m of t.movimientos) {
    const id = Number(m.id);
    if (!id) continue;
    movs.set(id, [...(movs.get(id) ?? []), { tipo: m.tipo, cantidad: Number(m.cantidad) || 0, ultima: fecha(m.ultima) }]);
  }
  const clientesPor = new Map<number, Fila[]>();
  for (const c of t.clientes) {
    const id = Number(c.id);
    if (id) clientesPor.set(id, [...(clientesPor.get(id) ?? []), c]);
  }
  const actividadesPor = new Map<number, string[]>();
  for (const a of t.actividades) {
    const id = Number(a.id);
    if (!id) continue;
    const nombres = [vacio(a.primaria), vacio(a.secundaria)].filter((x): x is string => !!x).map((n) => grupoFijo(n) ?? n.toUpperCase());
    actividadesPor.set(id, [...new Set([...(actividadesPor.get(id) ?? []), ...nombres])]);
  }
  const fijos = new Set<string>(GRUPOS_FIJOS.map((g) => g.nombre));
  const productorPorNombre = new Map(productoresActuales.map((p) => [normal(p), p]));

  const informe: Informe = {
    leidos: t.contactos.length, importados: 0, porMotivo: {}, descartados: { baja: 0, sinActividad: 0, sinNombre: 0 },
    roles: { PUBLICIDAD: 0, SUSCRIPTOR: 0, AGENCIA: 0 }, documentoInvalido: [], faltaDocumento: [], codigosRepetidos: [], productoresSinAsignar: {}, grupos: {}, agencias: [],
  };
  const contactos: ContactoAImportar[] = [];
  const codigosUsados = new Set<string>();
  const nombresContacto = new Map<number, string>();

  for (const c of t.contactos) {
    const id = Number(c.id);
    const razonSocial = vacio(c.razon_social);
    if (!id) continue;
    if (razonSocial) nombresContacto.set(id, razonSocial);
    if (!razonSocial || !claveNombre(razonSocial)) { informe.descartados.sinNombre++; continue; }

    const m = movs.get(id) ?? [];
    const recientes = m.filter((x) => x.ultima && x.ultima >= criterio.desde);
    const grupos = actividadesPor.get(id) ?? [];
    const enGrupoFijo = grupos.some((g) => fijos.has(g));
    const alta = fecha(c.alta);
    let motivo: ContactoAImportar['motivo'] | null = null;
    if (recientes.length) motivo = 'movimientos';
    else if (criterio.incluirAltasRecientes && alta && alta >= criterio.desde) motivo = 'alta reciente';
    else if (criterio.incluirGruposFijos && enGrupoFijo) motivo = 'grupo';
    const dadoDeBaja = !!fecha(c.baja);
    if (!motivo || (dadoDeBaja && motivo !== 'movimientos')) {
      if (dadoDeBaja) informe.descartados.baja++;
      else informe.descartados.sinActividad++;
      continue;
    }

    const roles: Rol[] = [];
    if (recientes.some((x) => x.tipo === 'ANUNCIANTE')) roles.push('PUBLICIDAD');
    if (recientes.some((x) => x.tipo === 'SUSCRIPTOR')) roles.push('SUSCRIPTOR');
    if (recientes.some((x) => x.tipo === 'AGENCIA')) roles.push('AGENCIA');

    // De los registros de CLIENTES del contacto, se usa el más reciente que no esté dado de baja.
    const cls = [...(clientesPor.get(id) ?? [])].sort((a, b) => Number(!!fecha(a.baja)) - Number(!!fecha(b.baja)) || (fecha(b.modificacion) ?? fecha(b.alta) ?? '').localeCompare(fecha(a.modificacion) ?? fecha(a.alta) ?? '') || Number(b.id_cliente) - Number(a.id_cliente));
    const cl = cls[0];
    const documento = soloNumeros(cl?.cuit) || soloNumeros(cls.find((x) => soloNumeros(x.cuit))?.cuit) || null;
    const tipo = documento ? tipoDocumento(documento, roles) : null;
    if (documento && (!tipo || (tipo !== 'DNI' && errorCuit(documento)))) informe.documentoInvalido.push({ razonSocial, documento });
    if (!documento && roles.length) informe.faltaDocumento.push({ razonSocial, roles });

    let codigo = vacio(cl?.codigo);
    if (codigo && codigosUsados.has(codigo)) { informe.codigosRepetidos.push(codigo); codigo = null; }
    if (codigo) codigosUsados.add(codigo);

    let productor: string | null = null;
    const prodSisges = vacio(cl?.productor);
    if (prodSisges) {
      productor = productorPorNombre.get(normal(prodSisges)) ?? null;
      if (!productor) informe.productoresSinAsignar[prodSisges] = (informe.productoresSinAsignar[prodSisges] ?? 0) + 1;
    }

    const x: ContactoAImportar = {
      sisgesIdContacto: id,
      sisgesIdsCliente: cls.map((k) => Number(k.id_cliente)).filter(Boolean),
      codigo,
      razonSocial,
      claveNombre: claveNombre(razonSocial),
      tipoDocumento: tipo,
      documento,
      documentoBase: documentoBase(documento),
      condicionIva: mapearIva(cl?.iva),
      roles,
      productor,
      grupos,
      titular: vacio(c.titular),
      prefijo: vacio(c.prefijo),
      cargo: vacio(c.cargo),
      domicilio: vacio(c.domicilio),
      codigoPostal: vacio(c.cp),
      localidad: vacio(c.ciudad) ?? vacio(c.localidad),
      provincia: vacio(c.provincia),
      telefono: vacio(c.telefono),
      email: vacio(c.email),
      emailFactura: vacio(c.email_factura),
      web: vacio(c.web),
      observaciones: vacio(c.observaciones),
      activo: !dadoDeBaja,
      movimientosSisges: m.reduce((s, k) => s + k.cantidad, 0),
      creadoEn: alta ? new Date(`${alta}T12:00:00Z`) : null,
      motivo,
    };
    contactos.push(x);
    informe.porMotivo[motivo] = (informe.porMotivo[motivo] ?? 0) + 1;
    for (const r of roles) informe.roles[r]++;
    for (const g of grupos) informe.grupos[g] = (informe.grupos[g] ?? 0) + 1;
  }
  informe.importados = contactos.length;
  // Control: los anunciantes que figuran como agencia, para confirmar que OP_IDAGE apunta a contactos.
  informe.agencias = [...movs.entries()]
    .flatMap(([id, l]) => l.filter((k) => k.tipo === 'AGENCIA').map((k) => ({ razonSocial: nombresContacto.get(id) ?? `(contacto ${id} no encontrado)`, ordenes: k.cantidad })))
    .sort((a, b) => b.ordenes - a.ordenes)
    .slice(0, 15);
  return { contactos, informe };
}
