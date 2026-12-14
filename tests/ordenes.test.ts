import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { anularOrden, guardarOrden, planillaEdicion } from '@/lib/publicidad/ordenes';
import { baseLimpia, catalogoPublicidad, usuarioDePrueba } from './ayuda';

const HOY = '2026-12-14';

describe('órdenes de publicidad', () => {
  let yo: { id: number; sinTope: boolean };
  let cat: Awaited<ReturnType<typeof catalogoPublicidad>>;
  let cliente: number, agencia: number, productor: number;

  beforeEach(async () => {
    await baseLimpia();
    yo = { id: (await usuarioDePrueba('ROMINA', 'Ventas')).id, sinTope: false };
    cat = await catalogoPublicidad();
    cliente = (await db.contacto.create({ data: { razonSocial: 'Hormigones del Sur S.A.', claveNombre: 'hormigones sur', documento: '30999999014', roles: ['PUBLICIDAD'] } })).id;
    agencia = (await db.contacto.create({ data: { razonSocial: 'Agencia Medios', claveNombre: 'agencia medios', documento: '30999999022', roles: ['AGENCIA'] } })).id;
    productor = (await db.productor.create({ data: { nombre: 'Romina', generaComision: true } })).id;
  });

  const op = (avisos: object[], extra: object = {}) => ({ clienteId: cliente, productorId: productor, condicion: 'CONTADO', avisos, ...extra });

  it('guarda con el precio de la lista vigente, en varias ediciones y numera', async () => {
    const m = await cat.medida('EL_CONSTRUCTOR', '1p');
    const r = await guardarOrden(op([
      { producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: m, lado: 'IMPAR', descuento: 10 },
      { producto: 'EL_CONSTRUCTOR', edicionId: cat.especial.id, medidaId: m },
    ]), yo, HOY);
    if (!r.ok) throw new Error(r.error);
    expect(r.valor.numero).toBe(1);
    const avisos = await db.aviso.findMany({ orderBy: { id: 'asc' } });
    expect(avisos.map((a) => [Number(a.precioLista), Number(a.precio), a.lado])).toEqual([[2023000, 1820700, 'IMPAR'], [1918000, 1918000, 'PAR']]);
    const r2 = await guardarOrden(op([{ producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'oc') }]), yo, HOY);
    expect(r2.ok && r2.valor.numero).toBe(2);
  });

  it('sigue la numeración de SisGes', async () => {
    await db.parametro.create({ data: { clave: 'op.proximoNumero', valor: '13160' } });
    const r = await guardarOrden(op([{ producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'oc') }]), yo, HOY);
    expect(r.ok && r.valor.numero).toBe(13160);
  });

  it('tope de descuento 15 %, salvo Gerencia', async () => {
    const aviso = { producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'cu'), descuento: 20 };
    const r = await guardarOrden(op([aviso]), yo, HOY);
    expect(!r.ok && r.error).toMatch(/máximo es 15 %/);
    expect((await guardarOrden(op([aviso]), { ...yo, sinTope: true }, HOY)).ok).toBe(true);
  });

  it('un destacado se vende una sola vez por edición; anular la OP lo libera', async () => {
    const contratapa = { producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'con') };
    const r = await guardarOrden(op([contratapa]), yo, HOY);
    if (!r.ok) throw new Error(r.error);
    const r2 = await guardarOrden(op([contratapa]), yo, HOY);
    expect(!r2.ok && r2.error).toMatch(/Contratapa ya está vendido.*OP 1/);
    const dosVeces = await guardarOrden(op([{ ...contratapa, edicionId: cat.especial.id }, { ...contratapa, edicionId: cat.especial.id }]), yo, HOY);
    expect(!dosVeces.ok && dosVeces.error).toMatch(/esta misma OP/);
    expect((await anularOrden(1, 'el cliente desistió', yo.id)).ok).toBe(true);
    expect((await guardarOrden(op([contratapa]), yo, HOY)).ok).toBe(true);
  });

  it('cupo de banners online', async () => {
    const fijo = { producto: 'ONLINE', medidaId: await cat.medida('ONLINE', 'bhhf'), periodo: '2027-01', cantidad: 2 };
    const rot = { producto: 'ONLINE', medidaId: await cat.medida('ONLINE', 'bhhr'), periodo: '2027-02', cantidad: 1 };
    expect((await guardarOrden(op([fijo]), yo, HOY)).ok).toBe(true);
    const r = await guardarOrden(op([rot]), yo, HOY);
    expect(!r.ok && r.error).toMatch(/vendido como fijo/);
    expect((await guardarOrden(op([{ ...rot, periodo: '2027-03' }]), yo, HOY)).ok).toBe(true);
  });

  it('avisa si la edición se pasa de páginas, pero guarda', async () => {
    const pagina = { producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', '1p') };
    const r = await guardarOrden(op([pagina, pagina, pagina]), yo, HOY);
    expect(r.ok && r.valor.advertencias[0]).toMatch(/pasa de 2 páginas/);
  });

  it('sin cargo: importe cero, cuenta para la ocupación', async () => {
    const r = await guardarOrden(op([{ producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'mh'), descuento: 90 }], { condicion: 'SIN_CARGO' }), yo, HOY);
    if (!r.ok) throw new Error(r.error);
    const a = await db.aviso.findFirstOrThrow();
    expect([Number(a.precio), Number(a.descuento), Number(a.paginas)]).toEqual([0, 100, 0.5]);
  });

  it('solo productores que venden publicidad', async () => {
    const carolina = await db.productor.create({ data: { nombre: 'Carolina', vendePublicidad: false, vendeSuscripciones: true } });
    const r = await guardarOrden(op([{ producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'oc') }], { productorId: carolina.id }), yo, HOY);
    expect(!r.ok && r.error).toMatch(/no vende publicidad/);
  });

  it('cliente, agencia y cuotas válidos', async () => {
    const aviso = { producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'oc') };
    const sinRol = await db.contacto.create({ data: { razonSocial: 'Prospecto', claveNombre: 'prospecto', roles: [] } });
    expect((await guardarOrden(op([aviso], { clienteId: sinRol.id }), yo, HOY)).ok).toBe(false);
    expect((await guardarOrden(op([aviso], { agenciaId: cliente }), yo, HOY)).ok).toBe(false);
    expect((await guardarOrden(op([aviso], { agenciaId: agencia, condicion: 'CUOTAS', cuotas: 3 }), yo, HOY)).ok).toBe(true);
    expect((await guardarOrden(op([aviso], { condicion: 'CUOTAS', cuotas: 1 }), yo, HOY)).ok).toBe(false);
    expect((await guardarOrden(op([]), yo, HOY)).ok).toBe(false);
    expect((await guardarOrden(op([{ ...aviso, edicionId: cat.au.id }]), yo, HOY)).ok).toBe(false);
  });

  it('Área Urbana: insert de 6 páginas y planilla de la edición', async () => {
    const r = await guardarOrden(op([
      { producto: 'AREA_URBANA', edicionId: cat.au.id, medidaId: await cat.medida('AREA_URBANA', 'ins'), paginasInsert: 6 },
      { producto: 'AREA_URBANA', edicionId: cat.au.id, medidaId: await cat.medida('AREA_URBANA', 'cu') },
    ]), yo, HOY);
    if (!r.ok) throw new Error(r.error);
    const p = await planillaEdicion(cat.au.id);
    expect(p?.avisos.map((a) => Number(a.precio))).toEqual([4368000, 663000]);
    expect(p?.avisos[0].orden.cliente.razonSocial).toBe('Hormigones del Sur S.A.');
  });
});

