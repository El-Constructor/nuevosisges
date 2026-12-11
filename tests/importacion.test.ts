import { describe, expect, it } from 'vitest';
import { leerTabla } from '@/lib/importacion/leer';
import { grupoFijo, mapearIva, planificar } from '@/lib/importacion/sisges';

// Datos inventados con el formato que deja sqlcmd (-s"|" -W).
const contactos = `id|razon_social|titular|prefijo|cargo|domicilio|cp|localidad|ciudad|provincia|telefono|email|email_factura|web|observaciones|alta|baja
--|------------|-------|-------|-----|---------|--|---------|------|---------|--------|-----|-------------|---|-------------|----|----
1|Hormigones del Sur S.A.|Laura Méndez|Ing.|Gerente|Av. San Martín 1450|B1640|San Isidro|Martínez|Buenos Aires|4700-0000|compras@ejemplo.com.ar|NULL|NULL|NULL|2015-03-12|NULL
2|Viejo Cliente SRL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|2008-01-01|NULL
3|Mariana Pérez|NULL|Arq.|NULL|Belgrano 455|X5000|NULL|Córdoba|Córdoba|NULL|NULL|NULL|NULL|NULL|2019-02-02|NULL
4|Agencia Medios Norte|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|2010-01-01|NULL
5|Periodista Invitado|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|2012-01-01|NULL
6|Dado de Baja SA|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|2012-01-01|2020-05-05
7|Nuevo Prospecto|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|NULL|2025-06-01|NULL`;

const clientes = `id_cliente|id|codigo|razon_social|cuit|iva|productor|estado|alta|baja|modificacion
----------|--|------|------------|----|---|---------|------|----|----|------------
10|1|10225|Hormigones del Sur S.A.|30-99999901-4|IVA Responsable Inscripto|GERENCIA|1|2015-03-12|NULL|2024-01-01
11|1|10226|Hormigones del Sur|30999999014|IVA Responsable Inscripto|ANTIGUO VENDEDOR|1|2012-01-01|NULL|2013-01-01
12|3|20871|Mariana Pérez|27-28456789-2|Consumidor Final|NULL|1|2019-02-02|NULL|NULL
13|4|50011|Agencia Medios Norte|30-11111111-0|Responsable Inscripto|ROMINA|1|2010-01-01|NULL|NULL`;

const actividades = `id|primaria|secundaria
--|--------|----------
1|Proveedores de insumos|NULL
5|COLABORADORES / PERIODISTAS|NULL
7|PROSPECTOS|Constructoras`;

const movimientos = `id|tipo|cantidad|ultima
--|----|--------|------
1|ANUNCIANTE|40|2026-10-01
2|ANUNCIANTE|3|2011-05-05
3|SUSCRIPTOR|4|2026-02-01
4|AGENCIA|25|2025-12-01
6|ANUNCIANTE|1|2019-01-01`;

const tablas = () => ({ contactos: leerTabla(contactos), clientes: leerTabla(clientes), actividades: leerTabla(actividades), movimientos: leerTabla(movimientos) });
const criterio = { desde: '2023-01-01', incluirAltasRecientes: true, incluirGruposFijos: true };

describe('lectura de archivos exportados', () => {
  it('lee la salida de sqlcmd: saltea guiones y convierte NULL en vacío', () => {
    const f = leerTabla(contactos);
    expect(f).toHaveLength(7);
    expect(f[0]).toMatchObject({ id: '1', razon_social: 'Hormigones del Sur S.A.', web: '' });
  });

  it('lee CSV con punto y coma y comillas', () => {
    const f = leerTabla('﻿id;razon_social\r\n1;"Pérez; Juan"\r\n2;"Dice ""hola"""');
    expect(f).toEqual([{ id: '1', razon_social: 'Pérez; Juan' }, { id: '2', razon_social: 'Dice "hola"' }]);
  });

  it('reconoce IVA y grupos fijos por nombre', () => {
    expect(mapearIva('IVA Responsable Inscripto')).toBe('RESPONSABLE_INSCRIPTO');
    expect(mapearIva('Consumidor Final')).toBe('CONSUMIDOR_FINAL');
    expect(grupoFijo('COLABORADORES / PERIODISTAS')).toBe('COLABORADORES');
    expect(grupoFijo('Acuerdos Cámaras')).toBe('ACUERDOS CÁMARAS');
    expect(grupoFijo('Constructoras')).toBeNull();
  });
});

describe('plan de importación', () => {
  it('trae solo lo que tiene actividad, grupos fijos o alta reciente', () => {
    const { contactos: c, informe } = planificar(tablas(), criterio, ['Gerencia', 'Romina', 'Elco']);
    expect(c.map((x) => x.sisgesIdContacto).sort()).toEqual([1, 3, 4, 5, 7]);
    expect(informe.descartados).toEqual({ baja: 1, sinActividad: 1, sinNombre: 0 });
    expect(informe.porMotivo).toEqual({ movimientos: 3, grupo: 1, 'alta reciente': 1 });
  });

  it('sin altas recientes ni grupos fijos, solo los que tienen órdenes', () => {
    const { contactos: c } = planificar(tablas(), { desde: '2023-01-01', incluirAltasRecientes: false, incluirGruposFijos: false }, []);
    expect(c.map((x) => x.sisgesIdContacto).sort()).toEqual([1, 3, 4]);
  });

  it('arma la ficha con el registro de cliente más reciente', () => {
    const { contactos: c, informe } = planificar(tablas(), criterio, ['Gerencia', 'Romina', 'Elco']);
    const h = c.find((x) => x.sisgesIdContacto === 1)!;
    expect(h).toMatchObject({
      codigo: '10225', documento: '30999999014', documentoBase: '99999901', tipoDocumento: 'CUIT', condicionIva: 'RESPONSABLE_INSCRIPTO',
      productor: 'Gerencia', roles: ['PUBLICIDAD'], localidad: 'Martínez', grupos: ['PROVEEDORES DE INSUMOS'], sisgesIdsCliente: [10, 11], movimientosSisges: 40, activo: true,
    });
    const m = c.find((x) => x.sisgesIdContacto === 3)!;
    expect(m).toMatchObject({ tipoDocumento: 'CUIL', roles: ['SUSCRIPTOR'], condicionIva: 'CONSUMIDOR_FINAL' });
    expect(c.find((x) => x.sisgesIdContacto === 4)!.roles).toEqual(['AGENCIA']);
    expect(c.find((x) => x.sisgesIdContacto === 5)!.grupos).toEqual(['COLABORADORES']);
    expect(c.find((x) => x.sisgesIdContacto === 7)!.grupos).toEqual(['PROSPECTOS', 'CONSTRUCTORAS']);
    expect(informe.documentoInvalido).toEqual([{ razonSocial: 'Agencia Medios Norte', documento: '30111111110' }]);
    expect(informe.agencias[0]).toEqual({ razonSocial: 'Agencia Medios Norte', ordenes: 25 });
  });
});
