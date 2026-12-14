-- CreateEnum
CREATE TYPE "TipoAviso" AS ENUM ('COMUN', 'DESTACADO', 'AGRUPADOS', 'INFORMES', 'ONLINE');

-- CreateEnum
CREATE TYPE "TipoEdicion" AS ENUM ('QUINCENAL', 'ESPECIAL', 'AREA_URBANA');

-- CreateEnum
CREATE TYPE "CondicionPago" AS ENUM ('CONTADO', 'CUOTAS', 'CONTRAPUBLICACION', 'SIN_CARGO');

-- CreateEnum
CREATE TYPE "Lado" AS ENUM ('PAR', 'IMPAR');

-- AlterEnum
ALTER TYPE "Producto" ADD VALUE 'ONLINE';

-- CreateTable
CREATE TABLE "medida" (
    "id" SERIAL NOT NULL,
    "producto" "Producto" NOT NULL,
    "clave" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipoAviso" "TipoAviso" NOT NULL,
    "descripcion" TEXT,
    "modulos" INTEGER NOT NULL DEFAULT 0,
    "porModulo" BOOLEAN NOT NULL DEFAULT false,
    "fraccion" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "insert" BOOLEAN NOT NULL DEFAULT false,
    "unico" BOOLEAN NOT NULL DEFAULT false,
    "frecuencia" TEXT,
    "unidad" TEXT,
    "grupoCupo" TEXT,
    "fijo" BOOLEAN NOT NULL DEFAULT false,
    "rotativo" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "medida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lista_precios" (
    "id" SERIAL NOT NULL,
    "clave" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "nota" TEXT,

    CONSTRAINT "lista_precios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "version_lista" (
    "id" SERIAL NOT NULL,
    "listaId" INTEGER NOT NULL,
    "desde" DATE NOT NULL,
    "descripcion" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoPorId" INTEGER,

    CONSTRAINT "version_lista_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "precio_medida" (
    "versionId" INTEGER NOT NULL,
    "medidaId" INTEGER NOT NULL,
    "precio" DECIMAL(14,2),
    "precioImpar" DECIMAL(14,2),

    CONSTRAINT "precio_medida_pkey" PRIMARY KEY ("versionId","medidaId")
);

-- CreateTable
CREATE TABLE "edicion" (
    "id" SERIAL NOT NULL,
    "producto" "Producto" NOT NULL,
    "tipo" "TipoEdicion" NOT NULL,
    "nombre" TEXT NOT NULL,
    "anio" INTEGER,
    "numero" INTEGER,
    "fecha" DATE NOT NULL,
    "fechaAConfirmar" BOOLEAN NOT NULL DEFAULT false,
    "cierre" DATE,
    "armadoDesde" DATE,
    "armadoHasta" DATE,
    "paginasConPublicidad" INTEGER NOT NULL,
    "paginasSinPublicidad" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "edicion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feriado" (
    "fecha" DATE NOT NULL,
    "nombre" TEXT,

    CONSTRAINT "feriado_pkey" PRIMARY KEY ("fecha")
);

-- CreateTable
CREATE TABLE "orden_publicidad" (
    "id" SERIAL NOT NULL,
    "numero" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "agenciaId" INTEGER,
    "productorId" INTEGER NOT NULL,
    "condicion" "CondicionPago" NOT NULL,
    "cuotas" INTEGER NOT NULL DEFAULT 1,
    "observaciones" TEXT,
    "anulada" BOOLEAN NOT NULL DEFAULT false,
    "anuladaEn" TIMESTAMP(3),
    "motivoAnulacion" TEXT,
    "creadoPorId" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orden_publicidad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aviso" (
    "id" SERIAL NOT NULL,
    "ordenId" INTEGER NOT NULL,
    "producto" "Producto" NOT NULL,
    "edicionId" INTEGER,
    "medidaId" INTEGER NOT NULL,
    "versionId" INTEGER NOT NULL,
    "lado" "Lado",
    "cantidad" INTEGER NOT NULL DEFAULT 1,
    "paginasInsert" INTEGER,
    "periodo" DATE,
    "precioLista" DECIMAL(14,2),
    "descuento" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "precio" DECIMAL(14,2) NOT NULL,
    "modulos" INTEGER NOT NULL DEFAULT 0,
    "paginas" DECIMAL(7,3) NOT NULL DEFAULT 0,

    CONSTRAINT "aviso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametro" (
    "clave" TEXT NOT NULL,
    "valor" TEXT NOT NULL,

    CONSTRAINT "parametro_pkey" PRIMARY KEY ("clave")
);

-- CreateIndex
CREATE UNIQUE INDEX "medida_producto_clave_key" ON "medida"("producto", "clave");

-- CreateIndex
CREATE UNIQUE INDEX "lista_precios_clave_key" ON "lista_precios"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "version_lista_listaId_desde_key" ON "version_lista"("listaId", "desde");

-- CreateIndex
CREATE INDEX "edicion_fecha_idx" ON "edicion"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "orden_publicidad_numero_key" ON "orden_publicidad"("numero");

-- CreateIndex
CREATE INDEX "orden_publicidad_clienteId_idx" ON "orden_publicidad"("clienteId");

-- CreateIndex
CREATE INDEX "aviso_edicionId_idx" ON "aviso"("edicionId");

-- CreateIndex
CREATE INDEX "aviso_medidaId_idx" ON "aviso"("medidaId");

-- AddForeignKey
ALTER TABLE "version_lista" ADD CONSTRAINT "version_lista_listaId_fkey" FOREIGN KEY ("listaId") REFERENCES "lista_precios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "precio_medida" ADD CONSTRAINT "precio_medida_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "version_lista"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "precio_medida" ADD CONSTRAINT "precio_medida_medidaId_fkey" FOREIGN KEY ("medidaId") REFERENCES "medida"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden_publicidad" ADD CONSTRAINT "orden_publicidad_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "contacto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden_publicidad" ADD CONSTRAINT "orden_publicidad_agenciaId_fkey" FOREIGN KEY ("agenciaId") REFERENCES "contacto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden_publicidad" ADD CONSTRAINT "orden_publicidad_productorId_fkey" FOREIGN KEY ("productorId") REFERENCES "productor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orden_publicidad" ADD CONSTRAINT "orden_publicidad_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_ordenId_fkey" FOREIGN KEY ("ordenId") REFERENCES "orden_publicidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "edicion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_medidaId_fkey" FOREIGN KEY ("medidaId") REFERENCES "medida"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aviso" ADD CONSTRAINT "aviso_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "version_lista"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
