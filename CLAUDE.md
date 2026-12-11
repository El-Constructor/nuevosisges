# Sistema de gestión Elco: guía para trabajar en el código

Leer primero `README.md`. Documentos de referencia: relevamiento de SisGes, plan de construcción y prototipo (links en el README). El prototipo es la referencia de pantallas y reglas de negocio.

## Convenciones

- Todo en español rioplatense: código de dominio (modelos, funciones, variables), textos de pantalla, mensajes de error y commits. Voseo en la interfaz ("Elegí un nivel").
- Lógica de negocio en `src/lib/` como funciones puras o con Prisma, sin dependencias de Next. Las páginas y server actions (`src/app/**`) solo validan sesión con `requerirUsuario` y llaman a `src/lib`.
- Cada server action vuelve a verificar sesión y permiso: no confiar en que la pantalla no muestre el botón.
- Toda modificación de datos maestros registra el cambio con `registrarCambio` (quién, cuándo, antes y después) dentro de la misma transacción.
- Funciones que pueden fallar por reglas de negocio devuelven `Resultado` (`{ ok: true, valor } | { ok: false, error }`) con un mensaje listo para mostrar.
- Fechas en UTC en la base. Para mostrar, zona `America/Argentina/Buenos_Aires` y formato 24 h.
- Nada que se importe en un componente de cliente puede arrastrar código de servidor (bcrypt, Prisma).
- Estilos con las variables de marca de `globals.css` (azul El Constructor #092648, Libre Caslon Text para títulos, Jost para el resto). Área Urbana usa su naranja (`--au`).

## Pruebas

- `npm test` antes de cada commit. Las pruebas que tocan la base usan `tests/ayuda.ts` (`baseLimpia`, `usuarioDePrueba`).
- Toda regla de negocio nueva lleva su prueba.

## Reglas de negocio ya decididas (resumen)

- IVA de publicidad 10,5 %. Suscripciones: precio final, exento.
- Descuento: tope 15 % para vendedores; Gerencia (permiso `sintope`) sin tope.
- Comisión de publicidad: 15 % sobre lo **cobrado** en el mes, no sobre lo publicado.
- Duplicados de contactos: bloqueo total si coincide documento o nombre exacto ("ESTE CONTACTO YA EXISTE"); nombre parecido con otro CUIT pide confirmación.
- Facturación y cobros los hace Colppy por API; acá quedan pendientes de facturar y la consulta de deudas.
- Finanzas no forma parte del sistema.

## Seguridad

- Nunca commitear `.env`, contraseñas, tokens ni datos de clientes.
- Credenciales de Colppy, Mercado Pago y Google van en variables de entorno del servidor.
