import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { MAX_INTENTOS, VENTANA_BLOQUEO_MS, ingresar } from '@/lib/acceso';
import { cerrarSesion, cerrarSesionesDe, usuarioDeSesion, DURACION_SESION_MS } from '@/lib/sesion';
import { baseLimpia, CLAVE, usuarioDePrueba } from './ayuda';

describe('ingreso y sesiones', () => {
  beforeEach(baseLimpia);

  it('ingresa sin importar mayúsculas en el usuario y registra el inicio', async () => {
    await usuarioDePrueba('ANALIA');
    const r = await ingresar('  analia ', CLAVE, 'navegador de prueba');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const u = await usuarioDeSesion(r.token);
    expect(u?.login).toBe('ANALIA');
    expect(u?.nivel.nombre).toBe('Gerencia');
    const reg = await db.registroAcceso.findMany();
    expect(reg.map((x) => x.accion)).toEqual(['INICIO']);
    // En la base se guarda solo el hash del token.
    expect(await db.sesion.count({ where: { tokenHash: r.token } })).toBe(0);
  });

  it('da el mismo mensaje si el usuario no existe o la contraseña está mal', async () => {
    await usuarioDePrueba('ANALIA');
    const a = await ingresar('ANALIA', 'otraClave999', null);
    const b = await ingresar('NADIE', 'otraClave999', null);
    expect(a).toEqual(b);
    expect(await db.registroAcceso.count({ where: { accion: 'FALLIDO' } })).toBe(2);
  });

  it('bloquea tras 5 intentos fallidos y libera a los 15 minutos', async () => {
    await usuarioDePrueba('ANALIA');
    const t0 = new Date('2027-01-11T12:00:00Z');
    for (let i = 0; i < MAX_INTENTOS; i++) await ingresar('ANALIA', 'mala1234567', null, new Date(t0.getTime() + i * 1000));
    const bloqueado = await ingresar('ANALIA', CLAVE, null, new Date(t0.getTime() + 60_000));
    expect(bloqueado.ok).toBe(false);
    if (!bloqueado.ok) expect(bloqueado.error).toMatch(/Demasiados intentos/);
    const despues = await ingresar('ANALIA', CLAVE, null, new Date(t0.getTime() + VENTANA_BLOQUEO_MS + 10_000));
    expect(despues.ok).toBe(true);
  });

  it('no deja entrar a un usuario desactivado', async () => {
    await usuarioDePrueba('ANALIA', 'Gerencia', { activo: false });
    const r = await ingresar('ANALIA', CLAVE, null);
    expect(r).toEqual({ ok: false, error: 'Este usuario está desactivado.' });
  });

  it('avisa si tiene que cambiar la contraseña provisoria', async () => {
    await usuarioDePrueba('ROMINA', 'Ventas', { debeCambiarClave: true });
    const r = await ingresar('ROMINA', CLAVE, null);
    expect(r.ok && r.debeCambiarClave).toBe(true);
  });

  it('la sesión vence a las 12 horas y se puede cerrar', async () => {
    await usuarioDePrueba('ANALIA');
    const t0 = new Date('2027-01-11T12:00:00Z');
    const r = await ingresar('ANALIA', CLAVE, null, t0);
    if (!r.ok) throw new Error(r.error);
    expect(await usuarioDeSesion(r.token, new Date(t0.getTime() + DURACION_SESION_MS - 1000))).not.toBeNull();
    expect(await usuarioDeSesion(r.token, new Date(t0.getTime() + DURACION_SESION_MS + 1000))).toBeNull();

    const r2 = await ingresar('ANALIA', CLAVE, null);
    if (!r2.ok) throw new Error(r2.error);
    await cerrarSesion(r2.token);
    expect(await usuarioDeSesion(r2.token)).toBeNull();
    expect(await db.registroAcceso.count({ where: { accion: 'CIERRE' } })).toBe(1);
  });

  it('cerrar las sesiones de alguien puede respetar la actual', async () => {
    const u = await usuarioDePrueba('ANALIA');
    const a = await ingresar('ANALIA', CLAVE, 'pc oficina');
    const b = await ingresar('ANALIA', CLAVE, 'notebook');
    if (!a.ok || !b.ok) throw new Error('no ingresó');
    await cerrarSesionesDe(u.id, new Date(), b.token);
    expect(await usuarioDeSesion(a.token)).toBeNull();
    expect(await usuarioDeSesion(b.token)).not.toBeNull();
  });

  it('un token inventado no sirve', async () => {
    expect(await usuarioDeSesion('token-inventado')).toBeNull();
    expect(await usuarioDeSesion(undefined)).toBeNull();
  });
});
