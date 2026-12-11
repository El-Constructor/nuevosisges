'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ingresar } from '@/lib/acceso';
import { COOKIE_SESION } from '@/lib/sesion';
import { equipoActual } from '@/lib/auth';

/** `login` vuelve al formulario para no tener que escribirlo de nuevo si falla. */
export type EstadoIngreso = { error?: string; login?: string };

export async function accionIngresar(_: EstadoIngreso, form: FormData): Promise<EstadoIngreso> {
  const login = String(form.get('login') ?? '');
  const r = await ingresar(login, String(form.get('clave') ?? ''), await equipoActual());
  if (!r.ok) return { error: r.error, login };
  (await cookies()).set(COOKIE_SESION, r.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: r.expiraEn,
  });
  redirect(r.debeCambiarClave ? '/cambiar-clave' : '/');
}
