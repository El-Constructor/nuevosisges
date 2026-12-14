import 'server-only';
import { db } from '@/lib/db';
import { ocupacionActual, preciosVigentes, numeroSiguiente } from '@/lib/publicidad/ordenes';
import { cierreDe } from '@/lib/publicidad/ediciones';

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Todo lo que necesita la pantalla de Nueva OP, en datos simples. */
export async function datosNuevaOP(hoy: string) {
  const desde = new Date(`${hoy}T00:00:00Z`);
  desde.setUTCDate(desde.getUTCDate() - 15);
  const [clientes, agencias, productores, ediciones, medidas, listas, feriados, numero] = await Promise.all([
    db.contacto.findMany({ where: { activo: true, roles: { has: 'PUBLICIDAD' } }, orderBy: { razonSocial: 'asc' }, select: { id: true, razonSocial: true, documento: true, productorId: true, condicionIva: true, localidad: true, provincia: true, emailFactura: true, email: true } }),
    db.contacto.findMany({ where: { activo: true, roles: { has: 'AGENCIA' } }, orderBy: { razonSocial: 'asc' }, select: { id: true, razonSocial: true } }),
    db.productor.findMany({ where: { activo: true, vendePublicidad: true }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, generaComision: true, porcentaje: true } }),
    db.edicion.findMany({ where: { fecha: { gte: desde } }, orderBy: { fecha: 'asc' } }),
    db.medida.findMany({ where: { activa: true }, orderBy: [{ producto: 'asc' }, { orden: 'asc' }] }),
    preciosVigentes(hoy),
    db.feriado.findMany(),
    numeroSiguiente(),
  ]);
  const ocupacion = await ocupacionActual(ediciones.map((e) => e.id));
  return {
    numero,
    clientes: clientes.map((c) => ({ ...c })),
    agencias,
    productores: productores.map((p) => ({ ...p, porcentaje: Number(p.porcentaje) })),
    ediciones: ediciones.map((e) => ({
      id: e.id, producto: e.producto, tipo: e.tipo, nombre: e.nombre, numero: e.numero, fecha: iso(e.fecha)!, fechaAConfirmar: e.fechaAConfirmar,
      cierre: iso(cierreDe(e))!, armadoDesde: iso(e.armadoDesde), armadoHasta: iso(e.armadoHasta), paginasConPublicidad: e.paginasConPublicidad,
      paginasVendidas: ocupacion.paginas[e.id] ?? 0, modulosVendidos: ocupacion.modulos[e.id] ?? 0,
    })),
    medidas: medidas.map((m) => ({ id: m.id, producto: m.producto, clave: m.clave, nombre: m.nombre, tipoAviso: m.tipoAviso, descripcion: m.descripcion, modulos: m.modulos, porModulo: m.porModulo, fraccion: Number(m.fraccion), insert: m.insert, unico: m.unico, frecuencia: m.frecuencia, unidad: m.unidad, grupoCupo: m.grupoCupo, fijo: m.fijo, rotativo: m.rotativo })),
    listas,
    feriados: feriados.map((f) => iso(f.fecha)!),
    destacados: ocupacion.destacados,
    online: ocupacion.online,
  };
}

export type DatosNuevaOP = Awaited<ReturnType<typeof datosNuevaOP>>;
