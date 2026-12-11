/** Palabras que no distinguen una empresa de otra: tipos societarios y conectores. */
const VACIAS = new Set(['sa', 'srl', 'sas', 'sacif', 'saic', 'saci', 'sh', 'sociedad', 'anonima', 'responsabilidad', 'limitada', 'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'cia', 'ltda', 'inc', 's', 'a', 'r', 'l', 'c', 'i', 'f']);

/** Proveedores de mail genéricos: compartir uno no indica que sea la misma empresa. */
const MAIL_GENERICO = new Set(['gmail.com', 'hotmail.com', 'hotmail.com.ar', 'yahoo.com', 'yahoo.com.ar', 'outlook.com', 'outlook.com.ar', 'live.com', 'live.com.ar', 'fibertel.com.ar', 'speedy.com.ar', 'arnet.com.ar', 'icloud.com']);

export const soloNumeros = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '');

/** Palabras significativas del nombre, en minúscula y sin tildes. */
export function palabras(s: string | null | undefined): string[] {
  return (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((t) => t && !VACIAS.has(t));
}

/** "Hormigón del Sur S.A." y "HORMIGON DEL SUR SA" dan la misma clave. */
export const claveNombre = (s: string) => palabras(s).join(' ');

function distancia(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

const parecido = (a: string, b: string) => {
  const L = Math.max(a.length, b.length);
  return L ? 1 - distancia(a, b) / L : 0;
};

/** Similitud entre dos nombres, de 0 a 1. 1 = mismo nombre una vez normalizado. */
export function similitudNombre(x: string, y: string): number {
  const A = palabras(x);
  const B = palabras(y);
  if (!A.length || !B.length) return 0;
  const ka = A.join('');
  const kb = B.join('');
  if (ka === kb) return 1;
  const r = parecido(ka, kb);
  const [cortos, largos] = A.length <= B.length ? [A, B] : [B, A];
  let ok = 0;
  for (const t of cortos) if (largos.some((u) => parecido(t, u) >= 0.8 || (t.length >= 4 && (u.startsWith(t) || t.startsWith(u))))) ok++;
  const porPalabras = (ok / cortos.length) * (cortos.length === 1 && largos.length > 2 ? 0.8 : 0.95);
  return Math.max(r, porPalabras);
}

/** El DNI dentro de un CUIT/CUIL (o el DNI mismo), sin ceros adelante. */
export function documentoBase(doc: string | null | undefined): string | null {
  const d = soloNumeros(doc);
  if (!d) return null;
  const base = (d.length === 11 ? d.slice(2, 10) : d).replace(/^0+/, '');
  return base.length >= 7 ? base : null;
}

export function dominioMail(mail: string | null | undefined): string | null {
  const d = (mail ?? '').trim().toLowerCase().split('@')[1];
  return d && !MAIL_GENERICO.has(d) ? d : null;
}

/** Últimos 8 números del teléfono, para comparar sin importar el prefijo. */
export function telefonoBase(tel: string | null | undefined): string | null {
  const d = soloNumeros(tel).slice(-8);
  return d.length === 8 ? d : null;
}
