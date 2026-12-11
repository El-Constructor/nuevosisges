-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('CUIT', 'CUIL', 'DNI');

-- CreateEnum
CREATE TYPE "CondicionIva" AS ENUM ('RESPONSABLE_INSCRIPTO', 'MONOTRIBUTO', 'EXENTO', 'CONSUMIDOR_FINAL');

-- CreateEnum
CREATE TYPE "RolContacto" AS ENUM ('PUBLICIDAD', 'SUSCRIPTOR', 'AGENCIA');

-- CreateEnum
CREATE TYPE "FormaEntrega" AS ENUM ('MOTO', 'CORREO', 'GESTIONES_GLOBALES');

-- CreateTable
CREATE TABLE "productor" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "generaComision" BOOLEAN NOT NULL DEFAULT false,
    "porcentaje" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "productor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contacto" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT,
    "razonSocial" TEXT NOT NULL,
    "claveNombre" TEXT NOT NULL,
    "tipoDocumento" "TipoDocumento",
    "documento" TEXT,
    "documentoBase" TEXT,
    "condicionIva" "CondicionIva",
    "roles" "RolContacto"[],
    "titular" TEXT,
    "prefijo" TEXT,
    "cargo" TEXT,
    "domicilio" TEXT,
    "codigoPostal" TEXT,
    "localidad" TEXT,
    "provincia" TEXT,
    "telefono" TEXT,
    "email" TEXT,
    "emailFactura" TEXT,
    "web" TEXT,
    "observaciones" TEXT,
    "ejemplares" INTEGER NOT NULL DEFAULT 1,
    "formaEntrega" "FormaEntrega" NOT NULL DEFAULT 'CORREO',
    "productorId" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "sisgesIdContacto" INTEGER,
    "sisgesIdsCliente" INTEGER[],
    "movimientosSisges" INTEGER NOT NULL DEFAULT 0,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoPorId" INTEGER,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,
    "actualizadoPorId" INTEGER,

    CONSTRAINT "contacto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grupo" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "fijo" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grupo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contacto_grupo" (
    "contactoId" INTEGER NOT NULL,
    "grupoId" INTEGER NOT NULL,

    CONSTRAINT "contacto_grupo_pkey" PRIMARY KEY ("contactoId","grupoId")
);

-- CreateIndex
CREATE UNIQUE INDEX "productor_nombre_key" ON "productor"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "contacto_codigo_key" ON "contacto"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "contacto_sisgesIdContacto_key" ON "contacto"("sisgesIdContacto");

-- CreateIndex
CREATE INDEX "contacto_claveNombre_idx" ON "contacto"("claveNombre");

-- CreateIndex
CREATE INDEX "contacto_documentoBase_idx" ON "contacto"("documentoBase");

-- CreateIndex
CREATE UNIQUE INDEX "grupo_nombre_key" ON "grupo"("nombre");

-- CreateIndex
CREATE INDEX "contacto_grupo_grupoId_idx" ON "contacto_grupo"("grupoId");

-- AddForeignKey
ALTER TABLE "contacto" ADD CONSTRAINT "contacto_productorId_fkey" FOREIGN KEY ("productorId") REFERENCES "productor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacto" ADD CONSTRAINT "contacto_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacto" ADD CONSTRAINT "contacto_actualizadoPorId_fkey" FOREIGN KEY ("actualizadoPorId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacto_grupo" ADD CONSTRAINT "contacto_grupo_contactoId_fkey" FOREIGN KEY ("contactoId") REFERENCES "contacto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacto_grupo" ADD CONSTRAINT "contacto_grupo_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
