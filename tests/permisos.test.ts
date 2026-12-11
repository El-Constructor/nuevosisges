import { describe, expect, it } from 'vitest';
import { NIVELES_INICIALES, PERMISOS, SECCIONES, esPermisoValido, esSeccionValida, puedeVer, tienePermiso } from '@/lib/permisos';

describe('niveles y permisos', () => {
  const nivel = (nombre: string) => NIVELES_INICIALES.find((n) => n.nombre === nombre)!;

  it('Gerencia ve todo y tiene todos los permisos', () => {
    for (const s of SECCIONES) expect(puedeVer(nivel('Gerencia'), s.clave)).toBe(true);
    for (const p of PERMISOS) expect(tienePermiso(nivel('Gerencia'), p.clave)).toBe(true);
  });

  it('solo Gerencia puede superar el tope de descuento', () => {
    const conSinTope = NIVELES_INICIALES.filter((n) => n.permisos.includes('sintope')).map((n) => n.nombre);
    expect(conSinTope).toEqual(['Gerencia']);
  });

  it('Ventas no ve suscripciones ni utilidades', () => {
    expect(puedeVer(nivel('Ventas'), 'op')).toBe(true);
    expect(puedeVer(nivel('Ventas'), 'suscripciones')).toBe(false);
    expect(puedeVer(nivel('Ventas'), 'utilidades')).toBe(false);
    expect(tienePermiso(nivel('Ventas'), 'usuarios')).toBe(false);
  });

  it('valida claves de secciones y permisos', () => {
    expect(esSeccionValida('cobranzas')).toBe(true);
    expect(esSeccionValida('finanzas')).toBe(false);
    expect(esPermisoValido('anular')).toBe(true);
    expect(esPermisoValido('todo')).toBe(false);
  });

  it('todos los niveles iniciales usan claves que existen', () => {
    for (const n of NIVELES_INICIALES) {
      expect(n.secciones.every(esSeccionValida)).toBe(true);
      expect(n.permisos.every(esPermisoValido)).toBe(true);
    }
  });
});
