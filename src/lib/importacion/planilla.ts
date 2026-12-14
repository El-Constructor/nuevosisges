import { planDeTexto } from '../suscripciones/planes';
import { palabras, similitudNombre } from '../contactos/normalizar';

export type Color = { r: number; g: number; b: number } | null;
export type FilaPlanilla = { numero: number; valores: string[]; color: Color };
export type Entrega = 'MOTO' | 'CORREO' | 'GESTIONES_GLOBALES';

/** Amarillo = moto; azul fuerte = Correo Argentino; cualquier otro (celeste, gris, blanco) = Gestiones Globales. */
export function entregaDeColor(c: Color): Entrega {
  if (!c) return 'GESTIONES_GLOBALES';
  if (c.r > 0.9 && c.g > 0.9 && c.b < 0.2) return 'MOTO';
  if (c.b > 0.7 && c.r < 0.5 && c.g < 0.7) return 'CORREO';
  return 'GESTIONES_GLOBALES';
}

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];

/** Fecha escrita a mano: "02/08/2027", "18-12-2026", "05/04/ 2027". Si solo dice el mes ("JUNIO 2027"), el último día, marcada como aproximada. */
export function fechaDeTexto(texto: string): { fecha: string; aproximada: boolean } | null {
  const m = texto.match(/(\d{1,2})\s*[/-]\s*(\d{1,2})\s*[/-]\s*(\d{4}|\d{2})(?!\d)/);
  if (m) {
    const anio = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const mes = Number(m[2]);
    const dia = Number(m[1]);
    const d = new Date(Date.UTC(anio, mes - 1, dia));
    if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
    return { fecha: d.toISOString().slice(0, 10), aproximada: false };
  }
  const t = texto.toUpperCase();
  const mm = MESES.findIndex((x) => t.includes(x));
  const a = t.match(/\b(20\d{2})\b/);
  if (mm >= 0 && a) return { fecha: new Date(Date.UTC(Number(a[1]), mm + 1, 0)).toISOString().slice(0, 10), aproximada: true };
  return null;
}

export const PROVINCIAS = [
  'Ciudad Autónoma de Buenos Aires', 'Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja',
  'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
];

/** "SNTA FE" → Santa Fe; "C.A.B.A." / "CABA" / "Capital Federal" → Ciudad Autónoma de Buenos Aires. */
export function provinciaDeTexto(texto: string): string | null {
  if (!palabras(texto).length && !/[a-z]/i.test(texto)) return null;
  const letras = texto.toUpperCase().normalize('NFD').replace(/[^A-Z]/g, '');
  if (['CABA', 'CAPITALFEDERAL', 'CAPITAL', 'CIUDADAUTONOMADEBUENOSAIRES', 'CIUDADDEBUENOSAIRES'].includes(letras)) return PROVINCIAS[0];
  let mejor: string | null = null;
  let puntaje = 0;
  // CABA se reconoce arriba; acá no compite con "Buenos Aires".
  for (const p of PROVINCIAS.slice(1)) {
    const s = similitudNombre(texto, p);
    if (s > puntaje) { puntaje = s; mejor = p; }
  }
  return puntaje >= 0.8 ? mejor : null;
}

const ES_CP = /^(CP\s*)?([A-Z]?\d{4}[A-Z]{0,3})$/i;

/** Separa "Jesús María - Cordoba - CP 5220" o "Munro, Buenos Aires" en localidad, provincia y CP. */
export function ubicacionDeTexto(texto: string): { localidad: string | null; provincia: string | null; cp: string | null; provinciaReconocida: boolean } {
  const partes = texto.split(/\s*[-,]\s*/).map((p) => p.trim()).filter(Boolean);
  let cp: string | null = null;
  const resto: string[] = [];
  for (const p of partes) {
    const m = p.match(ES_CP);
    if (m) cp = m[2].toUpperCase();
    else resto.push(p);
  }
  const capital = resto.length === 1 ? provinciaDeTexto(resto[0]) : null;
  if (capital === PROVINCIAS[0]) return { localidad: 'CABA', provincia: capital, cp, provinciaReconocida: true };
  if (resto.length >= 2) {
    const prov = provinciaDeTexto(resto[resto.length - 1]);
    return { localidad: titulo(resto.slice(0, -1).join(' - ')), provincia: prov ?? resto[resto.length - 1], cp, provinciaReconocida: !!prov };
  }
  return { localidad: resto[0] ? titulo(resto[0]) : null, provincia: null, cp, provinciaReconocida: false };
}

