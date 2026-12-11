/**
 * Lee las tablas exportadas de SisGes. Acepta la salida de sqlcmd (separada por "|",
 * con la línea de guiones bajo el encabezado) y también CSV con ";" o "," entre comillas.
 */
export type Fila = Record<string, string>;

function separador(encabezado: string): string {
  const candidatos = ['|', '\t', ';', ','];
  return candidatos.reduce((mejor, c) => (encabezado.split(c).length > encabezado.split(mejor).length ? c : mejor), '|');
}

function partir(linea: string, sep: string): string[] {
  if (sep === '|' || sep === '\t') return linea.split(sep);
  const out: string[] = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (comillas) {
      if (ch === '"' && linea[i + 1] === '"') { actual += '"'; i++; }
      else if (ch === '"') comillas = false;
      else actual += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) { out.push(actual); actual = ''; }
    else actual += ch;
  }
  out.push(actual);
  return out;
}

export function leerTabla(texto: string): Fila[] {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lineas.length) return [];
  const sep = separador(lineas[0]);
  const columnas = partir(lineas[0], sep).map((c) => c.trim().toLowerCase());
  const filas: Fila[] = [];
  for (const linea of lineas.slice(1)) {
    if (/^[-|\s\t;,]+$/.test(linea)) continue; // línea de guiones de sqlcmd
    if (/^\(\d+ (rows|filas)/i.test(linea.trim())) continue;
    const valores = partir(linea, sep);
    const fila: Fila = {};
    columnas.forEach((c, i) => {
      const v = (valores[i] ?? '').trim();
      fila[c] = v.toUpperCase() === 'NULL' ? '' : v;
    });
    filas.push(fila);
  }
  return filas;
}
