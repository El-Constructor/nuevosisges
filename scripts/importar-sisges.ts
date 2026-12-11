/**
 * Importa contactos desde los archivos que deja scripts/sisges/exportar-sisges.bat.
 *
 *   npm run importar:sisges -- --carpeta ruta/a/exportacion            (solo muestra el informe)
 *   npm run importar:sisges -- --carpeta ruta/a/exportacion --confirmar (importa)
 *
 * Opciones:
 *   --desde AAAA-MM-DD   trae contactos con órdenes desde esa fecha (por defecto 2023-01-01)
 *   --sin-altas          no trae los dados de alta desde esa fecha que no tengan órdenes
 *   --sin-grupos         no trae a los de PROSPECTOS, COLABORADORES y ACUERDOS CÁMARAS sin órdenes
 *
 * Se puede correr más de una vez: los contactos ya importados (mismo C_IDCON) no se tocan.
 * El informe completo, con nombres de clientes, queda en la carpeta de exportación: no subirlo a GitHub.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { leerTabla } from '../src/lib/importacion/leer';
import { planificar, type Informe } from '../src/lib/importacion/sisges';
import { GRUPOS_FIJOS } from '../src/lib/contactos/etiquetas';
import { paresDuplicados } from '../src/lib/contactos/duplicados';

const args = process.argv.slice(2);
const opcion = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const carpeta = resolve(opcion('--carpeta') ?? 'exportacion');
const desde = opcion('--desde') ?? '2023-01-01';
const confirmar = args.includes('--confirmar');
if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) throw new Error('--desde tiene que ser una fecha AAAA-MM-DD.');

function leer(nombre: string) {
  const ruta = join(carpeta, `${nombre}.txt`);
  if (!existsSync(ruta)) throw new Error(`Falta ${ruta}. Corré antes scripts/sisges/exportar-sisges.bat en el servidor de SisGes.`);
  return leerTabla(readFileSync(ruta, 'utf8'));
}

function textoInforme(inf: Informe, duplicados: number) {
  const n = (x: number) => x.toLocaleString('es-AR');
  const l: string[] = [];
  l.push(`Criterio: órdenes desde ${desde}${args.includes('--sin-altas') ? '' : ', altas desde esa fecha'}${args.includes('--sin-grupos') ? '' : ', PROSPECTOS / COLABORADORES / ACUERDOS CÁMARAS'}.`);
  l.push(`Contactos en SisGes: ${n(inf.leidos)}. A importar: ${n(inf.importados)}.`);
  for (const [m, c] of Object.entries(inf.porMotivo)) l.push(`  · por ${m}: ${n(c)}`);
  l.push(`Quedan en SisGes: ${n(inf.descartados.sinActividad)} sin actividad desde ${desde}, ${n(inf.descartados.baja)} dados de baja, ${n(inf.descartados.sinNombre)} sin nombre.`);
  l.push(`Tipo de cliente: ${n(inf.roles.PUBLICIDAD)} publicidad, ${n(inf.roles.SUSCRIPTOR)} suscriptores, ${n(inf.roles.AGENCIA)} agencias.`);
  l.push(`Posibles duplicados entre los importados: ${n(duplicados)} pares (se unen desde Contactos → Revisar duplicados).`);
  l.push(`Documento inválido (hay que corregirlo al editar la ficha): ${n(inf.documentoInvalido.length)}.`);
  l.push(`Sin documento siendo anunciante, agencia o suscriptor: ${n(inf.faltaDocumento.length)}.`);
  if (inf.codigosRepetidos.length) l.push(`Códigos repetidos (se asigna uno nuevo): ${inf.codigosRepetidos.join(', ')}.`);
  const sinProd = Object.entries(inf.productoresSinAsignar).sort((a, b) => b[1] - a[1]);
  if (sinProd.length) l.push(`Productores de SisGes que ya no están (quedan sin productor): ${sinProd.map(([p, c]) => `${p} (${n(c)})`).join(', ')}.`);
  l.push(`Grupos: ${Object.keys(inf.grupos).length}.`);
  for (const [g, c] of Object.entries(inf.grupos).sort((a, b) => b[1] - a[1]).slice(0, 25)) l.push(`  · ${g}: ${n(c)}`);
  l.push('Control de agencias (las que más órdenes tienen como agencia; si no son agencias, avisar antes de importar):');
  for (const a of inf.agencias) l.push(`  · ${a.razonSocial}: ${n(a.ordenes)} órdenes`);
  return l.join('\n');
}

async function main() {
  const db = new PrismaClient();
  try {
    const tablas = { contactos: leer('contactos'), clientes: leer('clientes'), actividades: leer('actividades'), movimientos: leer('movimientos') };
    const productores = await db.productor.findMany();
    const { contactos, informe } = planificar(tablas, { desde, incluirAltasRecientes: !args.includes('--sin-altas'), incluirGruposFijos: !args.includes('--sin-grupos') }, productores.map((p) => p.nombre));
    const duplicados = paresDuplicados(contactos.map((c) => ({ id: c.sisgesIdContacto, razonSocial: c.razonSocial, documento: c.documento }))).length;
    const resumen = textoInforme(informe, duplicados);
    console.log(resumen);

    const detalle = [
      resumen, '', 'DOCUMENTOS INVÁLIDOS', ...informe.documentoInvalido.map((d) => `${d.razonSocial}\t${d.documento}`),
      '', 'SIN DOCUMENTO', ...informe.faltaDocumento.map((d) => `${d.razonSocial}\t${d.roles.join(', ')}`),
    ].join('\n');
    writeFileSync(join(carpeta, 'informe-importacion.txt'), detalle, 'utf8');
    console.log(`\nInforme completo: ${join(carpeta, 'informe-importacion.txt')}`);

    if (!confirmar) {
      console.log('\nNo se importó nada. Si el informe está bien, correr de nuevo agregando --confirmar.');
      return;
    }

    const yaEstan = new Set((await db.contacto.findMany({ where: { sisgesIdContacto: { not: null } }, select: { sisgesIdContacto: true } })).map((c) => c.sisgesIdContacto));
    const codigosEnUso = new Set((await db.contacto.findMany({ where: { codigo: { not: null } }, select: { codigo: true } })).map((c) => c.codigo));
    const nuevos = contactos.filter((c) => !yaEstan.has(c.sisgesIdContacto));

    // Grupos: los fijos ya existen; el resto se crea.
    const fijos = new Set<string>(GRUPOS_FIJOS.map((g) => g.nombre));
    for (const g of GRUPOS_FIJOS) await db.grupo.upsert({ where: { nombre: g.nombre }, update: { fijo: true }, create: { ...g, fijo: true } });
    const nombresGrupo = [...new Set(nuevos.flatMap((c) => c.grupos))];
    for (const nombre of nombresGrupo) if (!fijos.has(nombre)) await db.grupo.upsert({ where: { nombre }, update: {}, create: { nombre } });
    const grupoId = new Map((await db.grupo.findMany()).map((g) => [g.nombre, g.id]));
    const productorId = new Map(productores.map((p) => [p.nombre, p.id]));

    let hechos = 0;
    for (let i = 0; i < nuevos.length; i += 500) {
      const lote = nuevos.slice(i, i + 500);
      await db.$transaction(async (tx) => {
        for (const c of lote) {
          const codigo = c.codigo && !codigosEnUso.has(c.codigo) ? c.codigo : null;
          if (codigo) codigosEnUso.add(codigo);
          const { grupos, productor, motivo: _motivo, creadoEn, ...datos } = c;
          const creado = await tx.contacto.create({
            data: {
              ...datos,
              codigo,
              productorId: productor ? productorId.get(productor) ?? null : null,
              ...(creadoEn ? { creadoEn } : {}),
              grupos: { create: grupos.map((g) => ({ grupoId: grupoId.get(g)! })) },
            },
          });
          await tx.cambio.create({ data: { entidad: 'contacto', entidadId: String(creado.id), accion: 'importacion', detalle: [{ campo: 'Contacto', antes: null, despues: `importado de SisGes (C_IDCON ${c.sisgesIdContacto})` }] } });
        }
      }, { timeout: 120_000 });
      hechos += lote.length;
      console.log(`Importados ${hechos.toLocaleString('es-AR')} de ${nuevos.length.toLocaleString('es-AR')}...`);
    }
    // Los que no tenían código en SisGes reciben el próximo número libre.
    await db.$executeRaw`
      WITH base AS (SELECT COALESCE(MAX(codigo::int), 0) AS m FROM contacto WHERE codigo ~ '^[0-9]{1,9}$'),
      sin AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS n FROM contacto WHERE codigo IS NULL)
      UPDATE contacto c SET codigo = (base.m + sin.n)::text FROM base, sin WHERE c.id = sin.id`;
    console.log(`\nListo: ${nuevos.length.toLocaleString('es-AR')} contactos importados${yaEstan.size ? `; ${contactos.length - nuevos.length} ya estaban y no se tocaron` : ''}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