const titulo = (s: string) => s.toLowerCase().replace(/(^|[\s(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

const MAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Corrige lo obvio ("x@coop5,com,ar" → "x@coop5.com.ar") y avisa; si no se puede, lo deja como está. */
export function limpiarMails(texto: string): { valor: string | null; corregido: boolean; invalido: boolean } {
  const t = texto.trim();
  if (!t) return { valor: null, corregido: false, invalido: false };
  const lista = t.split(/[;\s/]+/).filter(Boolean);
  let corregido = false;
  const salida = lista.map((m) => {
    if (MAIL_OK.test(m)) return m;
    const arreglado = m.replace(/,/g, '.');
    if (MAIL_OK.test(arreglado)) { corregido = true; return arreglado; }
    return m;
  });
  return { valor: salida.join('; '), corregido, invalido: salida.some((m) => !MAIL_OK.test(m)) };
}

export type SuscriptorPlanilla = {
  hoja: string;
  fila: number;
  razonSocial: string;
  modalidad: 'DEBITO' | 'TRANSFERENCIA';
  plan: string | null;
  vencimiento: string | null;
  domicilio: string | null;
  codigoPostal: string | null;
  localidad: string | null;
  provincia: string | null;
  titular: string | null;
  email: string | null;
  formaEntrega: Entrega;
  avisos: string[];
};

const buscar = (enc: string[], ...claves: RegExp[]) => enc.findIndex((h) => claves.some((c) => c.test(h)));

/**
 * Lee una pestaña de la planilla. Ubica las columnas por el título (no por posición):
 * la primera es el cliente; "VENCIMIENTO"/"TIPO" trae plan y vencimiento; "DOMICILIO", "POSTAL", "LOCALIDAD", "Contacto", "mail".
 */
export function leerHoja(hoja: string, filas: FilaPlanilla[], modalidad: 'DEBITO' | 'TRANSFERENCIA', hoy: string): SuscriptorPlanilla[] {
  if (!filas.length) return [];
  const enc = filas[0].valores.map((v) => v.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim());
  const col = {
    plan: buscar(enc, /VENCIMIENTO/, /TIPO/),
    domicilio: buscar(enc, /DOMICILIO/, /DIRECCION/),
    cp: buscar(enc, /POSTAL/, /^CP$/),
    ubicacion: buscar(enc, /LOCALIDAD/, /PROVINCIA/),
    titular: enc.findIndex((h, i) => i > 0 && /^CONTACTO$/.test(h)),
    mail: buscar(enc, /MAIL/, /CORREO/),
  };
  const v = (f: FilaPlanilla, i: number) => (i >= 0 ? (f.valores[i] ?? '').trim() : '');
  const out: SuscriptorPlanilla[] = [];
  for (const f of filas.slice(1)) {
    const nombre = v(f, 0).replace(/\s+/g, ' ');
    if (!nombre) continue;
    const avisos: string[] = [];
    const textoPlan = v(f, col.plan);
    const plan = textoPlan ? planDeTexto(textoPlan) : null;
    if (!plan) avisos.push(textoPlan ? `no se reconoce el plan "${textoPlan}"` : 'sin plan ni vencimiento');
    const fecha = textoPlan ? fechaDeTexto(textoPlan) : null;
    if (textoPlan && !fecha) avisos.push('no se entiende la fecha de vencimiento');
    if (fecha?.aproximada) avisos.push('el vencimiento solo dice el mes: se tomó el último día');
    if (fecha && fecha.fecha < hoy) avisos.push(`vencida el ${fecha.fecha.split('-').reverse().join('/')}`);
    if (plan === 'periodico-bianual') avisos.push('bianual: al renovar pasa a anual');
    const ub = ubicacionDeTexto(v(f, col.ubicacion));
    if (v(f, col.ubicacion) && !ub.provinciaReconocida) avisos.push(`provincia no reconocida: "${v(f, col.ubicacion)}"`);
    const mails = limpiarMails(v(f, col.mail));
    if (mails.corregido) avisos.push('mail corregido (tenía comas)');
    if (mails.invalido) avisos.push('mail inválido');
    if (/\b(AT|ATT|ATTE|ATN)\.?\s/i.test(nombre)) avisos.push('el nombre incluye la persona de contacto ("At…")');
    out.push({
      hoja,
      fila: f.numero,
      razonSocial: nombre,
      modalidad,
      plan,
      vencimiento: fecha?.fecha ?? null,
      domicilio: v(f, col.domicilio) || null,
      codigoPostal: v(f, col.cp) || ub.cp,
      localidad: ub.localidad,
      provincia: ub.provincia,
      titular: v(f, col.titular) || null,
      email: mails.valor,
      formaEntrega: entregaDeColor(f.color),
      avisos,
    });
  }
  return out;
}
