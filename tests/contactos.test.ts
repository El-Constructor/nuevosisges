import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { buscarContactos, crearContacto, eliminarContacto, modificarContacto, unirContactos } from '@/lib/contactos/contactos';
import { crearGrupo, eliminarGrupo, renombrarGrupo } from '@/lib/contactos/grupos';
import { baseLimpia, usuarioDePrueba } from './ayuda';

const anunciante = (extra: Record<string, unknown> = {}) => ({ razonSocial: 'Hormigones del Sur S.A.', tipoDocumento: 'CUIT', documento: '30-99999901-4', roles: ['PUBLICIDAD'], grupos: [], activo: true, ...extra });

describe('contactos', () => {
  let yo: number;
  beforeEach(async () => {
    await baseLimpia();
    yo = (await usuarioDePrueba('ANALIA')).id;
  });

  it('crea con código automático y deja el alta en el historial', async () => {
    const r = await crearContacto(anunciante(), false, yo);
    if (!r.ok) throw new Error(r.error);
    const c = await db.contacto.findUniqueOrThrow({ where: { id: r.valor.id } });
    expect(c).toMatchObject({ codigo: '1', claveNombre: 'hormigones sur', documento: '30999999014', documentoBase: '99999901', creadoPorId: yo });
    const r2 = await crearContacto(anunciante({ razonSocial: 'Viales Andinos', documento: '30-99999902-2', codigo: '' }), false, yo);
    if (!r2.ok) throw new Error(r2.error);
    expect((await db.contacto.findUniqueOrThrow({ where: { id: r2.valor.id } })).codigo).toBe('2');
    expect(await db.cambio.count({ where: { entidad: 'contacto', accion: 'alta' } })).toBe(2);
  });

  it('ESTE CONTACTO YA EXISTE: mismo CUIT o mismo nombre', async () => {
    await crearContacto(anunciante(), false, yo);
    const mismoCuit = await crearContacto(anunciante({ razonSocial: 'HDS Hormigones' }), true, yo);
    expect(mismoCuit.ok).toBe(false);
    if (!mismoCuit.ok) {
      expect(mismoCuit.error).toMatch(/ESTE CONTACTO YA EXISTE/);
      expect(mismoCuit.parecidos?.[0].razonSocial).toBe('Hormigones del Sur S.A.');
    }
    const mismoNombre = await crearContacto({ razonSocial: 'HORMIGONES DEL SUR SA', roles: [] }, true, yo);
    expect(!mismoNombre.ok && mismoNombre.error).toMatch(/ESTE CONTACTO YA EXISTE/);
    expect(await db.contacto.count()).toBe(1);
  });

  it('nombre parecido con otro CUIT: pide confirmar y después deja crear', async () => {
    await crearContacto(anunciante(), false, yo);
    const sin = await crearContacto(anunciante({ razonSocial: 'Hormigon del Sur Norte', documento: '30-99999905-7' }), false, yo);
    expect(!sin.ok && sin.pideConfirmacion).toBe(true);
    const con = await crearContacto(anunciante({ razonSocial: 'Hormigon del Sur Norte', documento: '30-99999905-7' }), true, yo);
    expect(con.ok).toBe(true);
  });

  it('valida documento según el tipo de cliente', async () => {
    const r = await crearContacto({ razonSocial: 'Sin CUIT', roles: ['PUBLICIDAD'] }, false, yo);
    expect(!r.ok && r.error).toMatch(/CUIT es obligatorio/);
    const prospecto = await crearContacto({ razonSocial: 'Constructora Río Bravo', roles: [] }, false, yo);
    expect(prospecto.ok).toBe(true);
    const mail = await crearContacto({ razonSocial: 'Mail Malo', roles: [], email: 'no-es-un-mail' }, false, yo);
    expect(!mail.ok && mail.error).toMatch(/Revisá el mail/);
    const varios = await crearContacto({ razonSocial: 'Varios Mails', roles: [], email: 'a@x.com.ar; b@x.com.ar' }, false, yo);
    expect(varios.ok).toBe(true);
  });

  it('modificar registra antes y después, y frena si queda igual a otro', async () => {
    const g = await crearGrupo('Constructoras', yo);
    if (!g.ok) throw new Error(g.error);
    const a = await crearContacto(anunciante(), false, yo);
    const b = await crearContacto(anunciante({ razonSocial: 'Viales Andinos', documento: '30-99999902-2' }), false, yo);
    if (!a.ok || !b.ok) throw new Error('no se crearon');
    const r = await modificarContacto(a.valor.id, anunciante({ telefono: '011 4700-0000', grupos: [g.valor.id], roles: ['PUBLICIDAD', 'SUSCRIPTOR'] }), yo);
    expect(r.ok).toBe(true);
    const h = await db.cambio.findFirstOrThrow({ where: { entidad: 'contacto', entidadId: String(a.valor.id), accion: 'modificacion' } });
    expect(h.detalle).toEqual(expect.arrayContaining([
      { campo: 'Tipo de cliente', antes: 'Publicidad', despues: 'Publicidad, Suscriptor' },
      { campo: 'Grupos', antes: null, despues: 'Constructoras' },
      { campo: 'Teléfono', antes: null, despues: '011 4700-0000' },
    ]));
    const choque = await modificarContacto(b.valor.id, anunciante({ razonSocial: 'Viales Andinos', documento: '30-99999901-4' }), yo);
    expect(!choque.ok && choque.error).toMatch(/ESTE CONTACTO YA EXISTE/);
  });

  it('solo se elimina si no tiene movimientos', async () => {
    const a = await crearContacto(anunciante(), false, yo);
    if (!a.ok) throw new Error(a.error);
    await db.contacto.update({ where: { id: a.valor.id }, data: { movimientosSisges: 3 } });
    expect(!(await eliminarContacto(a.valor.id, yo)).ok).toBe(true);
    await db.contacto.update({ where: { id: a.valor.id }, data: { movimientosSisges: 0 } });
    expect((await eliminarContacto(a.valor.id, yo)).ok).toBe(true);
    expect(await db.contacto.count()).toBe(0);
    expect(await db.cambio.count({ where: { accion: 'baja' } })).toBe(1);
  });

  it('une duplicados: suma roles, grupos y datos faltantes, y borra la otra', async () => {
    const g = await crearGrupo('Proveedores de insumos', yo);
    if (!g.ok) throw new Error(g.error);
    const k = await db.contacto.create({ data: { razonSocial: 'Hormigones del Sur S.A.', claveNombre: 'hormigones sur', codigo: '10225', documento: '30999999014', documentoBase: '99999901', tipoDocumento: 'CUIT', roles: ['PUBLICIDAD'], movimientosSisges: 5, sisgesIdsCliente: [1] } });
    const x = await db.contacto.create({ data: { razonSocial: 'Hormigon Del Sur SA', claveNombre: 'hormigon sur', codigo: '10226', telefono: '4700-0000', roles: ['SUSCRIPTOR'], movimientosSisges: 2, sisgesIdsCliente: [2], grupos: { create: { grupoId: g.valor.id } } } });
    const r = await unirContactos(k.id, x.id, yo);
    expect(r.ok).toBe(true);
    const queda = await db.contacto.findUniqueOrThrow({ where: { id: k.id }, include: { grupos: true } });
    expect(queda).toMatchObject({ codigo: '10225', telefono: '4700-0000', movimientosSisges: 7, sisgesIdsCliente: [1, 2] });
    expect(queda.roles.sort()).toEqual(['PUBLICIDAD', 'SUSCRIPTOR']);
    expect(queda.grupos).toHaveLength(1);
    expect(await db.contacto.findUnique({ where: { id: x.id } })).toBeNull();
    expect(await db.cambio.count({ where: { entidad: 'contacto', entidadId: String(k.id), accion: 'union' } })).toBe(1);
  });

  it('busca por nombre, código, CUIT y nombres parecidos', async () => {
    await crearContacto(anunciante({ codigo: '10225' }), false, yo);
    await crearContacto(anunciante({ razonSocial: 'Viales Andinos S.R.L.', documento: '30-99999902-2' }), false, yo);
    expect((await buscarContactos({ q: 'hormigones' })).filas.map((f) => f.codigo)).toEqual(['10225']);
    expect((await buscarContactos({ q: 'HORMIGONES SUR' })).total).toBe(1);
    expect((await buscarContactos({ q: '10225' })).total).toBe(1);
    expect((await buscarContactos({ q: '99999902' })).filas[0].razonSocial).toBe('Viales Andinos S.R.L.');
    expect((await buscarContactos({ q: 'Hormigon del sur' })).total).toBe(1);
    const aprox = await buscarContactos({ q: 'Ormigones del Zur' });
    expect(aprox.total).toBe(0);
    expect(aprox.parecidos[0].razonSocial).toBe('Hormigones del Sur S.A.');
    expect((await buscarContactos({ rol: 'AGENCIA' })).total).toBe(0);
  });

  it('grupos: no repetidos, renombrar a uno existente los une, fijos intocables', async () => {
    const a = await crearGrupo('Constructoras', yo);
    expect(!(await crearGrupo('constructoras', yo)).ok).toBe(true);
    const b = await crearGrupo('Empresas constructoras', yo);
    if (!a.ok || !b.ok) throw new Error('no se crearon');
    const c = await crearContacto({ razonSocial: 'Río Bravo', roles: [], grupos: [b.valor.id] }, false, yo);
    if (!c.ok) throw new Error(c.error);
    const r = await renombrarGrupo(b.valor.id, 'Constructoras', yo);
    expect(r.ok && r.valor.unidoA).toBe('Constructoras');
    expect(await db.contactoGrupo.count({ where: { grupoId: a.valor.id } })).toBe(1);
    expect(!(await eliminarGrupo(a.valor.id, yo)).ok).toBe(true);
    const fijo = await db.grupo.create({ data: { nombre: 'PROSPECTOS', fijo: true } });
    expect(!(await renombrarGrupo(fijo.id, 'Otros', yo)).ok).toBe(true);
    expect(!(await eliminarGrupo(fijo.id, yo)).ok).toBe(true);
  });
});
