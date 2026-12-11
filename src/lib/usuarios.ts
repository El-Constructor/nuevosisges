import { z } from 'zod';
import { db } from './db';
import { cifrarClave, generarClaveProvisoria, problemaConClave, verificarClave } from './clave';
import { compararCambios, registrarCambio } from './cambios';
import { cerrarSesionesDe } from './sesion';

const esquemaAlta = z.object({
  login: z.string().trim().min(2, 'El usuario tiene que tener al menos 2 letras.').max(20).regex(/^[A-Za-zÑñ0-9._-]+$/, 'El usuario solo puede tener letras, números, punto, guion y guion bajo.'),
  nombre: z.string().trim().min(2, 'Falta el nombre.').max(80),
  nivelId: z.coerce.number().int().positive('Elegí un nivel.'),
});

export type Resultado<T = undefined> = { ok: true; valor: T } | { ok: false; error: string };

/** Da de alta un usuario con una contraseña provisoria, que se muestra una sola vez. */
export async function crearUsuario(datos: unknown, hechoPor: number | null): Promise<Resultado<{ id: number; claveProvisoria: string }>> {
  const p = esquemaAlta.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const login = p.data.login.toUpperCase();
  if (await db.usuario.findUnique({ where: { login } })) return { ok: false, error: `Ya existe el usuario ${login}.` };
  if (!(await db.nivel.findUnique({ where: { id: p.data.nivelId } }))) return { ok: false, error: 'El nivel elegido no existe.' };

  const claveProvisoria = generarClaveProvisoria();
  const claveHash = await cifrarClave(claveProvisoria);
  const usuario = await db.$transaction(async (tx) => {
    const u = await tx.usuario.create({ data: { login, nombre: p.data.nombre, nivelId: p.data.nivelId, claveHash, debeCambiarClave: true } });
    await registrarCambio(tx, {
      usuarioId: hechoPor,
      entidad: 'usuario',
      entidadId: u.id,
      accion: 'alta',
      detalle: [{ campo: 'Usuario', antes: null, despues: `${login} (${p.data.nombre})` }],
    });
    return u;
  });
  return { ok: true, valor: { id: usuario.id, claveProvisoria } };
}

const esquemaModificacion = z.object({
  nombre: z.string().trim().min(2).max(80).optional(),
  nivelId: z.coerce.number().int().positive().optional(),
  activo: z.boolean().optional(),
});

/** Cambia nombre, nivel o estado. Desactivar cierra sus sesiones; nadie puede desactivarse a sí mismo. */
export async function modificarUsuario(id: number, datos: unknown, hechoPor: number): Promise<Resultado> {
  const p = esquemaModificacion.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const antes = await db.usuario.findUnique({ where: { id }, include: { nivel: true } });
  if (!antes) return { ok: false, error: 'El usuario no existe.' };
  if (p.data.activo === false && id === hechoPor) return { ok: false, error: 'No podés desactivar tu propio usuario.' };

  let nivelNombre: string | undefined;
  if (p.data.nivelId !== undefined) {
    const nivel = await db.nivel.findUnique({ where: { id: p.data.nivelId } });
    if (!nivel) return { ok: false, error: 'El nivel elegido no existe.' };
    nivelNombre = nivel.nombre;
  }

  const detalle = compararCambios(
    { nombre: antes.nombre, nivel: antes.nivel.nombre, activo: antes.activo ? 'Activo' : 'Inactivo' },
    {
      ...(p.data.nombre !== undefined ? { nombre: p.data.nombre } : {}),
      ...(nivelNombre !== undefined ? { nivel: nivelNombre } : {}),
      ...(p.data.activo !== undefined ? { activo: p.data.activo ? 'Activo' : 'Inactivo' } : {}),
    },
    { nombre: 'Nombre', nivel: 'Nivel', activo: 'Estado' },
  );

  await db.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id }, data: p.data });
    await registrarCambio(tx, { usuarioId: hechoPor, entidad: 'usuario', entidadId: id, accion: 'modificacion', detalle });
  });
  if (p.data.activo === false) await cerrarSesionesDe(id);
  return { ok: true, valor: undefined };
}

/** El usuario cambia su propia contraseña. Cierra sus otras sesiones abiertas. */
export async function cambiarClave(id: number, actual: string, nueva: string, tokenActual?: string): Promise<Resultado> {
  const u = await db.usuario.findUnique({ where: { id } });
  if (!u) return { ok: false, error: 'El usuario no existe.' };
  if (!(await verificarClave(actual, u.claveHash))) return { ok: false, error: 'La contraseña actual no es correcta.' };
  if (actual === nueva) return { ok: false, error: 'La contraseña nueva tiene que ser distinta de la actual.' };
  const problema = problemaConClave(nueva, u.login);
  if (problema) return { ok: false, error: problema };

  await db.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id }, data: { claveHash: await cifrarClave(nueva), debeCambiarClave: false } });
    await registrarCambio(tx, { usuarioId: id, entidad: 'usuario', entidadId: id, accion: 'cambio_clave', detalle: [{ campo: 'Contraseña', antes: null, despues: 'cambiada' }] });
  });
  await cerrarSesionesDe(id, new Date(), tokenActual);
  return { ok: true, valor: undefined };
}

/** Un administrador genera una contraseña provisoria nueva (por ejemplo, si alguien la olvidó). */
export async function blanquearClave(id: number, hechoPor: number): Promise<Resultado<{ claveProvisoria: string }>> {
  const u = await db.usuario.findUnique({ where: { id } });
  if (!u) return { ok: false, error: 'El usuario no existe.' };
  const claveProvisoria = generarClaveProvisoria();
  await db.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id }, data: { claveHash: await cifrarClave(claveProvisoria), debeCambiarClave: true } });
    await registrarCambio(tx, { usuarioId: hechoPor, entidad: 'usuario', entidadId: id, accion: 'blanqueo_clave', detalle: [{ campo: 'Contraseña', antes: null, despues: 'provisoria nueva' }] });
  });
  await cerrarSesionesDe(id);
  return { ok: true, valor: { claveProvisoria } };
}
