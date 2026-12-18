-- Email Verification, Access Block Reason & Special Payment Requests
CREATE TYPE "SpecialRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID');

ALTER TABLE "users" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "emailVerifyTokenHash" VARCHAR(128);
ALTER TABLE "users" ADD COLUMN "emailVerifyExpiresAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "accessBlockedReason" TEXT;

-- Mark existing admin accounts as verified automatically
UPDATE "users" SET "emailVerifiedAt" = CURRENT_TIMESTAMP WHERE "role" = 'ADMIN' AND "emailVerifiedAt" IS NULL;

CREATE UNIQUE INDEX "users_emailVerifyTokenHash_key" ON "users"("emailVerifyTokenHash");

CREATE TABLE "special_payment_requests" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "requestedAmountNgn" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "SpecialRequestStatus" NOT NULL DEFAULT 'PENDING',
    "adminNote" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "generatedTransactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "special_payment_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "special_payment_requests_generatedTransactionId_key" ON "special_payment_requests"("generatedTransactionId");
CREATE INDEX "special_payment_requests_userId_status_idx" ON "special_payment_requests"("userId", "status");
CREATE INDEX "special_payment_requests_status_createdAt_idx" ON "special_payment_requests"("status", "createdAt");

ALTER TABLE "special_payment_requests" ADD CONSTRAINT "special_payment_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "special_payment_requests" ADD CONSTRAINT "special_payment_requests_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "cohorts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "special_payment_requests" ADD CONSTRAINT "special_payment_requests_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "special_payment_requests" ADD CONSTRAINT "special_payment_requests_generatedTransactionId_fkey" FOREIGN KEY ("generatedTransactionId") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
