import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { ingresar } from '@/lib/acceso';
import { usuarioDeSesion } from '@/lib/sesion';
import { blanquearClave, cambiarClave, crearUsuario, modificarUsuario } from '@/lib/usuarios';
import { modificarNivel } from '@/lib/niveles';
import { compararCambios } from '@/lib/cambios';
import { baseLimpia, CLAVE, nivel, usuarioDePrueba } from './ayuda';

describe('usuarios, niveles e historial', () => {
  beforeEach(baseLimpia);

  it('crea un usuario con clave provisoria que sirve una vez y obliga a cambiarla', async () => {
    const admin = await usuarioDePrueba('ANALIA');
    const ventas = await nivel('Ventas');
    const r = await crearUsuario({ login: 'romina', nombre: 'Romina', nivelId: String(ventas.id) }, admin.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const u = await db.usuario.findUniqueOrThrow({ where: { login: 'ROMINA' } });
    expect(u.debeCambiarClave).toBe(true);
    expect(u.claveHash).not.toContain(r.valor.claveProvisoria);
    const ing = await ingresar('ROMINA', r.valor.claveProvisoria, null);
    expect(ing.ok && ing.debeCambiarClave).toBe(true);

    const cambio = await cambiarClave(u.id, r.valor.claveProvisoria, 'Quincenal2027', ing.ok ? ing.token : undefined);
    expect(cambio.ok).toBe(true);
    expect((await db.usuario.findUniqueOrThrow({ where: { id: u.id } })).debeCambiarClave).toBe(false);
    expect((await ingresar('ROMINA', 'Quincenal2027', null)).ok).toBe(true);

    const historial = await db.cambio.findMany({ where: { entidad: 'usuario', entidadId: String(u.id) }, orderBy: { id: 'asc' } });
    expect(historial.map((h) => h.accion)).toEqual(['alta', 'cambio_clave']);
  });

  it('no permite usuarios repetidos ni datos inválidos', async () => {
    const admin = await usuarioDePrueba('ANALIA');
    const g = await nivel('Gerencia');
    expect(await crearUsuario({ login: 'Analia', nombre: 'Otra', nivelId: g.id }, admin.id)).toEqual({ ok: false, error: 'Ya existe el usuario ANALIA.' });
    const r = await crearUsuario({ login: 'con espacio', nombre: 'X Y', nivelId: g.id }, admin.id);
    expect(r.ok).toBe(false);
    const r2 = await crearUsuario({ login: 'PEPE', nombre: 'Pepe', nivelId: 9999 }, admin.id);
    expect(r2).toEqual({ ok: false, error: 'El nivel elegido no existe.' });
  });

  it('rechaza contraseñas débiles o iguales a la actual', async () => {
    const u = await usuarioDePrueba('ANALIA');
    expect((await cambiarClave(u.id, 'incorrecta123', 'Quincenal2027')).ok).toBe(false);
    expect(await cambiarClave(u.id, CLAVE, CLAVE)).toEqual({ ok: false, error: 'La contraseña nueva tiene que ser distinta de la actual.' });
    expect((await cambiarClave(u.id, CLAVE, 'corta1')).ok).toBe(false);
  });

  it('cambiar nivel queda en el historial con antes y después', async () => {
    const admin = await usuarioDePrueba('ANALIA');
    const romina = await usuarioDePrueba('ROMINA', 'Ventas');
    const adm = await nivel('Administración');
    expect((await modificarUsuario(romina.id, { nivelId: String(adm.id) }, admin.id)).ok).toBe(true);
    const c = await db.cambio.findFirstOrThrow({ where: { entidad: 'usuario', entidadId: String(romina.id), accion: 'modificacion' } });
    expect(c.usuarioId).toBe(admin.id);
    expect(c.detalle).toEqual([{ campo: 'Nivel', antes: 'Ventas', despues: 'Administración' }]);
  });

  it('desactivar cierra sus sesiones; nadie puede desactivarse a sí mismo', async () => {
    const admin = await usuarioDePrueba('ANALIA');
    const romina = await usuarioDePrueba('ROMINA', 'Ventas');
    const s = await ingresar('ROMINA', CLAVE, null);
    if (!s.ok) throw new Error(s.error);
    expect((await modificarUsuario(romina.id, { activo: false }, admin.id)).ok).toBe(true);
    expect(await usuarioDeSesion(s.token)).toBeNull();
    expect(await modificarUsuario(admin.id, { activo: false }, admin.id)).toEqual({ ok: false, error: 'No podés desactivar tu propio usuario.' });
  });

  it('blanquear da una provisoria nueva y la vieja deja de servir', async () => {
    const admin = await usuarioDePrueba('ANALIA');
    const romina = await usuarioDePrueba('ROMINA', 'Ventas');
    const r = await blanquearClave(romina.id, admin.id);
    if (!r.ok) throw new Error(r.error);
    expect((await ingresar('ROMINA', CLAVE, null)).ok).toBe(false);
    const ing = await ingresar('ROMINA', r.valor.claveProvisoria, null);
    expect(ing.ok && ing.debeCambiarClave).toBe(true);
  });

  it('modifica un nivel y deja historial', async () => {
    const admin = await usuarioDePrueba('ANALIA');
    const ventas = await nivel('Ventas');
    expect((await modificarNivel(ventas.id, ['op', 'edicion', 'contactos', 'cobranzas', 'tarifario'], [], admin.id)).ok).toBe(true);
    const c = await db.cambio.findFirstOrThrow({ where: { entidad: 'nivel', entidadId: String(ventas.id) } });
    expect(c.detalle).toEqual([{ campo: 'Secciones', antes: 'Cobranzas, Contactos, Nueva OP, Planilla de edición', despues: 'Cobranzas, Contactos, Nueva OP, Planilla de edición, Tarifario' }]);
    expect((await modificarNivel(ventas.id, ['finanzas'], [], admin.id)).ok).toBe(false);
  });

  it('no deja el sistema sin nadie que administre usuarios', async () => {
    const admin = await usuarioDePrueba('ANALIA');
    const g = await nivel('Gerencia');
    const ag = await nivel('Administración general');
    // Sacarle el permiso a Gerencia no se puede: Administración general no tiene usuarios activos.
    const r = await modificarNivel(g.id, g.secciones, ['precios'], admin.id);
    expect(r.ok).toBe(false);
    await usuarioDePrueba('ADMIN2', 'Administración general');
    expect((await modificarNivel(g.id, g.secciones, ['precios'], admin.id)).ok).toBe(true);
    expect(ag.permisos).toContain('usuarios');
  });

  it('compararCambios solo informa lo que cambió', () => {
    expect(compararCambios({ a: 'x', b: 'y' }, { a: 'x', b: 'z' }, { a: 'A', b: 'B' })).toEqual([{ campo: 'B', antes: 'y', despues: 'z' }]);
    expect(compararCambios({ a: 'x' }, {}, { a: 'A' })).toEqual([]);
  });
});
