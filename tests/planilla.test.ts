import { describe, expect, it } from 'vitest';
import { entregaDeColor, fechaDeTexto, leerHoja, limpiarMails, provinciaDeTexto, ubicacionDeTexto } from '@/lib/importacion/planilla';
import { planDeTexto } from '@/lib/suscripciones/planes';

describe('planilla de suscriptores: piezas', () => {
  it('reconoce los planes como están escritos a mano', () => {
    expect(planDeTexto('vence el 02/08/2027- combo full anual')).toBe('combo-anual');
    expect(planDeTexto('VENCE EL 18/12/2026 - ELCO ANUAL')).toBe('periodico-anual');
    expect(planDeTexto('VENCE EL 01/01/2027  ELCO BIABUAL')).toBe('periodico-bianual');
    expect(planDeTexto('ELCO FULL BIANUAL')).toBe('periodico-bianual');
    expect(planDeTexto('COMBO MENSUAL - VENCIMIENTO 04-11-2026')).toBe('combo-mensual');
    expect(planDeTexto('combo semestral -  Vencimiento 24-05-2027')).toBe('combo-semestral');
    expect(planDeTexto('algo raro')).toBeNull();
  });

  it('lee fechas escritas de distintas formas', () => {
    expect(fechaDeTexto('vence el 02/08/2027- combo')).toEqual({ fecha: '2027-08-02', aproximada: false });
    expect(fechaDeTexto('VENCIMIENTO 18-12-2026')).toEqual({ fecha: '2026-12-18', aproximada: false });
    expect(fechaDeTexto('VENCE El 05/04/ 2027 - Elco Anual')).toEqual({ fecha: '2027-04-05', aproximada: false });
    expect(fechaDeTexto('VENCE EN JUNIO 2027 - COMBO')).toEqual({ fecha: '2027-06-30', aproximada: true });
    expect(fechaDeTexto('VENCE EL 31/02/2027')).toBeNull();
    expect(fechaDeTexto('VENCE EL 31/11/2027')).toBeNull();
    expect(fechaDeTexto('vence 1/03/2027 -  ELCO ANUAL')).toEqual({ fecha: '2027-03-01', aproximada: false });
  });

  it('separa localidad, provincia y CP, y corrige provincias mal escritas', () => {
    expect(ubicacionDeTexto('ROSARIO -  SNTA FE')).toEqual({ localidad: 'Rosario', provincia: 'Santa Fe', cp: null, provinciaReconocida: true });
    expect(ubicacionDeTexto('Pueblo Ejemplo -  Cordoba - CP 5220')).toEqual({ localidad: 'Pueblo Ejemplo', provincia: 'Córdoba', cp: '5220', provinciaReconocida: true });
    expect(ubicacionDeTexto('Villa Ejemplo, Buenos Aires').provincia).toBe('Buenos Aires');
    expect(ubicacionDeTexto('C.A.B.A.')).toMatchObject({ localidad: 'CABA', provincia: 'Ciudad Autónoma de Buenos Aires' });
    expect(ubicacionDeTexto('Pueblo Ejemplo- Buenos Aires- 1890')).toMatchObject({ localidad: 'Pueblo Ejemplo', provincia: 'Buenos Aires', cp: '1890' });
    expect(ubicacionDeTexto('C.A.B.A. -  Cp 1413')).toMatchObject({ localidad: 'CABA', cp: '1413' });
    expect(ubicacionDeTexto('Ciudad - La Pampa - L6300')).toMatchObject({ provincia: 'La Pampa', cp: 'L6300' });
    expect(ubicacionDeTexto('LA PLATA - BUENBOS AIRES').provincia).toBe('Buenos Aires');
    expect(ubicacionDeTexto('Ciudad -  Neuquen -8300')).toMatchObject({ provincia: 'Neuquén', cp: '8300' });
    expect(ubicacionDeTexto('PUEBLO -  PARTIDO RARO').provinciaReconocida).toBe(false);
    expect(provinciaDeTexto('Santiago del Estero')).toBe('Santiago del Estero');
    expect(provinciaDeTexto('Narnia')).toBeNull();
  });

  it('forma de entrega por color de la fila', () => {
    expect(entregaDeColor({ r: 1, g: 1, b: 0 })).toBe('MOTO');
    expect(entregaDeColor({ r: 0.29, g: 0.53, b: 0.91 })).toBe('CORREO');
    expect(entregaDeColor({ r: 0.31, g: 0.51, b: 0.74 })).toBe('CORREO');
    expect(entregaDeColor({ r: 0.81, g: 0.89, b: 0.95 })).toBe('GESTIONES_GLOBALES');
    expect(entregaDeColor({ r: 0.94, g: 0.94, b: 0.94 })).toBe('GESTIONES_GLOBALES');
    expect(entregaDeColor(null)).toBe('GESTIONES_GLOBALES');
  });

  it('corrige mails con comas y separa varios', () => {
    expect(limpiarMails('info@ejemplo5,com,ar')).toEqual({ valor: 'info@ejemplo5.com.ar', corregido: true, invalido: false });
    expect(limpiarMails('a@x.com.ar; b@x.com.ar')).toEqual({ valor: 'a@x.com.ar; b@x.com.ar', corregido: false, invalido: false });
    expect(limpiarMails('sin arroba').invalido).toBe(true);
    expect(limpiarMails('a@x.com.ar b@y.com.ar').valor).toBe('a@x.com.ar; b@y.com.ar');
  });
});

