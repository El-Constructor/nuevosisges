# Sistema de gestión Elco

Sistema de gestión de **Elco Editores** (El Constructor y Área Urbana). Reemplaza a SisGes.

- Relevamiento de SisGes: https://claude.ai/artifact/PCjheN9ewRmRMePRzb9s3s
- Plan de construcción: https://claude.ai/artifact/KF6reSk3dXdazuZeogHLC7
- Prototipo navegable: https://claude.ai/artifact/D8UqhrxWAfyQZEoFSNGqU1

## Estado

| Etapa | Contenido | Estado |
|---|---|---|
| 0 | Base: ingreso seguro, usuarios, niveles, control horario, historial de cambios | ✅ hecha |
| 1 | Contactos (ficha única, roles, grupos, duplicados) y migración desde SisGes | ✅ hecha (falta correr la importación real) |
| 2 | Publicidad: tarifario, OP, planilla de edición | ✅ hecha |
| 3 | Suscripciones y expedición | en curso: planes, suscripciones e importación de la planilla |
| 4 | Colppy: facturación y cobranzas | pendiente |
| 5 | Comisiones y mailing | pendiente |
| 6 | Uso en paralelo con SisGes y puesta en marcha | pendiente |

## Qué hay en la etapa 0

- **Ingreso** con usuario y contraseña. Las contraseñas se guardan cifradas (bcrypt). Tras 5 intentos fallidos en 15 minutos el usuario queda bloqueado 15 minutos. La sesión dura 12 horas.
- **Contraseña provisoria:** al crear un usuario o blanquearle la clave, el sistema muestra una provisoria una sola vez. Al ingresar, obliga a elegir una propia: al menos 10 caracteres, con letras y números, sin el nombre de usuario.
- **Niveles:** Gerencia, Administración general, Administración, Ventas y Suscripciones. Cada nivel define qué secciones del menú se ven y qué permisos especiales tiene: cambiar precios, unir duplicados, anular OP, descuento sin tope y administrar usuarios.
- **Control horario:** primer ingreso, última salida y tiempo de cada persona por día, por mes. Quien no administra usuarios ve solo sus propios registros.
- **Historial:** todo cambio en usuarios y niveles queda registrado (quién, cuándo, antes y después).

## Qué hay en la etapa 1

- **Contactos:** una sola ficha por empresa o persona, con tipo de cliente (publicidad, suscriptor, agencia), grupos, productor, forma de entrega y ejemplares por acuerdo. Búsqueda por nombre, código o CUIT, que también encuentra nombres escritos distinto.
- **Documento:** anunciantes y agencias, CUIT obligatorio; suscriptores, CUIT, CUIL o DNI; prospectos, opcional. Se valida el dígito verificador.
- **Duplicados:** mismo documento o mismo nombre → "ESTE CONTACTO YA EXISTE", no deja seguir. Nombre parecido con otro CUIT → pide confirmar. El aviso aparece mientras se escribe. "Revisar duplicados" lista los pares ya cargados y permite unirlos (permiso "Unir contactos duplicados").
- **Eliminar:** solo fichas sin movimientos. Todo cambio queda en el historial de la ficha.
- **Grupos:** alta, renombrar, borrar vacíos y unir (renombrando uno con el nombre de otro). PROSPECTOS, COLABORADORES y ACUERDOS CÁMARAS son fijos.

## Qué hay en la etapa 2

- **Nueva OP:** cliente (solo activos de Publicidad, con CUIT), productor, condición de pago (contado, cuotas con 2 o 3 vencimientos, contrapublicación, sin cargo) y agencia (SI-AGE). Un aviso se carga en varias ediciones a la vez. El precio sale de la lista vigente (Quincenal o Especiales según la edición, Área Urbana, Online); par o impar en El Constructor; por módulo; insert de Área Urbana con +20 % cada 2 páginas. IVA 10,5 %.
- **Controles:** tope de descuento 15 % (sin tope con el permiso «Descuento sin tope»), destacados que se venden una sola vez por edición, banners fijos exclusivos y rotativos hasta 3 por mes. Si una edición se pasa de páginas o ya cerró, avisa pero deja guardar.
- **Órdenes:** listado, detalle para imprimir y anulación con motivo (permiso «Anular una OP»). La OP anulada libera sus espacios.
- **Planilla de edición:** ocupación, módulos, importe, avisos, resumen por productor y por tipo de aviso, y copiar para Excel.
- **Ediciones y fechas:** diciembre de 2026 y calendario 2027 cargados (especiales «a confirmar»), con feriados marcados. Se agregan y modifican desde la pantalla.
- **Tarifario:** versiones con fecha de vigencia; nueva versión con aumento redondeado a $ 1.000; los precios de una versión se corrigen mientras ninguna OP la use (permiso «Cambiar precios»).
- **Productores:** qué vende cada uno (publicidad y/o suscripciones: solo los de publicidad aparecen en las OP; Carolina vende solo suscripciones), comisión de publicidad y de suscripciones (venta, cobranza y débito), activar y desactivar.
- **Numeración de OP:** sigue la de SisGes: la última fue la 13153, así que la primera del sistema nuevo es la 13154 (la carga `npm run db:seed`).

