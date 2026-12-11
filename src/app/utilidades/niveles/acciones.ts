'use server';
import { revalidatePath } from 'next/cache';
import { requerirUsuario } from '@/lib/auth';
import { modificarNivel } from '@/lib/niveles';

export type EstadoNiveles = { error?: string; aviso?: string };

export async function accionNivel(_: EstadoNiveles, form: FormData): Promise<EstadoNiveles> {
  const yo = await requerirUsuario({ seccion: 'utilidades', permiso: 'usuarios' });
  const id = Number(form.get('id'));
  const r = await modificarNivel(id, form.getAll('secciones').map(String), form.getAll('permisos').map(String), yo.id);
  if (!r.ok) return { error: r.error };
  revalidatePath('/utilidades/niveles');
  return { aviso: `Nivel ${String(form.get('nombre'))} guardado.` };
}
