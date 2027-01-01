-- CreateEnum
CREATE TYPE "ScanStatus" AS ENUM ('processing', 'ready', 'failed');

-- AlterTable
ALTER TABLE "prescription" ADD COLUMN     "scanId" UUID;

-- CreateTable
CREATE TABLE "prescription_scan" (
    "id" UUID NOT NULL,
    "customerId" TEXT NOT NULL,
    "key" VARCHAR(300) NOT NULL,
    "fileName" VARCHAR(200) NOT NULL,
    "contentType" VARCHAR(100) NOT NULL,
    "size" INTEGER NOT NULL,
    "status" "ScanStatus" NOT NULL DEFAULT 'processing',
    "reader" VARCHAR(100),
    "failureReason" VARCHAR(300),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prescription_scan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescription_scan_line" (
    "id" UUID NOT NULL,
    "scanId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "rawText" VARCHAR(300) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "strength" VARCHAR(60),
    "dosageForm" "DosageForm",
    "directions" VARCHAR(200),
    "confidence" DOUBLE PRECISION NOT NULL,
    "candidates" JSONB NOT NULL,
    "reviewedName" VARCHAR(160),
    "reviewedStrength" VARCHAR(60),

    CONSTRAINT "prescription_scan_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "prescription_scan_key_key" ON "prescription_scan"("key");

-- CreateIndex
CREATE INDEX "prescription_scan_customerId_createdAt_idx" ON "prescription_scan"("customerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "prescription_scan_line_scanId_position_key" ON "prescription_scan_line"("scanId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "prescription_scanId_key" ON "prescription"("scanId");

-- AddForeignKey
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_scanId_fkey" FOREIGN KEY ("scanId") REFERENCES "prescription_scan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription_scan" ADD CONSTRAINT "prescription_scan_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription_scan_line" ADD CONSTRAINT "prescription_scan_line_scanId_fkey" FOREIGN KEY ("scanId") REFERENCES "prescription_scan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

