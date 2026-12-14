/**
 * Importa los suscriptores actuales desde la planilla de Drive
 * (PLANILLA_suscriptores tradicionales_DEBITOS_MARCADOS), descargada como Excel (.xlsx).
 *
 *   npm run importar:suscriptores -- --archivo planilla.xlsx [--sisges ruta/a/exportacion]              (solo informe)
 *   npm run importar:suscriptores -- --archivo planilla.xlsx [--sisges ruta/a/exportacion] --confirmar  (importa)
 *   Opcional: --colppy clientes-colppy.xlsx (o .csv), el listado de clientes descargado de Colppy.
 *
 * - Pestañas que lee: la de TRADICIONALES (transferencia) y la de DÉBITOS (Mercado Pago).
 * - Forma de entrega por el color de la fila: amarillo = moto; azul fuerte = Correo Argentino; el resto = Gestiones Globales.
 * - Con --sisges (la carpeta que deja exportar-sisges.bat) busca el CUIT/DNI de cada uno en SisGes;
 *   con --colppy, los que no aparecen en SisGes (o aparecen sin documento) se buscan en los clientes de Colppy.
 * - Si el contacto ya existe (mismo documento, mismo C_IDCON o mismo nombre), le suma el rol de suscriptor en vez de duplicarlo.
 * - Se puede correr más de una vez: no repite suscripciones (mismo plan y vencimiento).
 * - El informe tiene nombres de clientes: queda al lado del Excel, no subirlo a GitHub.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { PrismaClient } from '@prisma/client';
import { leerHoja, type Color, type FilaPlanilla, type SuscriptorPlanilla } from '../src/lib/importacion/planilla';
import { leerTabla } from '../src/lib/importacion/leer';
import { buscarEnSisges, candidatosColppy, candidatosSisges, type CandidatoSisges } from '../src/lib/importacion/suscriptores';
import { claveNombre, documentoBase, soloNumeros } from '../src/lib/contactos/normalizar';
import { errorCuit } from '../src/lib/contactos/documento';
import { nombreEntrega } from '../src/lib/contactos/etiquetas';

const args = process.argv.slice(2);
const opcion = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const archivo = opcion('--archivo');
if (!archivo) throw new Error('Falta --archivo: el Excel descargado de Drive (Archivo → Descargar → Microsoft Excel).');
const carpetaSisges = opcion('--sisges');
const archivoColppy = opcion('--colppy');
const confirmar = args.includes('--confirmar');
const hoy = opcion('--hoy') ?? new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

function colorDe(celda: ExcelJS.Cell): Color {
  const f = celda.fill as ExcelJS.FillPattern | undefined;
  const argb = f?.type === 'pattern' ? f.fgColor?.argb : undefined;
  if (!argb || argb.length < 6) return null;
  const hex = argb.slice(-6);
  return { r: parseInt(hex.slice(0, 2), 16) / 255, g: parseInt(hex.slice(2, 4), 16) / 255, b: parseInt(hex.slice(4, 6), 16) / 255 };
}

async function leerExcel(ruta: string) {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(ruta);
  const out: SuscriptorPlanilla[] = [];
  const hojas: string[] = [];
  for (const hoja of libro.worksheets) {
    const nombre = hoja.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    const modalidad = nombre.includes('TRADICIONAL') ? 'TRANSFERENCIA' : nombre.includes('DEBITO') ? 'DEBITO' : null;
    if (!modalidad) continue;
    hojas.push(hoja.name);
    const filas: FilaPlanilla[] = [];
    hoja.eachRow({ includeEmpty: false }, (fila, numero) => {
      const valores: string[] = [];
      for (let c = 1; c <= Math.max(fila.cellCount, 8); c++) valores.push(fila.getCell(c).text ?? '');
      filas.push({ numero, valores, color: colorDe(fila.getCell(1)) });
    });
    out.push(...leerHoja(hoja.name, filas, modalidad, hoy));
  }
  if (!hojas.length) throw new Error('No encontré pestañas de TRADICIONALES ni de DÉBITOS en el Excel.');
  return { suscriptores: out, hojas };
}

function cargarSisges(): CandidatoSisges[] {
  if (!carpetaSisges) return [];
  const leer = (n: string) => {
    const r = join(resolve(carpetaSisges), `${n}.txt`);
    if (!existsSync(r)) throw new Error(`Falta ${r}.`);
    return leerTabla(readFileSync(r, 'utf8'));
  };
  return candidatosSisges(leer('contactos'), leer('clientes'));
}

/** Listado de clientes de Colppy: Excel (primera hoja) o CSV. */
async function cargarColppy(): Promise<CandidatoSisges[]> {
  if (!archivoColppy) return [];
  const ruta = resolve(archivoColppy);
  if (!existsSync(ruta)) throw new Error(`No existe ${ruta}.`);
  if (/\.xlsx$/i.test(ruta)) {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.readFile(ruta);
    const hoja = libro.worksheets[0];
    const filas: string[][] = [];
    hoja.eachRow({ includeEmpty: false }, (fila) => {
      const v: string[] = [];
      for (let c = 1; c <= fila.cellCount; c++) v.push((fila.getCell(c).text ?? '').replace(/[\t\r\n]+/g, ' '));
      filas.push(v);
    });
    return candidatosColppy(leerTabla(filas.map((f) => f.join('\t')).join('\n')));
  }
  return candidatosColppy(leerTabla(readFileSync(ruta, 'utf8')));
}

