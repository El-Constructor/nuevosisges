import { describe, expect, it } from 'vitest';
import { errorCuit, errorDocumento, formatoDocumento } from '@/lib/contactos/documento';
import { claveNombre, documentoBase, dominioMail, similitudNombre } from '@/lib/contactos/normalizar';
import { buscarParecidos, paresDuplicados, veredicto } from '@/lib/contactos/duplicados';

// CUIT de ejemplo con dígito verificador correcto (no son de empresas reales).
const CUIT_OK = '30-99999901-4';
const CUIT_OK_2 = '30-99999902-2';

describe('documento', () => {
  it('valida el dígito verificador del CUIT', () => {
    expect(errorCuit(CUIT_OK)).toBeNull();
    expect(errorCuit('30-99999901-5')).toMatch(/dígito verificador/);
    expect(errorCuit('30-9999990')).toMatch(/11 números/);
  });

  it('anunciantes y agencias necesitan CUIT; suscriptores, cualquier documento; prospectos, opcional', () => {
    expect(errorDocumento('CUIT', '', ['PUBLICIDAD'])).toMatch(/obligatorio/);
    expect(errorDocumento('DNI', '28456789', ['AGENCIA'])).toMatch(/necesitan CUIT/);
    expect(errorDocumento('CUIT', CUIT_OK, ['PUBLICIDAD'])).toBeNull();
    expect(errorDocumento('DNI', '', ['SUSCRIPTOR'])).toMatch(/obligatorio para suscriptores/);
    expect(errorDocumento('DNI', '28.456.789', ['SUSCRIPTOR'])).toBeNull();
    expect(errorDocumento('DNI', '284567', ['SUSCRIPTOR'])).toMatch(/7 u 8/);
    expect(errorDocumento('CUIL', '20-25111222-4', ['SUSCRIPTOR'])).toBeNull();
    expect(errorDocumento(null, '', [])).toBeNull();
  });

  it('formatea para mostrar', () => {
    expect(formatoDocumento('CUIT', '30999999014')).toBe(CUIT_OK);
    expect(formatoDocumento('DNI', '28456789')).toBe('28.456.789');
  });
});

describe('normalización de nombres', () => {
  it('ignora tildes, mayúsculas, puntos y tipo societario', () => {
    expect(claveNombre('Hormigones del Sur S.A.')).toBe(claveNombre('HORMIGONES DEL SUR SA'));
    expect(claveNombre('Viales Andinos S.R.L.')).toBe('viales andinos');
  });

  it('mide similitud', () => {
    expect(similitudNombre('Hormigones del Sur S.A.', 'hormigones del sur')).toBe(1);
    expect(similitudNombre('Hormigon Del Sur SA', 'Hormigones del Sur S.A.')).toBeGreaterThanOrEqual(0.75);
    expect(similitudNombre('Grúas del Litoral', 'Viales Andinos')).toBeLessThan(0.5);
  });

  it('compara el DNI dentro del CUIT/CUIL', () => {
    expect(documentoBase('20-28456789-3')).toBe(documentoBase('28.456.789'));
    expect(documentoBase('123')).toBeNull();
  });

  it('no toma en cuenta mails genéricos', () => {
    expect(dominioMail('ventas@empresa.com.ar')).toBe('empresa.com.ar');
    expect(dominioMail('alguien@gmail.com')).toBeNull();
  });
});

describe('duplicados', () => {
  const base = [
    { id: 1, razonSocial: 'Hormigones del Sur S.A.', documento: '30999999014', email: 'compras@hormigones.com.ar' },
    { id: 2, razonSocial: 'Viales Andinos S.R.L.', documento: '30999999022' },
    { id: 3, razonSocial: 'Pérez, Mariana', documento: '28456789' },
  ];

  it('mismo documento: bloquea aunque el nombre sea otro', () => {
    const p = buscarParecidos({ razonSocial: 'HDS', documento: CUIT_OK }, base);
    expect(p[0]).toMatchObject({ id: 1, seguro: true });
    expect(veredicto(p, CUIT_OK, true).tipo).toBe('bloqueado');
  });

  it('mismo nombre sin documento: bloquea', () => {
    const p = buscarParecidos({ razonSocial: 'HORMIGONES DEL SUR SA' }, base);
    expect(veredicto(p, '', false).tipo).toBe('bloqueado');
  });

  it('mismo nombre con otro CUIT: pide confirmación, no bloquea', () => {
    const p = buscarParecidos({ razonSocial: 'Hormigones del Sur S.A.', documento: '30-99999905-7' }, base);
    expect(p[0].seguro).toBe(false);
    expect(veredicto(p, '30999999057', false).tipo).toBe('confirmar');
    expect(veredicto(p, '30999999057', true).tipo).toBe('ok');
  });

  it('nombre parecido sin documento: no deja seguir hasta cargar el documento', () => {
    const p = buscarParecidos({ razonSocial: 'Hormigon del Sur' }, base);
    expect(p).toHaveLength(1);
    expect(veredicto(p, '', true).tipo).toBe('bloqueado');
  });

  it('una persona con el DNI dentro de su CUIL es la misma', () => {
    const p = buscarParecidos({ razonSocial: 'Mariana Pérez', documento: '27-28456789-2' }, base);
    expect(p.some((x) => x.id === 3 && x.seguro)).toBe(true);
  });

  it('nada parecido: ok', () => {
    expect(veredicto(buscarParecidos({ razonSocial: 'Grúas del Litoral S.A.', documento: '30-99999903-0' }, base), '30999999030', false).tipo).toBe('ok');
  });

  it('el mail compartido solo no alcanza para avisar', () => {
    expect(buscarParecidos({ razonSocial: 'Otra Empresa', email: 'x@hormigones.com.ar' }, base)).toHaveLength(0);
  });

  it('encuentra pares en la base', () => {
    const pares = paresDuplicados([...base, { id: 9, razonSocial: 'Hormigon Del Sur SA', documento: '30999999014' }, { id: 10, razonSocial: 'Viales Andinos' }]);
    expect(pares).toEqual(expect.arrayContaining([
      expect.objectContaining({ a: 1, b: 9, motivos: expect.arrayContaining(['mismo documento']) }),
      expect.objectContaining({ a: 2, b: 10, motivos: ['mismo nombre'] }),
    ]));
    expect(pares.some((p) => p.a === 1 && p.b === 2)).toBe(false);
  });
});
