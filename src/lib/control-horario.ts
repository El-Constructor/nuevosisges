/** Argentina no tiene horario de verano: UTC−3 todo el año. */
const OFFSET_AR_MS = -3 * 60 * 60 * 1000;

export type Acceso = { login: string; accion: 'INICIO' | 'CIERRE' | 'FALLIDO'; fecha: Date };
export type Jornada = { login: string; dia: string; entrada: Date | null; salida: Date | null; minutos: number | null; ingresos: number; fallidos: number };

/** Día calendario en Argentina, como AAAA-MM-DD. */
export function diaArgentina(fecha: Date): string {
  return new Date(fecha.getTime() + OFFSET_AR_MS).toISOString().slice(0, 10);
}

/** Rango UTC [desde, hasta) de un mes calendario de Argentina (mes 1–12). */
export function rangoMes(anio: number, mes: number): { desde: Date; hasta: Date } {
  return {
    desde: new Date(Date.UTC(anio, mes - 1, 1) - OFFSET_AR_MS),
    hasta: new Date(Date.UTC(anio, mes, 1) - OFFSET_AR_MS),
  };
}

/**
 * Agrupa los registros de ingreso y salida por persona y día:
 * primer ingreso, última salida y el tiempo entre ambos.
 */
export function armarJornadas(accesos: Acceso[]): Jornada[] {
  const mapa = new Map<string, Jornada>();
  for (const a of [...accesos].sort((x, y) => x.fecha.getTime() - y.fecha.getTime())) {
    const dia = diaArgentina(a.fecha);
    const clave = `${a.login}|${dia}`;
    let j = mapa.get(clave);
    if (!j) {
      j = { login: a.login, dia, entrada: null, salida: null, minutos: null, ingresos: 0, fallidos: 0 };
      mapa.set(clave, j);
    }
    if (a.accion === 'INICIO') {
      j.ingresos++;
      if (!j.entrada) j.entrada = a.fecha;
    } else if (a.accion === 'CIERRE') {
      j.salida = a.fecha;
    } else {
      j.fallidos++;
    }
  }
  const out = [...mapa.values()];
  for (const j of out) {
    if (j.entrada && j.salida && j.salida > j.entrada) j.minutos = Math.round((j.salida.getTime() - j.entrada.getTime()) / 60000);
    else if (j.salida && j.entrada && j.salida <= j.entrada) j.salida = null;
  }
  return out.sort((a, b) => (a.dia === b.dia ? a.login.localeCompare(b.login) : a.dia < b.dia ? 1 : -1));
}

export function formatoDuracion(minutos: number | null): string {
  if (minutos === null) return '—';
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`;
}
