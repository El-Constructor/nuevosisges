import { createHash, randomBytes } from 'node:crypto';
import { db } from './db';

/** Una sesión dura una jornada de trabajo. */
export const DURACION_SESION_MS = 12 * 60 * 60 * 1000;
export { COOKIE_SESION } from './sesion-cookie';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function crearSesion(usuarioId: number, equipo: string | null, ahora = new Date()) {
  const token = randomBytes(32).toString('base64url');
  const expiraEn = new Date(ahora.getTime() + DURACION_SESION_MS);
  await db.sesion.create({ data: { tokenHash: hashToken(token), usuarioId, equipo, creadaEn: ahora, expiraEn } });
  return { token, expiraEn };
}

/** Devuelve el usuario de una sesión vigente, con su nivel, o null. */
export async function usuarioDeSesion(token: string | undefined, ahora = new Date()) {
  if (!token) return null;
  const sesion = await db.sesion.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { usuario: { include: { nivel: true } } },
  });
  if (!sesion || sesion.cerradaEn || sesion.expiraEn <= ahora || !sesion.usuario.activo) return null;
  return sesion.usuario;
}

export async function cerrarSesion(token: string, ahora = new Date()) {
  const sesion = await db.sesion.findUnique({ where: { tokenHash: hashToken(token) }, include: { usuario: true } });
  if (!sesion || sesion.cerradaEn) return;
  await db.$transaction([
    db.sesion.update({ where: { id: sesion.id }, data: { cerradaEn: ahora } }),
    db.registroAcceso.create({
      data: { usuarioId: sesion.usuarioId, login: sesion.usuario.login, accion: 'CIERRE', equipo: sesion.equipo, fecha: ahora },
    }),
  ]);
}

/** Cierra todas las sesiones abiertas de un usuario (al desactivarlo o cambiar su contraseña). */
export async function cerrarSesionesDe(usuarioId: number, ahora = new Date(), salvoToken?: string) {
  await db.sesion.updateMany({
    where: { usuarioId, cerradaEn: null, ...(salvoToken ? { NOT: { tokenHash: hashToken(salvoToken) } } : {}) },
    data: { cerradaEn: ahora },
  });
}
