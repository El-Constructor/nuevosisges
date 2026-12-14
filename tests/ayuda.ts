import { db } from '@/lib/db';
import { NIVELES_INICIALES } from '@/lib/permisos';
import { cifrarClave } from '@/lib/clave';

/** Vacía la base de pruebas y vuelve a cargar los niveles iniciales. */
export async function baseLimpia() {
  await db.$executeRawUnsafe('TRUNCATE aviso, orden_publicidad, precio_medida, version_lista, lista_precios, medida, edicion, feriado, parametro, suscripcion, precio_plan, plan, contacto_grupo, contacto, grupo, productor, cambio, registro_acceso, sesion, usuario, nivel RESTART IDENTITY CASCADE');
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

import { LISTAS, MEDIDAS } from '@/lib/publicidad/catalogo';

/** Medidas y listas de precios reales, y dos ediciones de prueba. */
export async function catalogoPublicidad() {
  for (const [producto, medidas] of Object.entries(MEDIDAS))
    for (const [orden, m] of medidas.entries()) await db.medida.create({ data: { ...m, producto: producto as never, orden } });
  for (const l of LISTAS) {
    const lista = await db.listaPrecios.create({ data: { clave: l.clave, nombre: l.nombre } });
    const v = await db.versionLista.create({ data: { listaId: lista.id, desde: new Date(`${l.desde}T00:00:00Z`) } });
    for (const [clave, p] of Object.entries(l.precios)) {
      const m = await db.medida.findUniqueOrThrow({ where: { producto_clave: { producto: l.producto as never, clave } } });
      await db.precioMedida.create({ data: { versionId: v.id, medidaId: m.id, precio: Array.isArray(p) ? p[0] : p, precioImpar: Array.isArray(p) ? p[1] : null } });
    }
  }
  const quincenal = await db.edicion.create({ data: { producto: 'EL_CONSTRUCTOR', tipo: 'QUINCENAL', nombre: 'Quincenal de prueba', fecha: new Date('2027-01-11T00:00:00Z'), paginasConPublicidad: 2 } });
  const especial = await db.edicion.create({ data: { producto: 'EL_CONSTRUCTOR', tipo: 'ESPECIAL', nombre: 'Especial de prueba', fecha: new Date('2027-05-03T00:00:00Z'), paginasConPublicidad: 48 } });
  const au = await db.edicion.create({ data: { producto: 'AREA_URBANA', tipo: 'AREA_URBANA', nombre: 'AU de prueba', fecha: new Date('2027-03-05T00:00:00Z'), paginasConPublicidad: 60 } });
  const medida = async (producto: string, clave: string) => (await db.medida.findUniqueOrThrow({ where: { producto_clave: { producto: producto as never, clave } } })).id;
  return { quincenal, especial, au, medida };
}
