import { describe, expect, it } from 'vitest';
import { armarJornadas, diaArgentina, formatoDuracion, rangoMes } from '@/lib/control-horario';

describe('control horario', () => {
  it('usa el día de Argentina (UTC−3)', () => {
    expect(diaArgentina(new Date('2027-01-12T02:30:00Z'))).toBe('2027-01-11');
    expect(diaArgentina(new Date('2027-01-12T03:00:00Z'))).toBe('2027-01-12');
  });

  it('calcula el rango de un mes en hora argentina', () => {
    const { desde, hasta } = rangoMes(2027, 12);
    expect(desde.toISOString()).toBe('2027-12-01T03:00:00.000Z');
    expect(hasta.toISOString()).toBe('2028-01-01T03:00:00.000Z');
  });

  it('arma primer ingreso, última salida y tiempo por persona y día', () => {
    const j = armarJornadas([
      { login: 'ANALIA', accion: 'FALLIDO', fecha: new Date('2027-01-11T11:58:00Z') },
      { login: 'ANALIA', accion: 'INICIO', fecha: new Date('2027-01-11T12:00:00Z') },
      { login: 'ANALIA', accion: 'CIERRE', fecha: new Date('2027-01-11T15:00:00Z') },
      { login: 'ANALIA', accion: 'INICIO', fecha: new Date('2027-01-11T16:00:00Z') },
      { login: 'ANALIA', accion: 'CIERRE', fecha: new Date('2027-01-11T21:30:00Z') },
      { login: 'ROMINA', accion: 'INICIO', fecha: new Date('2027-01-11T13:00:00Z') },
    ]);
    const analia = j.find((x) => x.login === 'ANALIA')!;
    expect(analia).toMatchObject({ dia: '2027-01-11', ingresos: 2, fallidos: 1, minutos: 570 });
    expect(formatoDuracion(analia.minutos)).toBe('9 h 30 min');
    const romina = j.find((x) => x.login === 'ROMINA')!;
    expect(romina.salida).toBeNull();
    expect(formatoDuracion(romina.minutos)).toBe('—');
  });
});
