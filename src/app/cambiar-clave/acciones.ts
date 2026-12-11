'use server';
import { redirect } from 'next/navigation';
import { requerirUsuario, tokenActual } from '@/lib/auth';
import { cambiarClave } from '@/lib/usuarios';

export type EstadoClave = { error?: string };

export async function accionCambiarClave(_: EstadoClave, form: FormData): Promise<EstadoClave> {
  const usuario = await requerirUsuario({ permitirClaveProvisoria: true });
  const nueva = String(form.get('nueva') ?? '');
  if (nueva !== String(form.get('repetir') ?? '')) return { error: 'Las dos contraseñas nuevas no coinciden.' };
  const r = await cambiarClave(usuario.id, String(form.get('actual') ?? ''), nueva, await tokenActual());
  if (!r.ok) return { error: r.error };
  redirect('/?clave-cambiada=1');
}