const fecha = (iso: string) => new Date(`${iso}T00:00:00Z`);
function restarMeses(iso: string, meses: number) {
  const d = fecha(iso);
  d.setUTCMonth(d.getUTCMonth() - meses);
  d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

async function main() {
  const db = new PrismaClient();
  try {
    const { suscriptores, hojas } = await leerExcel(resolve(archivo!));
    const candidatos = cargarSisges();
    const colppy = await cargarColppy();
    const planes = new Map((await db.plan.findMany()).map((p) => [p.clave, p]));
    const carolina = await db.productor.findUnique({ where: { nombre: 'Carolina' } });
    const existentes = await db.contacto.findMany({ select: { id: true, razonSocial: true, claveNombre: true, documentoBase: true, sisgesIdContacto: true } });

    type Plan = { s: SuscriptorPlanilla; documento: string | null; tipoDocumento: 'CUIT' | 'CUIL' | 'DNI' | null; condicionIva: ReturnType<typeof candidatosColppy>[number]['condicionIva'] | null; sisgesId: number | null; contactoId: number | null; via: string };
    const plan: Plan[] = [];
    const lineas: string[] = [];
    let porMail = 0, porNombre = 0, porColppy = 0, sinDoc = 0, yaExistian = 0;
    const vistos = new Map<string, string>();
    const repetidos: string[] = [];

    for (const s of suscriptores) {
      const k = claveNombre(s.razonSocial);
      if (vistos.has(k)) repetidos.push(`${s.razonSocial} (${vistos.get(k)} y ${s.hoja} fila ${s.fila})`);
      else vistos.set(k, `${s.hoja} fila ${s.fila}`);

      const m = candidatos.length ? buscarEnSisges(s.razonSocial, (s.email ?? '').split(/;\s*/), candidatos) : null;
      if (m?.candidato.documento && m.por === 'mail') porMail++;
      if (m?.candidato.documento && m.por === 'nombre') porNombre++;
      // Si SisGes no lo tiene (o no tiene su documento), se busca en los clientes de Colppy.
      const mc = !m?.candidato.documento && colppy.length ? buscarEnSisges(s.razonSocial, (s.email ?? '').split(/;\s*/), colppy) : null;
      if (mc?.candidato.documento) porColppy++;
      const documento = m?.candidato.documento ?? mc?.candidato.documento ?? null;
      const condicionIva = mc?.candidato.condicionIva ?? null;
      let tipoDocumento: Plan['tipoDocumento'] = null;
      if (documento) {
        const d = soloNumeros(documento);
        tipoDocumento = d.length === 11 ? (['20', '23', '24', '27'].includes(d.slice(0, 2)) ? 'CUIL' : 'CUIT') : 'DNI';
        if (d.length === 11 && errorCuit(d)) s.avisos.push('el CUIT de SisGes no es válido: revisarlo');
      } else {
        sinDoc++;
        s.avisos.push('falta documento');
      }
      const base = documentoBase(documento);
      const existente =
        existentes.find((e) => m && e.sisgesIdContacto === m.candidato.idContacto) ??
        existentes.find((e) => base && e.documentoBase === base) ??
        existentes.find((e) => e.claveNombre === k) ??
        null;
      if (existente) yaExistian++;
      plan.push({ s, documento, tipoDocumento, condicionIva, sisgesId: m?.candidato.idContacto ?? null, contactoId: existente?.id ?? null, via: m?.candidato.documento ? `SisGes por ${m.por}` : mc?.candidato.documento ? `Colppy por ${mc.por}` : 'sin documento' });
      lineas.push([s.hoja, s.fila, s.razonSocial, s.plan ?? '?', s.vencimiento ?? '?', nombreEntrega(s.formaEntrega), documento ? `${documento} (${documento && (m?.candidato.documento ? 'SisGes' : 'Colppy')})` : '—', existente ? `ya existe (#${existente.id})` : 'nuevo', s.avisos.join('; ')].join('\t'));
    }

    const cuenta = <T extends string>(f: (p: Plan) => T) => Object.entries(plan.reduce<Record<string, number>>((a, p) => ((a[f(p)] = (a[f(p)] ?? 0) + 1), a), {})).map(([k, v]) => `${k}: ${v}`).join(', ');
    const resumen = [
      `Pestañas leídas: ${hojas.join(', ')}. Suscriptores: ${plan.length}.`,
      `Por pestaña: ${cuenta((p) => p.s.hoja)}.`,
      `Forma de entrega: ${cuenta((p) => nombreEntrega(p.s.formaEntrega))}.`,
      `Planes: ${cuenta((p) => (p.s.plan ? planes.get(p.s.plan)?.nombre ?? p.s.plan : 'sin plan'))}.`,
      candidatos.length || colppy.length ? `Documento encontrado: en SisGes ${porMail} por mail y ${porNombre} por nombre; en Colppy ${porColppy}; sin documento: ${sinDoc}.` : `Sin --sisges ni --colppy: los ${plan.length} quedan sin documento (se completa después).`,
      `Ya existían en el sistema: ${yaExistian}; nuevos: ${plan.length - yaExistian}.`,
      `Vencidas a hoy (${hoy}): ${plan.filter((p) => p.s.vencimiento && p.s.vencimiento < hoy).length}.`,
      `Con algo para revisar: ${plan.filter((p) => p.s.avisos.some((a) => a !== 'falta documento')).length}.`,
      repetidos.length ? `Aparecen dos veces: ${repetidos.join('; ')}.` : 'Nadie aparece dos veces.',
      carolina ? 'Productora: Carolina.' : 'Atención: no existe la productora Carolina (correr npm run db:seed); quedan sin productor.',
    ].join('\n');
    console.log(resumen);
    const informe = join(dirname(resolve(archivo!)), 'informe-suscriptores.txt');
    writeFileSync(informe, `${resumen}\n\nPESTAÑA\tFILA\tCLIENTE\tPLAN\tVENCE\tENTREGA\tDOCUMENTO\tEN EL SISTEMA\tREVISAR\n${lineas.join('\n')}\n`, 'utf8');
    console.log(`\nDetalle fila por fila: ${informe}`);

    const sinPlan = plan.filter((p) => !p.s.plan || !p.s.vencimiento);
    if (!confirmar) {
      console.log(`\nNo se importó nada.${sinPlan.length ? ` ${sinPlan.length} filas sin plan o sin vencimiento no se van a importar hasta corregirlas en la planilla.` : ''} Si está bien, correr de nuevo con --confirmar.`);
      return;
    }

    let creados = 0, actualizados = 0, suscripciones = 0, salteadas = 0;
    for (const p of plan) {
      const s = p.s;
      if (!s.plan || !s.vencimiento) { salteadas++; continue; }
      const pl = planes.get(s.plan);
      if (!pl) throw new Error(`No existe el plan ${s.plan}: correr npm run db:seed.`);
      await db.$transaction(async (tx) => {
        let contactoId = p.contactoId;
        if (contactoId) {
          const c = await tx.contacto.findUniqueOrThrow({ where: { id: contactoId } });
          const completar = Object.fromEntries(
            Object.entries({ domicilio: s.domicilio, codigoPostal: s.codigoPostal, localidad: s.localidad, provincia: s.provincia, titular: s.titular, email: s.email, documento: p.documento, tipoDocumento: p.tipoDocumento, documentoBase: documentoBase(p.documento), condicionIva: p.condicionIva })
              .filter(([k, v]) => v && !c[k as keyof typeof c]),
          );
          const cambia = Object.keys(completar).length > 0 || !c.roles.includes('SUSCRIPTOR') || c.formaEntrega !== s.formaEntrega || !c.activo || (!c.sisgesIdContacto && !!p.sisgesId);
          if (cambia) {
            await tx.contacto.update({ where: { id: contactoId }, data: { ...completar, roles: [...new Set([...c.roles, 'SUSCRIPTOR' as const])], formaEntrega: s.formaEntrega, activo: true, ...(c.sisgesIdContacto || !p.sisgesId ? {} : { sisgesIdContacto: p.sisgesId }) } });
            await tx.cambio.create({ data: { entidad: 'contacto', entidadId: String(contactoId), accion: 'importacion', detalle: [{ campo: 'Suscriptor', antes: null, despues: `planilla de suscriptores (${s.hoja}): entrega ${nombreEntrega(s.formaEntrega)}` }] } });
            actualizados++;
          }
        } else {
          const c = await tx.contacto.create({
            data: {
              razonSocial: s.razonSocial, claveNombre: claveNombre(s.razonSocial), documento: p.documento, tipoDocumento: p.tipoDocumento, documentoBase: documentoBase(p.documento), condicionIva: p.condicionIva,
              roles: ['SUSCRIPTOR'], domicilio: s.domicilio, codigoPostal: s.codigoPostal, localidad: s.localidad, provincia: s.provincia, titular: s.titular, email: s.email,
              formaEntrega: s.formaEntrega, productorId: carolina?.id ?? null, sisgesIdContacto: p.sisgesId,
            },
          });
          contactoId = c.id;
          await tx.cambio.create({ data: { entidad: 'contacto', entidadId: String(c.id), accion: 'importacion', detalle: [{ campo: 'Contacto', antes: null, despues: `importado de la planilla de suscriptores (${s.hoja}, fila ${s.fila})` }] } });
          creados++;
        }
        const ya = await tx.suscripcion.findFirst({ where: { contactoId, planId: pl.id, vencimiento: fecha(s.vencimiento!) } });
        if (ya) return;
        await tx.suscripcion.create({
          data: {
            contactoId, planId: pl.id, modalidad: s.modalidad, vencimiento: fecha(s.vencimiento!), desde: pl.meses ? restarMeses(s.vencimiento!, pl.meses) : null,
            productorId: carolina?.id ?? null, origen: 'planilla', observaciones: s.avisos.filter((a) => a !== 'falta documento').join('; ') || null,
          },
        });
        suscripciones++;
      });
    }
    // Los nuevos sin código reciben el próximo número libre.
    await db.$executeRaw`
      WITH base AS (SELECT COALESCE(MAX(codigo::int), 0) AS m FROM contacto WHERE codigo ~ '^[0-9]{1,9}$'),
      sin AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS n FROM contacto WHERE codigo IS NULL)
      UPDATE contacto c SET codigo = (base.m + sin.n)::text FROM base, sin WHERE c.id = sin.id`;
    console.log(`\nListo: ${creados} contactos nuevos, ${actualizados} existentes actualizados como suscriptores, ${suscripciones} suscripciones cargadas${salteadas ? `, ${salteadas} filas salteadas por falta de plan o vencimiento` : ''}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
