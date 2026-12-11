-- CreateEnum
CREATE TYPE "AccionAcceso" AS ENUM ('INICIO', 'CIERRE', 'FALLIDO');

-- CreateTable
CREATE TABLE "nivel" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "secciones" TEXT[],
    "permisos" TEXT[],
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nivel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "login" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "claveHash" TEXT NOT NULL,
    "debeCambiarClave" BOOLEAN NOT NULL DEFAULT true,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "nivelId" INTEGER NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesion" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "equipo" TEXT,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "cerradaEn" TIMESTAMP(3),

    CONSTRAINT "sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registro_acceso" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER,
    "login" TEXT NOT NULL,
    "accion" "AccionAcceso" NOT NULL,
    "equipo" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registro_acceso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cambio" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "detalle" JSONB NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cambio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "nivel_nombre_key" ON "nivel"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_login_key" ON "usuario"("login");

-- CreateIndex
CREATE UNIQUE INDEX "sesion_tokenHash_key" ON "sesion"("tokenHash");

-- CreateIndex
CREATE INDEX "sesion_usuarioId_idx" ON "sesion"("usuarioId");

-- CreateIndex
CREATE INDEX "registro_acceso_usuarioId_fecha_idx" ON "registro_acceso"("usuarioId", "fecha");

-- CreateIndex
CREATE INDEX "registro_acceso_login_fecha_idx" ON "registro_acceso"("login", "fecha");

-- CreateIndex
CREATE INDEX "cambio_entidad_entidadId_idx" ON "cambio"("entidad", "entidadId");

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_nivelId_fkey" FOREIGN KEY ("nivelId") REFERENCES "nivel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_acceso" ADD CONSTRAINT "registro_acceso_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cambio" ADD CONSTRAINT "cambio_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
