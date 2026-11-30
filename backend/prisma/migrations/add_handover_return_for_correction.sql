-- Migration: Roaster Return for Correction & Storekeeper Resubmission Workflow

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'GreenHandoverStatus' AND e.enumlabel = 'RETURNED_FOR_CORRECTION'
  ) THEN
    ALTER TYPE "GreenHandoverStatus" ADD VALUE 'RETURNED_FOR_CORRECTION';
  END IF;
END $$;

ALTER TABLE "green_coffee_handovers"
  ADD COLUMN IF NOT EXISTS "returnCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "returnedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "returnedById" TEXT,
  ADD COLUMN IF NOT EXISTS "returnReason" TEXT,
  ADD COLUMN IF NOT EXISTS "resubmittedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "resubmittedById" TEXT,
  ADD COLUMN IF NOT EXISTS "correctionHistory" JSONB;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'green_coffee_handovers_returnedById_fkey') THEN
    ALTER TABLE "green_coffee_handovers"
      ADD CONSTRAINT "green_coffee_handovers_returnedById_fkey"
      FOREIGN KEY ("returnedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'green_coffee_handovers_resubmittedById_fkey') THEN
    ALTER TABLE "green_coffee_handovers"
      ADD CONSTRAINT "green_coffee_handovers_resubmittedById_fkey"
      FOREIGN KEY ("resubmittedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
