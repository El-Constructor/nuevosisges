import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { cerrarSesion, COOKIE_SESION } from '@/lib/sesion';

export async function POST(req: Request) {
  const jar = await cookies();
  const token = jar.get(COOKIE_SESION)?.value;
  if (token) await cerrarSesion(token);
  jar.delete(COOKIE_SESION);
  return NextResponse.redirect(new URL('/ingresar', req.url), 303);
}
