import { describe, expect, it } from 'vitest';
import { cifrarClave, generarClaveProvisoria, problemaConClave, verificarClave } from '@/lib/clave';

describe('contraseñas', () => {
  it('cifra y verifica sin guardar la contraseña', async () => {
    const hash = await cifrarClave('obra2027rio');
    expect(hash).not.toContain('obra2027rio');
    expect(await verificarClave('obra2027rio', hash)).toBe(true);
    expect(await verificarClave('obra2027ri0', hash)).toBe(false);
  });

  it('pide largo, letras y números, y que no contenga el usuario', () => {
    expect(problemaConClave('corta1', 'ANALIA')).toMatch(/al menos 10/);
    expect(problemaConClave('soloLetrasAca', 'ANALIA')).toMatch(/letras y números/);
    expect(problemaConClave('1234567890', 'ANALIA')).toMatch(/letras y números/);
    expect(problemaConClave('analia2027xx', 'ANALIA')).toMatch(/nombre de usuario/);
    expect(problemaConClave('quincenal2027', 'ANALIA')).toBeNull();
  });

  it('genera provisorias válidas, distintas y sin caracteres confusos', () => {
    const claves = new Set(Array.from({ length: 50 }, generarClaveProvisoria));
    expect(claves.size).toBe(50);
    for (const c of claves) {
      expect(c).toMatch(/^[a-km-np-z]{8}[2-9]{4}$/);
      expect(problemaConClave(c, 'ANALIA')).toBeNull();
    }
  });
});
