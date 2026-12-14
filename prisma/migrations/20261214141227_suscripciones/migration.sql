-- CreateEnum
CREATE TYPE "Producto" AS ENUM ('EL_CONSTRUCTOR', 'AREA_URBANA');

-- CreateEnum
CREATE TYPE "ModalidadPago" AS ENUM ('DEBITO', 'TRANSFERENCIA');

-- CreateTable
CREATE TABLE "plan" (
    "id" SERIAL NOT NULL,
    "clave" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "producto" "Producto" NOT NULL,
    "meses" INTEGER NOT NULL,
    "digital" BOOLEAN NOT NULL DEFAULT false,
    "seVende" BOOLEAN NOT NULL DEFAULT true,
    "renuevaComo" TEXT,

    CONSTRAINT "plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "precio_plan" (
    "id" SERIAL NOT NULL,
    "planId" INTEGER NOT NULL,
    "desde" DATE NOT NULL,
    "precio" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "precio_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suscripcion" (
    "id" SERIAL NOT NULL,
    "contactoId" INTEGER NOT NULL,
    "planId" INTEGER NOT NULL,
    "modalidad" "ModalidadPago" NOT NULL,
    "desde" DATE,
    "vencimiento" DATE NOT NULL,
    "ejemplares" INTEGER NOT NULL DEFAULT 1,
    "productorId" INTEGER,
    "baja" DATE,
    "motivoBaja" TEXT,
    "observaciones" TEXT,
    "origen" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plan_clave_key" ON "plan"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "precio_plan_planId_desde_key" ON "precio_plan"("planId", "desde");

-- CreateIndex
CREATE INDEX "suscripcion_vencimiento_idx" ON "suscripcion"("vencimiento");

-- CreateIndex
CREATE INDEX "suscripcion_contactoId_idx" ON "suscripcion"("contactoId");

-- AddForeignKey
ALTER TABLE "precio_plan" ADD CONSTRAINT "precio_plan_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripcion" ADD CONSTRAINT "suscripcion_contactoId_fkey" FOREIGN KEY ("contactoId") REFERENCES "contacto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripcion" ADD CONSTRAINT "suscripcion_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripcion" ADD CONSTRAINT "suscripcion_productorId_fkey" FOREIGN KEY ("productorId") REFERENCES "productor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
