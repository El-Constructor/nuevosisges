'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requerirUsuario } from '@/lib/auth';
import { crearContacto, eliminarContacto, modificarContacto, parecidosA, unirContactos, type ParecidoConFicha } from '@/lib/contactos/contactos';
import { crearGrupo, eliminarGrupo, renombrarGrupo } from '@/lib/contactos/grupos';

export type Valores = Record<string, string | string[]>;

export type EstadoFicha = {
  error?: string;
  parecidos?: ParecidoConFicha[];
  pideConfirmacion?: boolean;
  /** Lo que se mandó, para volver a mostrarlo si hubo un error. */
  valores?: Valores;
  intento?: number;
  guardado?: boolean;
};

const MULTIPLES = new Set(['roles', 'grupos']);

function leerFormulario(form: FormData): Valores {
  const v: Valores = {};
  for (const [k, val] of form.entries()) {
    if (k.startsWith('$') || typeof val !== 'string') continue;
    if (MULTIPLES.has(k)) v[k] = [...((v[k] as string[]) ?? []), val];
    else v[k] = val;
  }
  for (const k of MULTIPLES) v[k] ??= [];
  v.activo = form.get('activo') ? 'on' : 'off';
  return v;
}

export async function accionGuardarContacto(previo: EstadoFicha, form: FormData): Promise<EstadoFicha> {
  const yo = await requerirUsuario({ seccion: 'contactos' });
  const valores = leerFormulario(form);
  const id = Number(valores.id) || null;
  const datos = { ...valores, activo: valores.activo === 'on' };
  const intento = (previo.intento ?? 0) + 1;
  const r = id ? await modificarContacto(id, datos, yo.id) : await crearContacto(datos, valores.confirmado === 'on', yo.id);
  if (!r.ok) return { error: r.error, parecidos: r.parecidos, pideConfirmacion: r.pideConfirmacion, valores, intento };
  revalidatePath('/contactos');
  if (!id) redirect(`/contactos/${r.valor.id}?nuevo=1`);
  revalidatePath(`/contactos/${id}`);
  return { guardado: true, intento };
}

/** Aviso mientras se escribe: devuelve fichas parecidas. */
export async function accionParecidos(datos: { razonSocial: string; documento?: string; email?: string; emailFactura?: string; telefono?: string; id?: number }) {
  await requerirUsuario({ seccion: 'contactos' });
  const lista = await parecidosA(
    { razonSocial: String(datos.razonSocial ?? '').slice(0, 150), documento: datos.documento?.slice(0, 20), email: datos.email?.slice(0, 255), emailFactura: datos.emailFactura?.slice(0, 255), telefono: datos.telefono?.slice(0, 60) },
    datos.id,
  );
  // Al editar una ficha existente solo importan los duplicados seguros.
  return datos.id ? lista.filter((p) => p.seguro) : lista;
}

export async function accionEliminarContacto(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const yo = await requerirUsuario({ seccion: 'contactos' });
  const r = await eliminarContacto(Number(form.get('id')), yo.id);
  if (!r.ok) return { error: r.error };
  revalidatePath('/contactos');
  redirect('/contactos?eliminado=1');
}

export async function accionUnir(_: { error?: string; ok?: string }, form: FormData): Promise<{ error?: string; ok?: string }> {
  const yo = await requerirUsuario({ seccion: 'contactos', permiso: 'unir' });
  const r = await unirContactos(Number(form.get('conservar')), Number(form.get('eliminar')), yo.id);
  if (!r.ok) return { error: r.error };
  revalidatePath('/contactos');
  redirect(`/contactos/duplicados?unido=${encodeURIComponent(String(form.get('nombre') ?? ''))}`);
}

export async function accionGrupos(_: { error?: string; ok?: string }, form: FormData): Promise<{ error?: string; ok?: string }> {
  const yo = await requerirUsuario({ seccion: 'contactos' });
  const op = String(form.get('op'));
  const id = Number(form.get('id'));
  let r;
  if (op === 'crear') r = await crearGrupo(form.get('nombre'), yo.id);
  else if (op === 'renombrar') r = await renombrarGrupo(id, form.get('nombre'), yo.id);
  else if (op === 'eliminar') r = await eliminarGrupo(id, yo.id);
  else return { error: 'Operación desconocida.' };
  if (!r.ok) return { error: r.error };
  revalidatePath('/contactos/grupos');
  const unido = op === 'renombrar' && r.valor && 'unidoA' in r.valor ? r.valor.unidoA : undefined;
  return { ok: op === 'crear' ? 'Grupo creado.' : op === 'eliminar' ? 'Grupo borrado.' : unido ? `Grupo unido a ${unido}.` : 'Grupo renombrado.' };
}
