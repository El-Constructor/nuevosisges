'use server';
import { revalidatePath } from 'next/cache';
import { requerirUsuario } from '@/lib/auth';
import { blanquearClave, crearUsuario, modificarUsuario } from '@/lib/usuarios';

export type EstadoUsuarios = {
  error?: string;
  aviso?: string;
  clave?: { login: string; clave: string };
  /** Lo escrito en el alta, para no perderlo si hay un error. */
  alta?: { login: string; nombre: string; nivelId: string };
};

export async function accionUsuarios(_: EstadoUsuarios, form: FormData): Promise<EstadoUsuarios> {
  const yo = await requerirUsuario({ seccion: 'utilidades', permiso: 'usuarios' });
  const op = String(form.get('op'));
  if (op === 'alta') {
    const r = await crearUsuario({ login: form.get('login'), nombre: form.get('nombre'), nivelId: form.get('nivelId') }, yo.id);
    if (!r.ok) return { error: r.error, alta: { login: String(form.get('login') ?? ''), nombre: String(form.get('nombre') ?? ''), nivelId: String(form.get('nivelId') ?? '') } };
    revalidatePath('/utilidades/usuarios');
    return { clave: { login: String(form.get('login')).trim().toUpperCase(), clave: r.valor.claveProvisoria } };
  }
  const id = Number(form.get('id'));
  if (op === 'nivel' || op === 'activo') {
    const datos = op === 'nivel' ? { nivelId: form.get('nivelId') } : { activo: form.get('activo') === 'true' };
    const r = await modificarUsuario(id, datos, yo.id);
    if (!r.ok) return { error: r.error };
    revalidatePath('/utilidades/usuarios');
    return { aviso: 'Usuario actualizado.' };
  }
  if (op === 'blanquear') {
    const r = await blanquearClave(id, yo.id);
    if (!r.ok) return { error: r.error };
    return { clave: { login: String(form.get('login')), clave: r.valor.claveProvisoria } };
  }
  return { error: 'Operación desconocida.' };
}
