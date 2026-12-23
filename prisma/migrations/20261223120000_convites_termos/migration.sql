-- AlterTable
ALTER TABLE "Clinic" ADD COLUMN     "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "termsVersion" TEXT;

-- CreateTable
CREATE TABLE "ClinicInvite" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "usedAt" TIMESTAMP(3),
    "clinicId" TEXT,

    CONSTRAINT "ClinicInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClinicInvite_tokenHash_key" ON "ClinicInvite"("tokenHash");

-- CreateIndex
CREATE INDEX "ClinicInvite_createdAt_idx" ON "ClinicInvite"("createdAt");