import { motivoNoEliminar, unirContactos } from '@/lib/contactos/contactos';

describe('órdenes y contactos', () => {
  it('con OP no se elimina; al unir, las OP pasan a la ficha que queda', async () => {
    await baseLimpia();
    const yo = (await usuarioDePrueba('ANALIA')).id;
    const cat = await catalogoPublicidad();
    const c = await db.contacto.create({ data: { razonSocial: 'Uno SA', claveNombre: 'uno', documento: '30999999014', roles: ['PUBLICIDAD'] } });
    const otro = await db.contacto.create({ data: { razonSocial: 'Uno S.A.', claveNombre: 'uno' } });
    const p = await db.productor.create({ data: { nombre: 'Romina' } });
    const r = await guardarOrden({ clienteId: c.id, productorId: p.id, condicion: 'CONTADO', avisos: [{ producto: 'EL_CONSTRUCTOR', edicionId: cat.quincenal.id, medidaId: await cat.medida('EL_CONSTRUCTOR', 'oc') }] }, { id: yo, sinTope: true }, HOY);
    expect(r.ok).toBe(true);
    expect(await motivoNoEliminar(c.id)).toMatch(/orden de publicidad/);
    expect((await unirContactos(otro.id, c.id, yo)).ok).toBe(true);
    expect(await db.ordenPublicidad.count({ where: { clienteId: otro.id } })).toBe(1);
  });
});
