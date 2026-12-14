import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { estadoSuscripcion } from '@/lib/suscripciones/estado';
import { darDeBaja, listarSuscripciones } from '@/lib/suscripciones/suscripciones';
import { motivoNoEliminar, unirContactos } from '@/lib/contactos/contactos';
import { baseLimpia, usuarioDePrueba } from './ayuda';

describe('estado de una suscripción', () => {
  const hoy = '2026-12-14';
  const e = (vencimiento: string, baja: string | null = null) => estadoSuscripcion({ vencimiento, baja }, hoy);
  it('vigente, por vencer (30 días), en gracia (un mes), para dar de baja y baja', () => {
    expect(e('2027-03-01')).toBe('VIGENTE');
    expect(e('2027-01-13')).toBe('POR_VENCER');
    expect(e('2026-12-14')).toBe('POR_VENCER');
    expect(e('2026-11-14')).toBe('EN_GRACIA');
    expect(e('2026-11-13')).toBe('PARA_DAR_DE_BAJA');
    expect(e('2026-01-01', '2026-02-01')).toBe('BAJA');
  });
});

describe('suscripciones', () => {
  let yo: number;
  beforeEach(async () => {
    await baseLimpia();
    yo = (await usuarioDePrueba('ANALIA')).id;
  });

  async function suscriptor(nombre: string, vencimiento: string, modalidad: 'DEBITO' | 'TRANSFERENCIA' = 'TRANSFERENCIA') {
    const plan = await db.plan.upsert({ where: { clave: 'combo-anual' }, update: {}, create: { clave: 'combo-anual', nombre: 'Combo Full Anual', producto: 'EL_CONSTRUCTOR', meses: 12 } });
    const c = await db.contacto.create({ data: { razonSocial: nombre, claveNombre: nombre.toLowerCase(), roles: ['SUSCRIPTOR'] } });
    const s = await db.suscripcion.create({ data: { contactoId: c.id, planId: plan.id, modalidad, vencimiento: new Date(`${vencimiento}T00:00:00Z`) } });
    return { c, s };
  }

  it('lista por estado y cuenta cada uno', async () => {
    await suscriptor('Uno', '2027-06-01');
    await suscriptor('Dos', '2026-12-20', 'DEBITO');
    await suscriptor('Tres', '2026-09-01');
    const r = await listarSuscripciones({}, '2026-12-14');
    expect(r.resumen).toMatchObject({ VIGENTE: 1, POR_VENCER: 1, PARA_DAR_DE_BAJA: 1 });
    expect(r.filas.map((f) => f.contacto.razonSocial)).toEqual(['Tres', 'Dos', 'Uno']);
    expect((await listarSuscripciones({ estado: 'PARA_DAR_DE_BAJA' }, '2026-12-14')).filas).toHaveLength(1);
    expect((await listarSuscripciones({ modalidad: 'DEBITO' }, '2026-12-14')).filas).toHaveLength(1);
    expect((await listarSuscripciones({ q: 'tres' }, '2026-12-14')).filas).toHaveLength(1);
  });

  it('la baja se confirma a mano, saca el rol y queda en el historial', async () => {
    const { c, s } = await suscriptor('Uno', '2026-09-01');
    expect((await darDeBaja(s.id, 'no renovó', yo, '2026-12-14')).ok).toBe(true);
    expect((await db.contacto.findUniqueOrThrow({ where: { id: c.id } })).roles).toEqual([]);
    expect((await db.suscripcion.findUniqueOrThrow({ where: { id: s.id } })).motivoBaja).toBe('no renovó');
    expect(await db.cambio.count({ where: { entidad: 'contacto', entidadId: String(c.id) } })).toBe(1);
    expect((await darDeBaja(s.id, '', yo)).ok).toBe(false);
  });

  it('con suscripciones no se elimina; al unir, la suscripción pasa a la ficha que queda', async () => {
    const { c } = await suscriptor('Uno', '2027-06-01');
    expect(await motivoNoEliminar(c.id)).toMatch(/suscripción/);
    const otro = await db.contacto.create({ data: { razonSocial: 'Uno SA', claveNombre: 'uno' } });
    expect((await unirContactos(otro.id, c.id, yo)).ok).toBe(true);
    expect(await db.suscripcion.count({ where: { contactoId: otro.id } })).toBe(1);
  });
});