describe('planilla de suscriptores: pestañas', () => {
  const amarillo = { r: 1, g: 1, b: 0 };
  const azul = { r: 0.29, g: 0.53, b: 0.91 };
  it('pestaña de tradicionales (datos inventados)', () => {
    const filas = [
      { numero: 1, color: null, valores: ['CLIENTE SUSCRIPTOR TRADICIONAL EMPRESA Y CONTACTO', 'VENCIMIENTO Y TIPO DE SUSCRIPCIÓN', 'DOMICILIO', 'CODIGO POSTAL', 'LOCALIDAD PROVINCIA', 'Contacto', 'Correo electronico'] },
      { numero: 2, color: amarillo, valores: ['EMPRESA EJEMPLO S.A. At Juan', 'vence el 02/08/2027- combo full anual', 'Calle Falsa 123', '2000', 'ROSARIO -  SNTA FE', 'Juan Prueba', 'juan@ejemplo.com.ar'] },
      { numero: 3, color: azul, valores: ['OTRA EJEMPLO SRL', 'VENCE EL 18/12/2026 - ELCO BIANUAL', 'Ruta 1 km 2', 'X5000', 'CORDOBA - CORDOBA', '', ''] },
      { numero: 4, color: null, valores: ['', '', '', '', '', '', ''] },
    ];
    const r = leerHoja('TRADICIONALES', filas, 'TRANSFERENCIA', '2026-12-14');
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ plan: 'combo-anual', vencimiento: '2027-08-02', codigoPostal: '2000', localidad: 'Rosario', provincia: 'Santa Fe', titular: 'Juan Prueba', formaEntrega: 'MOTO', modalidad: 'TRANSFERENCIA' });
    expect(r[0].avisos).toContain('el nombre incluye la persona de contacto ("At…")');
    expect(r[1]).toMatchObject({ plan: 'periodico-bianual', formaEntrega: 'CORREO', localidad: 'Cordoba', provincia: 'Córdoba' });
  });

  it('pestaña de débitos (datos inventados)', () => {
    const filas = [
      { numero: 1, color: null, valores: ['CONTACTO  Y EMPRESA ', 'DOMICILIO ACTUALIZADO', 'LOCALIDAD  PROVINCIA Y CP', 'Tipo y vencimiento de suscripción ', 'Contacto', 'Mail de contacto'] },
      { numero: 2, color: { r: 0.79, g: 0.85, b: 0.97 }, valores: ['EJEMPLO S.A', 'CALLE 3 MZ 40', 'Pueblo -  Cordoba - CP 5220', 'COMBO FULL MENSUAL - VENCIMIENTO 04-11-2026', 'Ana Prueba', 'ana@ejemplo5,com,ar'] },
      { numero: 3, color: amarillo, valores: ['SIN PLAN SRL', 'Calle 1', 'C.A.B.A.', '', '', ''] },
    ];
    const r = leerHoja('DÉBITOS', filas, 'DEBITO', '2026-12-14');
    expect(r[0]).toMatchObject({ plan: 'combo-mensual', vencimiento: '2026-11-04', codigoPostal: '5220', provincia: 'Córdoba', email: 'ana@ejemplo5.com.ar', formaEntrega: 'GESTIONES_GLOBALES', modalidad: 'DEBITO' });
    expect(r[0].avisos).toEqual(expect.arrayContaining(['vencida el 04/11/2026', 'mail corregido (tenía comas)']));
    expect(r[1].avisos).toContain('sin plan ni vencimiento');
  });
});

