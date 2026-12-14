import { describe, expect, it } from 'vitest';
import { calcularAviso, claveLista, errorDeCupo, errorDePrecio, importeConIva, mesesCubiertos, type MedidaCalculo } from '@/lib/publicidad/precios';

const base: MedidaCalculo = { producto: 'EL_CONSTRUCTOR', nombre: '', porModulo: false, modulos: 0, fraccion: 0, insert: false, unico: false, grupoCupo: null, fijo: false, rotativo: false };
const pagina = { ...base, nombre: '1 página', modulos: 32 };
const modulo = { ...base, nombre: 'Módulo', modulos: 1, porModulo: true };
const auInsert = { ...base, producto: 'AREA_URBANA' as const, insert: true };
const auMedia = { ...base, producto: 'AREA_URBANA' as const, fraccion: 0.5 };
const banner = { ...base, producto: 'ONLINE' as const };

describe('precio de un aviso', () => {
  it('El Constructor: precio par o impar, y ocupa 1 página', () => {
    const p = { precio: 1617000, precioImpar: 2023000 };
    expect(calcularAviso(pagina, p, {})).toMatchObject({ lista: 1617000, precio: 1617000, lado: 'PAR', modulos: 32, paginas: 1 });
    expect(calcularAviso(pagina, p, { lado: 'IMPAR' })).toMatchObject({ lista: 2023000, lado: 'IMPAR' });
  });

  it('por módulo: precio × módulos', () => {
    expect(calcularAviso(modulo, { precio: 140000, precioImpar: null }, { cantidad: 3 })).toMatchObject({ lista: 420000, modulos: 3, lado: null, paginas: 0.094 });
  });

  it('descuento o precio final: uno calcula el otro', () => {
    const p = { precio: 1000000, precioImpar: null };
    expect(calcularAviso(pagina, p, { descuento: 10 })).toMatchObject({ precio: 900000, descuento: 10 });
    expect(calcularAviso(pagina, p, { precioFinal: 870000 })).toMatchObject({ precio: 870000, descuento: 13 });
  });

  it('Área Urbana: fracción de página e insert con +20 % cada 2 páginas extra', () => {
    expect(calcularAviso(auMedia, { precio: 1313000, precioImpar: null }, {})).toMatchObject({ lista: 1313000, paginas: 0.5 });
    expect(calcularAviso(auInsert, { precio: 3640000, precioImpar: null }, { paginasInsert: 4 })).toMatchObject({ lista: 3640000, paginasInsert: 4 });
    expect(calcularAviso(auInsert, { precio: 3640000, precioImpar: null }, { paginasInsert: 8 })).toMatchObject({ lista: 5096000, paginasInsert: 8 });
    expect(calcularAviso(auInsert, { precio: 3640000, precioImpar: null }, { paginasInsert: 5 }).paginasInsert).toBe(6);
  });

  it('online: precio × unidades', () => {
    expect(calcularAviso(banner, { precio: 1008000, precioImpar: null }, { cantidad: 3 })).toMatchObject({ lista: 3024000, paginas: 0 });
  });

  it('a consultar: precio acordado', () => {
    const a = calcularAviso({ ...base, nombre: 'Insert' }, { precio: null, precioImpar: null }, { precioFinal: 500000 });
    expect(a).toMatchObject({ lista: null, precio: 500000, descuento: 0 });
    expect(errorDePrecio(a, { sinTope: false, sinCargo: false })).toBeNull();
    expect(errorDePrecio({ ...a, precio: 0 }, { sinTope: false, sinCargo: false })).toMatch(/precio acordado/);
  });
});

describe('tope de descuento y validaciones', () => {
  const p = { precio: 1000000, precioImpar: null };
  it('15 % para vendedores; Gerencia sin tope; sin cargo no controla', () => {
    expect(errorDePrecio(calcularAviso(pagina, p, { descuento: 15 }), { sinTope: false, sinCargo: false })).toBeNull();
    expect(errorDePrecio(calcularAviso(pagina, p, { descuento: 16 }), { sinTope: false, sinCargo: false })).toMatch(/máximo es 15 %.*850\.000/);
    expect(errorDePrecio(calcularAviso(pagina, p, { descuento: 40 }), { sinTope: true, sinCargo: false })).toBeNull();
    expect(errorDePrecio(calcularAviso(pagina, p, { descuento: 100 }), { sinTope: false, sinCargo: true })).toBeNull();
  });
  it('el precio no supera la lista', () => {
    expect(errorDePrecio(calcularAviso(pagina, p, { precioFinal: 1100000 }), { sinTope: true, sinCargo: false })).toMatch(/superar/);
  });
  it('IVA 10,5 %', () => {
    expect(importeConIva(1000000)).toBe(1105000);
  });
  it('lista según producto y edición', () => {
    expect(claveLista('EL_CONSTRUCTOR', 'QUINCENAL')).toBe('quincenal');
    expect(claveLista('EL_CONSTRUCTOR', 'ESPECIAL')).toBe('especiales');
    expect(claveLista('AREA_URBANA')).toBe('area-urbana');
    expect(claveLista('ONLINE')).toBe('online');
  });
});

describe('cupo de banners', () => {
  const fijo = { grupoCupo: 'bhh', fijo: true, rotativo: false };
  const rot = { grupoCupo: 'bhh', fijo: false, rotativo: true };
  it('meses que cubre', () => {
    expect(mesesCubiertos('2026-11', 3)).toEqual(['2026-11', '2026-12', '2027-01']);
  });
  it('el fijo es exclusivo y los rotativos llegan a 3', () => {
    expect(errorDeCupo(fijo, '2027-01', 1, [])).toBeNull();
    expect(errorDeCupo(fijo, '2027-01', 1, [{ ...fijo, periodo: '2026-12', cantidad: 2, quien: 'OP 1' }])).toMatch(/ya hay un fijo \(OP 1\)/);
    expect(errorDeCupo(rot, '2027-01', 1, [{ ...fijo, periodo: '2027-01', cantidad: 1, quien: 'OP 1' }])).toMatch(/vendido como fijo/);
    const tres = [1, 2, 3].map((n) => ({ ...rot, periodo: '2027-01', cantidad: 1, quien: `OP ${n}` }));
    expect(errorDeCupo(rot, '2027-01', 1, tres.slice(0, 2))).toBeNull();
    expect(errorDeCupo(rot, '2027-01', 1, tres)).toMatch(/3 anunciantes/);
    expect(errorDeCupo(fijo, '2027-01', 1, tres.slice(0, 1))).toMatch(/hay 1 rotativo/);
    expect(errorDeCupo({ grupoCupo: 'otro', fijo: true, rotativo: false }, '2027-01', 1, tres)).toBeNull();
  });
});
