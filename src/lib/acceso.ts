import { db } from './db';
import { verificarClave } from './clave';
import { crearSesion } from './sesion';

export const MAX_INTENTOS = 5;
export const VENTANA_BLOQUEO_MS = 15 * 60 * 1000;

export type ResultadoIngreso =
  | { ok: true; token: string; expiraEn: Date; debeCambiarClave: boolean }
  | { ok: false; error: string };

/**
 * Ingreso con usuario y contraseña.
 * - El mensaje de error es el mismo si el usuario no existe o la contraseña está mal.
 * - Tras 5 intentos fallidos en 15 minutos, el usuario queda bloqueado hasta que pase ese tiempo.
 * - Cada intento queda en el control horario.
 */
export async function ingresar(loginEscrito: string, clave: string, equipo: string | null, ahora = new Date()): Promise<ResultadoIngreso> {
  const login = loginEscrito.trim().toUpperCase();
  if (!login || !clave) return { ok: false, error: 'Escribí tu usuario y tu contraseña.' };

  const desde = new Date(ahora.getTime() - VENTANA_BLOQUEO_MS);
  const fallidos = await db.registroAcceso.count({ where: { login, accion: 'FALLIDO', fecha: { gte: desde } } });
  if (fallidos >= MAX_INTENTOS) {
    return { ok: false, error: 'Demasiados intentos fallidos. Esperá 15 minutos o pedí a un administrador que revise tu usuario.' };
  }

  const usuario = await db.usuario.findUnique({ where: { login } });
  const claveOk = usuario ? await verificarClave(clave, usuario.claveHash) : false;
  if (!usuario || !claveOk || !usuario.activo) {
    await db.registroAcceso.create({ data: { usuarioId: usuario?.id ?? null, login, accion: 'FALLIDO', equipo, fecha: ahora } });
    return { ok: false, error: usuario && claveOk && !usuario.activo ? 'Este usuario está desactivado.' : 'Usuario o contraseña incorrectos.' };
  }

  const { token, expiraEn } = await crearSesion(usuario.id, equipo, ahora);
  await db.registroAcceso.create({ data: { usuarioId: usuario.id, login, accion: 'INICIO', equipo, fecha: ahora } });
  return { ok: true, token, expiraEn, debeCambiarClave: usuario.debeCambiarClave };
}
