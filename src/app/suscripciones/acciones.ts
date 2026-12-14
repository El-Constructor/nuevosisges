'use server';
import { revalidatePath } from 'next/cache';
import { requerirUsuario } from '@/lib/auth';
import { darDeBaja } from '@/lib/suscripciones/suscripciones';

export async function accionBaja(_: { error?: string; ok?: boolean }, form: FormData): Promise<{ error?: string; ok?: boolean }> {
  const yo = await requerirUsuario({ seccion: 'suscripciones' });
  const r = await darDeBaja(Number(form.get('id')), String(form.get('motivo') ?? ''), yo.id);
  if (!r.ok) return { error: r.error };
  revalidatePath('/suscripciones');
  return { ok: true };
}