## Importar contactos desde SisGes

No se importa todo: solo los contactos con actividad reciente. El criterio se elige al correr la importación.

1. En el servidor de SisGes, copiar la carpeta `scripts/sisges` y ejecutar `exportar-sisges.bat` (solo lee la base). Deja 4 archivos en `scripts/sisges/exportacion`. **Tienen datos de clientes: no mandarlos por mail ni subirlos a GitHub.**
2. Copiar esa carpeta a la máquina del sistema nuevo y ver el informe, sin importar nada:
   ```bash
   npm run importar:sisges -- --carpeta ruta/a/exportacion --desde 2023-01-01
   ```
   Trae los contactos con órdenes (de publicidad o suscripción) desde esa fecha, los dados de alta desde esa fecha y los de PROSPECTOS, COLABORADORES y ACUERDOS CÁMARAS. `--sin-altas` y `--sin-grupos` los dejan afuera.
3. Si el informe está bien, repetir con `--confirmar`. Se puede volver a correr: lo ya importado no se toca.

## Importar los suscriptores actuales (planilla de Drive)

1. Los tres archivos (planilla, clientes de Colppy y exportación de SisGes) tienen datos de clientes: se copian a una carpeta del servidor solo para importar y después se borran. Nunca por mail ni a GitHub.
2. En Drive, abrir **PLANILLA_suscriptores tradicionales_DEBITOS_MARCADOS** → Archivo → Descargar → Microsoft Excel (.xlsx). Guardarlo en la máquina del sistema nuevo, **no en el repositorio**.
3. Ver el informe sin importar nada. Con `--sisges` busca el CUIT/DNI de cada uno en la exportación de SisGes:
   ```bash
   npm run importar:suscriptores -- --archivo ruta/planilla.xlsx --sisges ruta/a/exportacion --colppy ruta/clientes-colppy.xlsx
   ```
   `--colppy` es el listado de clientes descargado de Colppy (Excel o CSV): a los que no aparecen en SisGes, o aparecen sin documento, les completa el CUIT (o DNI) y la condición de IVA.
4. Revisar `informe-suscriptores.txt` (queda al lado del Excel) y, si está bien, repetir con `--confirmar`.

Reglas: lee las pestañas TRADICIONALES (transferencia) y DÉBITOS (Mercado Pago). Forma de entrega por el color de la fila: amarillo, moto; azul fuerte, Correo Argentino; el resto, Gestiones Globales. ELCO ANUAL es el Periódico Anual; los bianuales siguen hasta vencer y al renovar pasan a anual. Productora: Carolina. Si el contacto ya existe, le suma el rol de suscriptor. Se puede volver a correr sin duplicar.

## Para programar

Requisitos: Node 20 o superior y PostgreSQL 16.

```bash
cp .env.example .env        # completar DATABASE_URL
npm install
npm run db:migrate          # crea las tablas
SEED_ADMIN_LOGIN=ANALIA SEED_ADMIN_NOMBRE="Analía" npm run db:seed
npm run dev                 # http://localhost:3000
```

El seed crea los niveles y el primer usuario con nivel Gerencia. Si no se le pasa `SEED_ADMIN_PASSWORD`, genera una contraseña provisoria y la muestra una sola vez.

Pruebas: usan otra base (`TEST_DATABASE_URL`, por defecto `sisges_test` en localhost) que se vacía en cada prueba.

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

Cada cambio que se sube a GitHub corre automáticamente las pruebas, los tipos, el estilo y la compilación.

## Tecnología

Next.js 15 (App Router y server actions), React 19, TypeScript, Prisma 6 con PostgreSQL, zod y Vitest.

## Seguridad

- Nunca subir `.env` ni contraseñas, tokens o claves de Colppy, Mercado Pago o Google: van en la configuración segura del servidor.
- Nunca subir datos de clientes (backups de SisGes, Excel de suscriptores) a este repositorio.
