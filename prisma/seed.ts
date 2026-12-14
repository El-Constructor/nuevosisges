/**
 * Carga inicial: los niveles de usuario y el primer administrador.
 * Se puede correr más de una vez: no duplica nada ni pisa cambios hechos desde el sistema.
 *
 *   SEED_ADMIN_LOGIN=ANALIA SEED_ADMIN_NOMBRE="Analía" SEED_ADMIN_PASSWORD="..." npm run db:seed
 *
 * Si no se pasa SEED_ADMIN_PASSWORD, se genera una contraseña provisoria y se muestra una sola vez.
 */
import { PrismaClient } from '@prisma/client';
import { NIVELES_INICIALES } from '../src/lib/permisos';
import { GRUPOS_FIJOS } from '../src/lib/contactos/etiquetas';
import { PLANES_INICIALES } from '../src/lib/suscripciones/planes';
import { cifrarClave, generarClaveProvisoria, problemaConClave } from '../src/lib/clave';

const db = new PrismaClient();

async function main() {
  for (const n of NIVELES_INICIALES) {
    await db.nivel.upsert({ where: { nombre: n.nombre }, update: {}, create: n });
  }
  console.log(`Niveles: ${NIVELES_INICIALES.map((n) => n.nombre).join(', ')}.`);

  for (const g of GRUPOS_FIJOS) {
    await db.grupo.upsert({ where: { nombre: g.nombre }, update: { fijo: true }, create: { ...g, fijo: true } });
  }
  console.log(`Grupos fijos: ${GRUPOS_FIJOS.map((g) => g.nombre).join(', ')}.`);

  // Productores de hoy. La comisión de Elco es opcional: arranca apagada.
  const productores = [
    { nombre: 'Gerencia', generaComision: false },
    { nombre: 'Romina', generaComision: true },
    { nombre: 'Elco', generaComision: false },
    { nombre: 'Carolina', generaComision: true }, // suscripciones
  ];
  for (const p of productores) await db.productor.upsert({ where: { nombre: p.nombre }, update: {}, create: p });
  console.log(`Productores: ${productores.map((p) => p.nombre).join(', ')}.`);

  for (const { precios, ...plan } of PLANES_INICIALES) {
    const p = await db.plan.upsert({ where: { clave: plan.clave }, update: {}, create: { ...plan, producto: plan.producto } });
    for (const v of precios) {
      const desde = new Date(`${v.desde}T00:00:00Z`);
      await db.precioPlan.upsert({ where: { planId_desde: { planId: p.id, desde } }, update: {}, create: { planId: p.id, desde, precio: v.precio } });
    }
  }
  console.log(`Planes: ${PLANES_INICIALES.map((p) => p.nombre).join(', ')}.`);

  const login = (process.env.SEED_ADMIN_LOGIN ?? '').trim().toUpperCase();
  if (!login) {
    console.log('Sin SEED_ADMIN_LOGIN: no se crea administrador.');
    return;
  }
  if (await db.usuario.findUnique({ where: { login } })) {
    console.log(`El usuario ${login} ya existe: no se toca.`);
    return;
  }
  const nombre = process.env.SEED_ADMIN_NOMBRE?.trim() || login;
  let clave = process.env.SEED_ADMIN_PASSWORD ?? '';
  const provisoria = !clave;
  if (provisoria) clave = generarClaveProvisoria();
  else {
    const problema = problemaConClave(clave, login);
    if (problema) throw new Error(`SEED_ADMIN_PASSWORD: ${problema}`);
  }
  const gerencia = await db.nivel.findUniqueOrThrow({ where: { nombre: 'Gerencia' } });
  await db.usuario.create({ data: { login, nombre, nivelId: gerencia.id, claveHash: await cifrarClave(clave), debeCambiarClave: true } });
  console.log(`Administrador ${login} creado con nivel Gerencia.`);
  if (provisoria) console.log(`Contraseña provisoria (se muestra una sola vez): ${clave}`);
  console.log('Al primer ingreso el sistema pide elegir una contraseña propia.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
