import type { Prisma } from '@prisma/client';

export type DetalleCambio = { campo: string; antes: string | null; despues: string | null };

const texto = (v: unknown): string | null => (v === null || v === undefined || v === '' ? null : Array.isArray(v) ? (v.length ? v.join(', ') : null) : String(v));

/**
 * Compara dos versiones de un registro y devuelve los campos que cambiaron,
 * con la etiqueta que se muestra en el historial.
 */
export function compararCambios<T extends Record<string, unknown>>(antes: T, despues: Partial<T>, etiquetas: Partial<Record<keyof T, string>>): DetalleCambio[] {
  const out: DetalleCambio[] = [];
  for (const campo of Object.keys(etiquetas) as (keyof T)[]) {
    if (!(campo in despues)) continue;
    const a = texto(antes[campo]);
    const d = texto(despues[campo]);
    if (a !== d) out.push({ campo: etiquetas[campo] as string, antes: a, despues: d });
  }
  return out;
}

export async function registrarCambio(
  tx: Prisma.TransactionClient,
  datos: { usuarioId: number | null; entidad: string; entidadId: string | number; accion: string; detalle: DetalleCambio[] },
) {
  if (datos.accion === 'modificacion' && datos.detalle.length === 0) return;
  await tx.cambio.create({
    data: {
      usuarioId: datos.usuarioId,
      entidad: datos.entidad,
      entidadId: String(datos.entidadId),
      accion: datos.accion,
      detalle: datos.detalle as unknown as Prisma.InputJsonValue,
    },
  });
}
