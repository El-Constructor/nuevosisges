import { db } from '@/lib/db';
import { NIVELES_INICIALES } from '@/lib/permisos';
import { cifrarClave } from '@/lib/clave';

/** Vacía la base de pruebas y vuelve a cargar los niveles iniciales. */
export async function baseLimpia() {
  await db.$executeRawUnsafe('TRUNCATE suscripcion, precio_plan, plan, contacto_grupo, contacto, grupo, productor, cambio, registro_acceso, sesion, usuario, nivel RESTART IDENTITY CASCADE');
  for (const n of NIVELES_INICIALES) await db.nivel.create({ data: n });
}

export async function nivel(nombre: string) {
  return db.nivel.findUniqueOrThrow({ where: { nombre } });
}

export const CLAVE = 'prueba12345';

export async function usuarioDePrueba(login: string, nombreNivel = 'Gerencia', extra: { activo?: boolean; debeCambiarClave?: boolean } = {}) {
  const n = await nivel(nombreNivel);
  return db.usuario.create({
    data: { login, nombre: login, nivelId: n.id, claveHash: await cifrarClave(CLAVE), debeCambiarClave: extra.debeCambiarClave ?? false, activo: extra.activo ?? true },
  });
}
