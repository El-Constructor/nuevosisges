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
import { EDICIONES, FERIADOS, LISTAS, MEDIDAS } from '../src/lib/publicidad/catalogo';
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
    { nombre: 'Carolina', generaComision: true, vendePublicidad: false, vendeSuscripciones: true, suscVenta: 3, suscCobranza: 1, suscDebito: 4 }, // solo suscripciones
  ];
  for (const p of productores) await db.productor.upsert({ where: { nombre: p.nombre }, update: {}, create: p });
  // Si Carolina ya existía sin comisiones de suscripciones, se las pone (3 % venta, 1 % cobranza, 4 % débito).
  await db.productor.updateMany({ where: { nombre: 'Carolina', suscVenta: 0, suscCobranza: 0, suscDebito: 0 }, data: { suscVenta: 3, suscCobranza: 1, suscDebito: 4 } });
  // Carolina no vende publicidad: no aparece en las OP.
  await db.productor.updateMany({ where: { nombre: 'Carolina' }, data: { vendePublicidad: false, vendeSuscripciones: true } });
  console.log(`Productores: ${productores.map((p) => p.nombre).join(', ')}.`);

  for (const { precios, ...plan } of PLANES_INICIALES) {
    const p = await db.plan.upsert({ where: { clave: plan.clave }, update: {}, create: { ...plan, producto: plan.producto } });
    for (const v of precios) {
      const desde = new Date(`${v.desde}T00:00:00Z`);
      await db.precioPlan.upsert({ where: { planId_desde: { planId: p.id, desde } }, update: {}, create: { planId: p.id, desde, precio: v.precio } });
    }
  }
  console.log(`Planes: ${PLANES_INICIALES.map((p) => p.nombre).join(', ')}.`);

  // Publicidad: medidas, listas con su primera versión de precios, ediciones y feriados.
  for (const [producto, medidas] of Object.entries(MEDIDAS)) {
    for (const [orden, m] of medidas.entries()) {
      await db.medida.upsert({ where: { producto_clave: { producto: producto as never, clave: m.clave } }, update: {}, create: { ...m, producto: producto as never, orden } });
    }
  }
  for (const l of LISTAS) {
    const lista = await db.listaPrecios.upsert({ where: { clave: l.clave }, update: {}, create: { clave: l.clave, nombre: l.nombre, nota: l.nota } });
    const desde = new Date(`${l.desde}T00:00:00Z`);
    const existe = await db.versionLista.findUnique({ where: { listaId_desde: { listaId: lista.id, desde } } });
    if (existe) continue;
    const version = await db.versionLista.create({ data: { listaId: lista.id, desde, descripcion: 'Precios iniciales' } });
    for (const [clave, p] of Object.entries(l.precios)) {
      const medida = await db.medida.findUniqueOrThrow({ where: { producto_clave: { producto: l.producto as never, clave } } });
      await db.precioMedida.create({ data: { versionId: version.id, medidaId: medida.id, precio: Array.isArray(p) ? p[0] : p, precioImpar: Array.isArray(p) ? p[1] : null } });
    }
  }
  console.log(`Listas de precios: ${LISTAS.map((l) => l.nombre).join(', ')}.`);
  let nuevas = 0;
  for (const e of EDICIONES) {
    const fecha = new Date(`${e.fecha}T00:00:00Z`);
    if (await db.edicion.findFirst({ where: { producto: e.producto, tipo: e.tipo, nombre: e.nombre } })) continue;
    const d = (x?: string) => (x ? new Date(`${x}T00:00:00Z`) : null);
    await db.edicion.create({
      data: { producto: e.producto, tipo: e.tipo, nombre: e.nombre, anio: e.anio, numero: e.numero ?? null, fecha, fechaAConfirmar: !!e.aConfirmar, cierre: d(e.cierre), armadoDesde: d(e.armado?.[0]), armadoHasta: d(e.armado?.[1]), paginasConPublicidad: e.cp, paginasSinPublicidad: e.sp },
    });
    nuevas++;
  }
  console.log(`Ediciones nuevas: ${nuevas}.`);
  // Para seguir la numeración de OP de SisGes: OP_PROXIMO_NUMERO=13160 npm run db:seed
  // La última OP de SisGes es la 13153: la primera del sistema nuevo es la 13154.
  if (process.env.OP_PROXIMO_NUMERO) {
    await db.parametro.upsert({ where: { clave: 'op.proximoNumero' }, update: { valor: process.env.OP_PROXIMO_NUMERO }, create: { clave: 'op.proximoNumero', valor: process.env.OP_PROXIMO_NUMERO } });
  } else {
    await db.parametro.upsert({ where: { clave: 'op.proximoNumero' }, update: {}, create: { clave: 'op.proximoNumero', valor: '13154' } });
  }
  console.log(`Próxima OP: n.º ${(await db.parametro.findUniqueOrThrow({ where: { clave: 'op.proximoNumero' } })).valor} (o la siguiente a la última cargada).`);
  for (const [f, nombre] of FERIADOS) await db.feriado.upsert({ where: { fecha: new Date(`${f}T00:00:00Z`) }, update: {}, create: { fecha: new Date(`${f}T00:00:00Z`), nombre } });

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
