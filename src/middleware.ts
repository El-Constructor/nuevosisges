import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_SESION } from '@/lib/sesion-cookie';

// Control rápido: sin cookie de sesión, al ingreso. La validación real de la sesión se hace en cada página.
export function middleware(req: NextRequest) {
  if (!req.cookies.get(COOKIE_SESION)) return NextResponse.redirect(new URL('/ingresar', req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!ingresar|_next|favicon.ico|logo-elco.png|logo-elco-horizontal.jpg).*)'],
};
