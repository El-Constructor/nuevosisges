'use server';
import { revalidatePath } from 'next/cache';
import { requerirUsuario } from '@/lib/auth';
import { crearProductor, modificarProductor } from '@/lib/productores';

export async function accionProductor(_: { error?: string; ok?: string }, form: FormData): Promise<{ error?: string; ok?: string }> {
  const yo = await requerirUsuario({ seccion: 'productores' });
  const op = String(form.get('op'));
  const r = op === 'crear'
    ? await crearProductor(form.get('nombre'), yo.id)
    : await modificarProductor(Number(form.get('id')), {
      nombre: form.get('nombre'), generaComision: form.get('generaComision') === 'on', vendePublicidad: form.get('vendePublicidad') === 'on', vendeSuscripciones: form.get('vendeSuscripciones') === 'on', porcentaje: form.get('porcentaje'),
      suscVenta: form.get('suscVenta'), suscCobranza: form.get('suscCobranza'), suscDebito: form.get('suscDebito'), activo: form.get('activo') === 'on',
    }, yo.id);
  if (!r.ok) return { error: r.error };
  revalidatePath('/productores');
  return { ok: op === 'crear' ? 'Productor agregado.' : 'Guardado.' };
}