import { buscarEnSisges, candidatosSisges } from '@/lib/importacion/suscriptores';

describe('búsqueda del documento en SisGes', () => {
  const candidatos = candidatosSisges(
    [
      { id: '1', razon_social: 'EMPRESA EJEMPLO S.A.', email: 'info@ejemplo.com.ar', email_factura: '' },
      { id: '2', razon_social: 'OTRA EJEMPLO SRL', email: '', email_factura: '' },
      { id: '3', razon_social: 'OTRA EJEMPLO S.A.', email: '', email_factura: '' },
    ],
    [
      { id: '1', cuit: '30-99999901-4', alta: '2010-01-01', modificacion: '' },
      { id: '1', cuit: '30-99999902-2', alta: '2020-01-01', modificacion: '' },
    ],
  );

  it('usa el CUIT del registro de cliente más reciente', () => {
    expect(candidatos[0].documento).toBe('30999999022');
  });

  it('encuentra por mail aunque el nombre esté escrito distinto', () => {
    expect(buscarEnSisges('EJEMPLO SA At Juan', ['INFO@ejemplo.com.ar'], candidatos)).toMatchObject({ candidato: { idContacto: 1 }, por: 'mail' });
  });

  it('encuentra por nombre muy parecido', () => {
    expect(buscarEnSisges('Empresa Ejemplo SA', [], candidatos)).toMatchObject({ candidato: { idContacto: 1 }, por: 'nombre' });
  });

  it('si hay dos igual de parecidos, no elige', () => {
    expect(buscarEnSisges('Otra Ejemplo', [], candidatos)).toBeNull();
  });
});

import { candidatosColppy } from '@/lib/importacion/suscriptores';
import { leerTabla } from '@/lib/importacion/leer';

describe('clientes de Colppy', () => {
  // Títulos reales del listado de clientes de Colppy; datos inventados.
  const texto = [
    'Razón Social\tNombre Fantasia\tCiudad\tCondición IVA\tCUIT\tEmail\tDNI\tEmail de Contacto 1\tEmail de Contacto 2',
    'EMPRESA EJEMPLO S.A.\tEjemplo\tRosario\tResponsable Inscripto\t30-99999901-4\tinfo@ejemplo.com.ar\t\t\t',
    'PEREZ MARIANA\t\tCórdoba\tConsumidor Final\t\t\t28456789\tmariana@ejemplo.com\t',
  ].join('\n');

  it('toma CUIT, o DNI si no hay CUIT, la condición de IVA y todos los mails', () => {
    const c = candidatosColppy(leerTabla(texto));
    expect(c[0]).toMatchObject({ idContacto: null, razonSocial: 'EMPRESA EJEMPLO S.A.', documento: '30999999014', condicionIva: 'RESPONSABLE_INSCRIPTO', emails: ['info@ejemplo.com.ar'] });
    expect(c[1]).toMatchObject({ documento: '28456789', condicionIva: 'CONSUMIDOR_FINAL', emails: ['mariana@ejemplo.com'] });
  });
});
