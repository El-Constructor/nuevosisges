import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { eliminarVersion, modificarPrecio, nuevaVersion, redondearMil } from '@/lib/publicidad/tarifario';
import { preciosVigentes, guardarOrden } from '@/lib/publicidad/ordenes';
import { crearEdicion, eliminarEdicion, modificarEdicion } from '@/lib/publicidad/ediciones';
import { crearProductor, modificarProductor } from '@/lib/productores';
import { baseLimpia, catalogoPublicidad, usuarioDePrueba } from './ayuda';

describe('tarifario, ediciones y productores', () => {
  let yo: number;
  let cat: Awaited<ReturnType<typeof catalogoPublicidad>>;
  beforeEach(async () => {
    await baseLimpia();
    yo = (await usuarioDePrueba('ANALIA')).id;
    cat = await catalogoPublicidad();
  });

  it('nueva versión con aumento redondeado a $ 1.000; las OP usan la vigente a su fecha', async () => {
    const lista = await db.listaPrecios.findUniqueOrThrow({ where: { clave: 'quincenal' } });
    expect((await nuevaVersion(lista.id, '2026-01-01', 10, yo, '2026-12-14')).ok).toBe(false);
    const r = await nuevaVersion(lista.id, '2027-01-01', 15, yo, '2026-12-14');
    if (!r.ok) throw new Error(r.error);
    const m = await cat.medida('EL_CONSTRUCTOR', '1p');
    expect((await preciosVigentes('2026-12-31')).quincenal.precios[m]).toEqual({ precio: 1617000, precioImpar: 2023000 });
    expect((await preciosVigentes('2027-01-01')).quincenal.precios[m]).toEqual({ precio: redondearMil(1617000 * 1.15), precioImpar: redondearMil(2023000 * 1.15) });
    expect((await nuevaVersion(lista.id, '2027-01-01', 5, yo, '2026-12-14')).ok).toBe(false);
  });

  it('solo se cambian precios de versiones que ninguna OP usó', async () => {
    const lista = await db.listaPrecios.findUniqueOrThrow({ where: { clave: 'quincenal' } });
    const r = await nuevaVersion(lista.id, '2027-01-01', 0, yo, '2026-12-14');
    if (!r.ok) throw new Error(r.error);
    const m = await cat.medida('EL_CONSTRUCTOR', 'oc');
    expect((await modificarPrecio(r.valor.id, m, { precio: '500.000', precioImpar: '600000' }, yo)).ok).toBe(true);
    expect((await db.precioMedida.findUniqueOrThrow({ where: { versionId_medidaId: { versionId: r.valor.id, medidaId: m } } })).precio?.toNumber()).toBe(500000);
    const c = await db.contacto.create({ data: { razonSocial: 'X SA', claveNombre: 'x', documento: '30999999014', roles: ['PUBLICIDAD'] } });
    const p = await db.productor.create({ data: { nombre: 'Romina' } });
    await guardarOrden({ clienteId: c.id, productorId: p.id, condicion: 'CONTADO', avisos: [{ producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: m }] }, { id: yo, sinTope: false }, '2027-01-02');
    expect((await modificarPrecio(r.valor.id, m, { precio: 1, precioImpar: null }, yo)).ok).toBe(false);
    expect((await eliminarVersion(r.valor.id, yo)).ok).toBe(false);
  });

  it('ediciones: alta, cambio de fecha con historial y baja solo si no tiene avisos', async () => {
    const datos = { producto: 'EL_CONSTRUCTOR', tipo: 'ESPECIAL', nombre: 'Día de la Minería 2027', fecha: '2027-05-03', fechaAConfirmar: true, cierre: '2027-04-16', paginasConPublicidad: 48, paginasSinPublicidad: 4 };
    const r = await crearEdicion(datos, yo);
    if (!r.ok) throw new Error(r.error);
    expect((await modificarEdicion(r.valor.id, { ...datos, fecha: '2027-05-07', fechaAConfirmar: false }, yo)).ok).toBe(true);
    const h = await db.cambio.findFirstOrThrow({ where: { entidad: 'edicion', accion: 'modificacion' } });
    expect(h.detalle).toEqual([{ campo: 'Aparición', antes: '2027-05-03', despues: '2027-05-07' }, { campo: 'Fecha', antes: 'a confirmar', despues: 'confirmada' }]);
    expect((await crearEdicion({ ...datos, cierre: '2027-06-01' }, yo)).ok).toBe(false);
    expect((await crearEdicion({ ...datos, tipo: 'AREA_URBANA' }, yo)).ok).toBe(false);
    expect((await eliminarEdicion(r.valor.id, yo)).ok).toBe(true);
  });

  it('productores: alta, comisiones y desactivar', async () => {
    const r = await crearProductor('Carolina', yo);
    if (!r.ok) throw new Error(r.error);
    expect((await crearProductor('carolina', yo)).ok).toBe(false);
    const datos = { nombre: 'Carolina', generaComision: true, vendePublicidad: false, vendeSuscripciones: true, porcentaje: 15, suscVenta: 3, suscCobranza: 1, suscDebito: 4, activo: true };
    expect((await modificarProductor(r.valor.id, datos, yo)).ok).toBe(true);
    expect((await modificarProductor(r.valor.id, { ...datos, suscDebito: 80 }, yo)).ok).toBe(false);
    expect((await modificarProductor(r.valor.id, { ...datos, activo: false }, yo)).ok).toBe(true);
    expect((await db.productor.findUniqueOrThrow({ where: { id: r.valor.id } })).activo).toBe(false);
  });
});
