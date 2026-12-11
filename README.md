# Sistema de gestión Elco

Sistema de gestión de **Elco Editores** (El Constructor y Área Urbana). Reemplaza a SisGes.

- Relevamiento de SisGes: https://claude.ai/artifact/PCjheN9ewRmRMePRzb9s3s
- Plan de construcción: https://claude.ai/artifact/KF6reSk3dXdazuZeogHLC7
- Prototipo navegable: https://claude.ai/artifact/D8UqhrxWAfyQZEoFSNGqU1

## Estado

| Etapa | Contenido | Estado |
|---|---|---|
| 0 | Base: ingreso seguro, usuarios, niveles, control horario, historial de cambios | ✅ hecha |
| 1 | Contactos (ficha única, roles, grupos, duplicados) y migración desde SisGes | pendiente |
| 2 | Publicidad: tarifario, OP, planilla de edición | pendiente |
| 3 | Suscripciones y expedición | pendiente |
| 4 | Colppy: facturación y cobranzas | pendiente |
| 5 | Comisiones y mailing | pendiente |
| 6 | Uso en paralelo con SisGes y puesta en marcha | pendiente |

## Qué hay en la etapa 0

- **Ingreso** con usuario y contraseña. Las contraseñas se guardan cifradas (bcrypt). Tras 5 intentos fallidos en 15 minutos el usuario queda bloqueado 15 minutos. La sesión dura 12 horas.
- **Contraseña provisoria:** al crear un usuario o blanquearle la clave, el sistema muestra una provisoria una sola vez. Al ingresar, obliga a elegir una propia: al menos 10 caracteres, con letras y números, sin el nombre de usuario.
- **Niveles:** Gerencia, Administración general, Administración, Ventas y Suscripciones. Cada nivel define qué secciones del menú se ven y qué permisos especiales tiene: cambiar precios, unir duplicados, anular OP, descuento sin tope y administrar usuarios.
- **Control horario:** primer ingreso, última salida y tiempo de cada persona por día, por mes. Quien no administra usuarios ve solo sus propios registros.
- **Historial:** todo cambio en usuarios y niveles queda registrado (quién, cuándo, antes y después).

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
