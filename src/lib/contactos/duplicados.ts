import { claveNombre, documentoBase, dominioMail, palabras, similitudNombre, soloNumeros, telefonoBase } from './normalizar';

export type DatosComparables = { razonSocial: string; documento?: string | null; email?: string | null; emailFactura?: string | null; telefono?: string | null };
export type Existente = DatosComparables & { id: number };

export type Motivo = 'mismo documento' | 'mismo nombre' | 'nombre parecido' | 'mismo dominio de mail' | 'mismo teléfono';
export type Parecido = { id: number; motivos: Motivo[]; similitud: number; seguro: boolean };

export const UMBRAL_MISMO_NOMBRE = 0.97;
export const UMBRAL_PARECIDO = 0.75;

/**
 * Busca fichas que podrían ser la misma empresa o persona.
 * `seguro` = es el mismo contacto y no se puede cargar otro:
 *  - mismo documento, o
 *  - mismo nombre, salvo que los dos tengan documento y sean distintos (dos empresas con igual nombre y distinto CUIT existen).
 */
export function buscarParecidos(nuevo: DatosComparables, existentes: Existente[], excluirId?: number, limite = 5): Parecido[] {
  const base = documentoBase(nuevo.documento);
  const dominios = [dominioMail(nuevo.email), dominioMail(nuevo.emailFactura)].filter(Boolean);
  const tel = telefonoBase(nuevo.telefono);
  const out: Parecido[] = [];
  for (const c of existentes) {
    if (c.id === excluirId) continue;
    const motivos: Motivo[] = [];
    let seguro = false;
    const baseC = documentoBase(c.documento);
    if (base && baseC && base === baseC) {
      motivos.push('mismo documento');
      seguro = true;
    }
    const sim = nuevo.razonSocial.trim() ? similitudNombre(nuevo.razonSocial, c.razonSocial) : 0;
    if (sim >= UMBRAL_MISMO_NOMBRE) {
      motivos.push('mismo nombre');
      const documentosDistintos = !!base && !!baseC && base !== baseC;
      if (!documentosDistintos) seguro = true;
    } else if (sim >= UMBRAL_PARECIDO) motivos.push('nombre parecido');
    const dominiosC = [dominioMail(c.email), dominioMail(c.emailFactura)].filter(Boolean);
    if (dominios.some((d) => dominiosC.includes(d))) motivos.push('mismo dominio de mail');
    if (tel && telefonoBase(c.telefono) === tel) motivos.push('mismo teléfono');
    // El mail o el teléfono solos no alcanzan: muchas empresas del mismo grupo los comparten.
    if (motivos.some((m) => m === 'mismo documento' || m === 'mismo nombre' || m === 'nombre parecido')) out.push({ id: c.id, motivos, similitud: sim, seguro });
  }
  return out.sort((a, b) => Number(b.seguro) - Number(a.seguro) || b.similitud - a.similitud).slice(0, limite);
}

export type Veredicto =
  | { tipo: 'ok' }
  | { tipo: 'bloqueado'; parecidos: Parecido[]; mensaje: string }
  | { tipo: 'confirmar'; parecidos: Parecido[]; mensaje: string };

/** Qué hacer al guardar según los parecidos encontrados. */
export function veredicto(parecidos: Parecido[], documento: string | null | undefined, confirmado: boolean): Veredicto {
  if (!parecidos.length) return { tipo: 'ok' };
  if (parecidos.some((p) => p.seguro))
    return { tipo: 'bloqueado', parecidos, mensaje: 'ESTE CONTACTO YA EXISTE. No se puede continuar. Ya hay una ficha con el mismo documento o el mismo nombre: usá esa.' };
  if (soloNumeros(documento).length < 7)
    return { tipo: 'bloqueado', parecidos, mensaje: 'Hay un contacto con un nombre muy parecido. No se puede continuar: usá la ficha existente o, si es otra empresa, cargá su documento para distinguirla.' };
  if (!confirmado)
    return { tipo: 'confirmar', parecidos, mensaje: 'Puede que este contacto ya exista. El documento es distinto, así que puede ser otra empresa: revisá y confirmá.' };
  return { tipo: 'ok' };
}

/** Pares de posibles duplicados ya cargados en la base. Agrupa por documento, nombre y primera palabra para no comparar todos contra todos. */
export function paresDuplicados(contactos: Existente[], umbral = 0.85): { a: number; b: number; motivos: Motivo[] }[] {
  const pares = new Map<string, { a: number; b: number; motivos: Set<Motivo> }>();
  const agregar = (x: Existente, y: Existente, m: Motivo) => {
    const [a, b] = x.id < y.id ? [x.id, y.id] : [y.id, x.id];
    const k = `${a}-${b}`;
    if (!pares.has(k)) pares.set(k, { a, b, motivos: new Set() });
    pares.get(k)!.motivos.add(m);
  };
  const porDoc = new Map<string, Existente[]>();
  const porPrimera = new Map<string, Existente[]>();
  const porClave = new Map<string, Existente[]>();
  for (const c of contactos) {
    const k = claveNombre(c.razonSocial);
    if (k) porClave.set(k, [...(porClave.get(k) ?? []), c]);
    const d = documentoBase(c.documento);
    if (d) porDoc.set(d, [...(porDoc.get(d) ?? []), c]);
    const p = similitudClave(c.razonSocial);
    if (p) porPrimera.set(p, [...(porPrimera.get(p) ?? []), c]);
  }
  for (const grupo of porDoc.values()) for (let i = 0; i < grupo.length; i++) for (let j = i + 1; j < grupo.length; j++) agregar(grupo[i], grupo[j], 'mismo documento');
  for (const grupo of porClave.values()) for (let i = 0; i < grupo.length; i++) for (let j = i + 1; j < grupo.length; j++) agregar(grupo[i], grupo[j], 'mismo nombre');
  for (const grupo of porPrimera.values()) {
    if (grupo.length > 1500) continue; // bloque demasiado grande para comparar de a pares
    for (let i = 0; i < grupo.length; i++)
      for (let j = i + 1; j < grupo.length; j++) {
        const s = similitudNombre(grupo[i].razonSocial, grupo[j].razonSocial);
        if (s >= umbral) agregar(grupo[i], grupo[j], s >= UMBRAL_MISMO_NOMBRE ? 'mismo nombre' : 'nombre parecido');
      }
  }
  return [...pares.values()].map((p) => ({ a: p.a, b: p.b, motivos: [...p.motivos] }));
}

/**
 * Bloque para comparar nombres: las 3 primeras letras de las dos primeras palabras significativas
 * ("Hormigones del Sur S.A." → "hor|sur"). Así no se compara todo contra todo.
 */
function similitudClave(nombre: string): string | null {
  const t = palabras(nombre);
  if (!t.length) return null;
  return t.slice(0, 2).map((w) => w.slice(0, 3)).join('|');
}
