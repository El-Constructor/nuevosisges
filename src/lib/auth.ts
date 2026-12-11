import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_SESION, usuarioDeSesion } from './sesion';
import { puedeVer, tienePermiso, type ClavePermiso, type ClaveSeccion } from './permisos';

export async function tokenActual() {
  return (await cookies()).get(COOKIE_SESION)?.value;
}

export async function equipoActual() {
  const ua = (await headers()).get('user-agent') ?? '';
  return ua.slice(0, 200) || null;
}

/** Usuario con sesión vigente, o redirige al ingreso. */
export async function requerirUsuario(opciones: { seccion?: ClaveSeccion; permiso?: ClavePermiso; permitirClaveProvisoria?: boolean } = {}) {
  const usuario = await usuarioDeSesion(await tokenActual());
  if (!usuario) redirect('/ingresar');
  if (usuario.debeCambiarClave && !opciones.permitirClaveProvisoria) redirect('/cambiar-clave');
  if (opciones.seccion && !puedeVer(usuario.nivel, opciones.seccion)) redirect('/?sin-permiso=1');
  if (opciones.permiso && !tienePermiso(usuario.nivel, opciones.permiso)) redirect('/?sin-permiso=1');
  return usuario;
}
