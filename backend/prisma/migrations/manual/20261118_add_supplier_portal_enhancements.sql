-- Add SUPPLIER role to UserRole enum
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPPLIER';

-- Add new columns to suppliers table
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "userId" TEXT UNIQUE;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "businessType" TEXT;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "registrationNo" TEXT;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "tinNumber" TEXT;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "origins" TEXT[] DEFAULT '{}';
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "performanceScore" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "onTimeDeliveryPct" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "qualityPassPct" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "lastDeliveryDate" TIMESTAMP;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "totalDeliveries" INTEGER DEFAULT 0;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "verificationStatus" TEXT DEFAULT 'PENDING';
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP;

-- Add foreign key constraint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS "suppliers_userId_idx" ON "suppliers"("userId");
CREATE INDEX IF NOT EXISTS "suppliers_verificationStatus_idx" ON "suppliers"("verificationStatus");
CREATE INDEX IF NOT EXISTS "suppliers_origins_idx" ON "suppliers" USING GIN("origins");
