-- Add Coupon & Scholarship Engine
CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FIXED_NGN');

CREATE TABLE "coupons" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "description" VARCHAR(255),
    "discountType" "DiscountType" NOT NULL,
    "discountValue" INTEGER NOT NULL,
    "maxUses" INTEGER NOT NULL DEFAULT 50,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "track" "Track",
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "transactions" ADD COLUMN "expectedAmountNgn" INTEGER NOT NULL DEFAULT 150000;
ALTER TABLE "transactions" ADD COLUMN "discountAmountNgn" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "transactions" ADD COLUMN "couponId" TEXT;

CREATE UNIQUE INDEX "coupons_code_key" ON "coupons"("code");
CREATE INDEX "coupons_code_isActive_idx" ON "coupons"("code", "isActive");

ALTER TABLE "coupons" ADD CONSTRAINT "coupons_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "coupons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
