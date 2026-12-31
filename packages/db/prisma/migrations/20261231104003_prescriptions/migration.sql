-- CreateEnum
CREATE TYPE "PrescriptionStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateTable
CREATE TABLE "prescription" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "customerId" TEXT NOT NULL,
    "key" VARCHAR(300) NOT NULL,
    "fileName" VARCHAR(200) NOT NULL,
    "contentType" VARCHAR(100) NOT NULL,
    "size" INTEGER NOT NULL,
    "status" "PrescriptionStatus" NOT NULL DEFAULT 'pending',
    "reviewNote" VARCHAR(500),
    "reviewerId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prescription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "prescription_orderId_createdAt_idx" ON "prescription"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "prescription_status_createdAt_idx" ON "prescription"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
