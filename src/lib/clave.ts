import bcrypt from 'bcryptjs';

const COSTO = 12;
export const LARGO_MINIMO = 10;

export function cifrarClave(clave: string): Promise<string> {
  return bcrypt.hash(clave, COSTO);
}

export function verificarClave(clave: string, hash: string): Promise<boolean> {
  return bcrypt.compare(clave, hash);
}

/** Devuelve el motivo por el que la contraseña no sirve, o null si está bien. */
export function problemaConClave(clave: string, login: string): string | null {
  if (clave.length < LARGO_MINIMO) return `La contraseña tiene que tener al menos ${LARGO_MINIMO} caracteres.`;
  if (clave.toUpperCase().includes(login.toUpperCase())) return 'La contraseña no puede contener tu nombre de usuario.';
  if (!/[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(clave) || !/\d/.test(clave)) return 'La contraseña tiene que tener letras y números.';
  return null;
}

/** Contraseña provisoria para un usuario nuevo: legible y sin caracteres confusos (0/O, 1/l). */
export function generarClaveProvisoria(): string {
  const letras = 'abcdefghjkmnpqrstuvwxyz';
  const numeros = '23456789';
  const elegir = (s: string) => s[cryptoInt(s.length)];
  let clave = '';
  for (let i = 0; i < 8; i++) clave += elegir(letras);
  for (let i = 0; i < 4; i++) clave += elegir(numeros);
  return clave;
}

function cryptoInt(max: number): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] % max;
}
