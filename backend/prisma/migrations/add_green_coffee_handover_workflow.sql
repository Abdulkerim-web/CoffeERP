-- Idempotent migration for Internal Green Coffee Preparation & Handover Workflow
DO $$ BEGIN
  CREATE TYPE "GreenHandoverStatus" AS ENUM ('DISPATCHED', 'VERIFIED', 'DISCREPANCY', 'RESOLVED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "green_coffee_handovers" (
  "id" TEXT NOT NULL,
  "handoverNo" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "orderLineItemId" TEXT NOT NULL,
  "originId" TEXT NOT NULL,
  "roastLevel" "RoastLevel" NOT NULL,
  "productForm" TEXT NOT NULL DEFAULT 'WHOLE_BEAN',
  "targetRoastedKg" DOUBLE PRECISION NOT NULL,
  "expectedYieldPct" DOUBLE PRECISION NOT NULL,
  "expectedLossPct" DOUBLE PRECISION NOT NULL,
  "requiredGreenKg" DOUBLE PRECISION NOT NULL,
  "reservePolicyKg" DOUBLE PRECISION NOT NULL DEFAULT 20,
  "availableGreenAtPrepKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "shortageKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "plannedWeightKg" DOUBLE PRECISION NOT NULL,
  "dispatchedWeightKg" DOUBLE PRECISION NOT NULL,
  "receivedWeightKg" DOUBLE PRECISION,
  "weightDifferenceKg" DOUBLE PRECISION,
  "toleranceKg" DOUBLE PRECISION NOT NULL DEFAULT 0.05,
  "status" "GreenHandoverStatus" NOT NULL DEFAULT 'DISPATCHED',
  "isUrgent" BOOLEAN NOT NULL DEFAULT false,
  "storekeeperId" TEXT NOT NULL,
  "roasterId" TEXT,
  "dispatchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "verifiedAt" TIMESTAMP(3),
  "notes" TEXT,
  "roasterNotes" TEXT,
  "discrepancyReason" TEXT,
  "discrepancyStatus" TEXT NOT NULL DEFAULT 'NONE',
  "resolvedById" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "resolutionOutcome" TEXT,
  "authorizedWeightKg" DOUBLE PRECISION,
  "resolutionNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "green_coffee_handovers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "green_coffee_handovers_handoverNo_key" UNIQUE ("handoverNo"),
  CONSTRAINT "green_coffee_handovers_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "green_coffee_handovers_orderLineItemId_fkey" FOREIGN KEY ("orderLineItemId") REFERENCES "order_line_items"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "green_coffee_handovers_originId_fkey" FOREIGN KEY ("originId") REFERENCES "coffee_origins"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "green_coffee_handovers_storekeeperId_fkey" FOREIGN KEY ("storekeeperId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "green_coffee_handovers_roasterId_fkey" FOREIGN KEY ("roasterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "green_coffee_handovers_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "green_coffee_handovers_orderId_idx" ON "green_coffee_handovers"("orderId");
CREATE INDEX IF NOT EXISTS "green_coffee_handovers_status_idx" ON "green_coffee_handovers"("status");
CREATE INDEX IF NOT EXISTS "green_coffee_handovers_isUrgent_idx" ON "green_coffee_handovers"("isUrgent");

CREATE TABLE IF NOT EXISTS "green_coffee_handover_lots" (
  "id" TEXT NOT NULL,
  "handoverId" TEXT NOT NULL,
  "inventoryLotId" TEXT NOT NULL,
  "quantityKg" DOUBLE PRECISION NOT NULL,
  "sequence" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "green_coffee_handover_lots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "green_coffee_handover_lots_handoverId_inventoryLotId_key" UNIQUE ("handoverId", "inventoryLotId"),
  CONSTRAINT "green_coffee_handover_lots_handoverId_fkey" FOREIGN KEY ("handoverId") REFERENCES "green_coffee_handovers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "green_coffee_handover_lots_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE "roasting_jobs" ADD COLUMN IF NOT EXISTS "greenHandoverId" TEXT;
DO $$ BEGIN
  ALTER TABLE "roasting_jobs" ADD CONSTRAINT "roasting_jobs_greenHandoverId_key" UNIQUE ("greenHandoverId");
EXCEPTION WHEN duplicate_table THEN NULL; WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "roasting_jobs" ADD CONSTRAINT "roasting_jobs_greenHandoverId_fkey"
    FOREIGN KEY ("greenHandoverId") REFERENCES "green_coffee_handovers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
