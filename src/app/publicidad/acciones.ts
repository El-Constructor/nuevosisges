'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requerirUsuario } from '@/lib/auth';
import { tienePermiso } from '@/lib/permisos';
import { anularOrden, guardarOrden } from '@/lib/publicidad/ordenes';
import { eliminarVersion, modificarPrecio, nuevaVersion } from '@/lib/publicidad/tarifario';
import { crearEdicion, eliminarEdicion, modificarEdicion } from '@/lib/publicidad/ediciones';
import { hoyArgentina } from '@/lib/suscripciones/estado';

export async function accionGuardarOP(datos: unknown): Promise<{ ok: true; numero: number; advertencias: string[] } | { ok: false; error: string }> {
  const yo = await requerirUsuario({ seccion: 'op' });
  const r = await guardarOrden(datos, { id: yo.id, sinTope: tienePermiso(yo.nivel, 'sintope') }, hoyArgentina());
  if (!r.ok) return r;
  revalidatePath('/publicidad', 'layout');
  return { ok: true, numero: r.valor.numero, advertencias: r.valor.advertencias };
}

export async function accionAnular(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const yo = await requerirUsuario({ seccion: 'op', permiso: 'anular' });
  const numero = Number(form.get('numero'));
  const r = await anularOrden(numero, String(form.get('motivo') ?? ''), yo.id);
  if (!r.ok) return { error: r.error };
  revalidatePath('/publicidad', 'layout');
  redirect(`/publicidad/op/${numero}`);
}

export async function accionTarifario(_: { error?: string; ok?: string }, form: FormData): Promise<{ error?: string; ok?: string }> {
  const yo = await requerirUsuario({ seccion: 'tarifario', permiso: 'precios' });
  const op = String(form.get('op'));
  let r;
  if (op === 'version') r = await nuevaVersion(Number(form.get('listaId')), String(form.get('desde')), Number(String(form.get('porcentaje')).replace(',', '.')), yo.id, hoyArgentina());
  else if (op === 'precio') r = await modificarPrecio(Number(form.get('versionId')), Number(form.get('medidaId')), { precio: form.get('precio'), precioImpar: form.get('precioImpar') }, yo.id);
  else if (op === 'borrar') r = await eliminarVersion(Number(form.get('versionId')), yo.id);
  else return { error: 'Operación desconocida.' };
  if (!r.ok) return { error: r.error };
  revalidatePath('/publicidad/tarifario');
  return { ok: op === 'version' ? 'Versión creada.' : op === 'borrar' ? 'Versión borrada.' : 'Precio guardado.' };
}

export async function accionEdicion(_: { error?: string; ok?: string }, form: FormData): Promise<{ error?: string; ok?: string }> {
  const yo = await requerirUsuario({ seccion: 'edicion' });
  const op = String(form.get('op'));
  const id = Number(form.get('id'));
  const datos = Object.fromEntries([...form.entries()].filter(([k]) => !k.startsWith('$')));
  const e = { ...datos, fechaAConfirmar: form.get('fechaAConfirmar') === 'on' };
  const r = op === 'crear' ? await crearEdicion(e, yo.id) : op === 'borrar' ? await eliminarEdicion(id, yo.id) : await modificarEdicion(id, e, yo.id);
  if (!r.ok) return { error: r.error };
  revalidatePath('/publicidad', 'layout');
  return { ok: op === 'crear' ? 'Edición creada.' : op === 'borrar' ? 'Edición borrada.' : 'Edición guardada.' };
}
