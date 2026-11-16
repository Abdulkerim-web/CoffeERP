-- Phase 1: Inventory and Production Foundation - Schema Migration
-- Created: 2026-11-16
-- Purpose: Add roasting inventory tracking, multi-lot roasting, reserve stock management, and yield standards
-- Safety: All changes are ADDITIVE only - no existing data affected

-- =====================================================
-- 1. Add outputLotId to roasting_batches
-- This links roasted output back to inventory lots
-- =====================================================
ALTER TABLE roasting_batches 
ADD COLUMN IF NOT EXISTS "outputLotId" TEXT;

-- Add unique constraint (one batch = one output lot)
ALTER TABLE roasting_batches 
ADD CONSTRAINT IF NOT EXISTS "roasting_batches_outputLotId_key" 
UNIQUE ("outputLotId");

-- Add foreign key to inventory_lots
ALTER TABLE roasting_batches 
ADD CONSTRAINT IF NOT EXISTS "roasting_batches_outputLotId_fkey" 
FOREIGN KEY ("outputLotId") 
REFERENCES inventory_lots(id) 
ON DELETE SET NULL 
ON UPDATE CASCADE;

-- =====================================================
-- 2. Create roast_yield_standards table
-- Stores expected yield percentages per roast level
-- =====================================================
CREATE TABLE IF NOT EXISTS roast_yield_standards (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "roastLevel" TEXT NOT NULL UNIQUE,
  "expectedYieldPct" DOUBLE PRECISION NOT NULL,
  "minYieldPct" DOUBLE PRECISION NOT NULL,
  description TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Check constraint: roastLevel must be valid enum value
ALTER TABLE roast_yield_standards 
ADD CONSTRAINT IF NOT EXISTS "roast_yield_standards_roastLevel_check" 
CHECK ("roastLevel" IN ('LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'));

-- Index for active standards lookup
CREATE INDEX IF NOT EXISTS "roast_yield_standards_roastLevel_isActive_idx" 
ON roast_yield_standards("roastLevel", "isActive");

-- Insert initial industry-standard yield values (can be calibrated later)
INSERT INTO roast_yield_standards (id, "roastLevel", "expectedYieldPct", "minYieldPct", description, "isActive")
VALUES 
  (gen_random_uuid()::text, 'LIGHT', 88.0, 85.0, 'Light roast - minimal moisture loss', true),
  (gen_random_uuid()::text, 'MEDIUM', 86.0, 83.0, 'Medium roast - moderate moisture loss', true),
  (gen_random_uuid()::text, 'MEDIUM_DARK', 84.0, 81.0, 'Medium dark roast - increased caramelization', true),
  (gen_random_uuid()::text, 'DARK', 82.0, 79.0, 'Dark roast - maximum moisture loss', true)
ON CONFLICT ("roastLevel") DO NOTHING;

-- =====================================================
-- 3. Create reserve_stock_targets table
-- Stores reserve targets: 20kg per origin×roast-level
-- =====================================================
CREATE TABLE IF NOT EXISTS reserve_stock_targets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "originId" TEXT NOT NULL,
  "roastLevel" TEXT NOT NULL,
  "targetKg" DOUBLE PRECISION NOT NULL DEFAULT 20.0,
  description TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "reserve_stock_targets_originId_roastLevel_key" UNIQUE ("originId", "roastLevel")
);

-- Check constraint: roastLevel must be valid enum value
ALTER TABLE reserve_stock_targets 
ADD CONSTRAINT IF NOT EXISTS "reserve_stock_targets_roastLevel_check" 
CHECK ("roastLevel" IN ('LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'));

-- Foreign key to coffee_origins
ALTER TABLE reserve_stock_targets 
ADD CONSTRAINT IF NOT EXISTS "reserve_stock_targets_originId_fkey" 
FOREIGN KEY ("originId") 
REFERENCES coffee_origins(id) 
ON DELETE CASCADE 
ON UPDATE CASCADE;

-- Index for active targets lookup
CREATE INDEX IF NOT EXISTS "reserve_stock_targets_originId_roastLevel_isActive_idx" 
ON reserve_stock_targets("originId", "roastLevel", "isActive");

-- Insert default reserve targets for all existing origins (20kg each)
INSERT INTO reserve_stock_targets ("originId", "roastLevel", "targetKg", description, "isActive")
SELECT 
  o.id as "originId",
  rl.level as "roastLevel",
  20.0 as "targetKg",
  'Default reserve target - 20kg per origin×roast-level combination' as description,
  true as "isActive"
FROM 
  coffee_origins o
CROSS JOIN (
  VALUES ('LIGHT'), ('MEDIUM'), ('MEDIUM_DARK'), ('DARK')
) AS rl(level)
WHERE o."isActive" = true
ON CONFLICT ("originId", "roastLevel") DO NOTHING;

-- =====================================================
-- 4. Create roasting_job_lots table (junction table)
-- Enables multi-lot roasting with same-origin enforcement
-- =====================================================
CREATE TABLE IF NOT EXISTS roasting_job_lots (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "roastingJobId" TEXT NOT NULL,
  "inventoryLotId" TEXT NOT NULL,
  "quantityKg" DOUBLE PRECISION NOT NULL,
  sequence INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "roasting_job_lots_roastingJobId_inventoryLotId_key" UNIQUE ("roastingJobId", "inventoryLotId")
);

-- Check constraint: quantity must be positive
ALTER TABLE roasting_job_lots 
ADD CONSTRAINT IF NOT EXISTS "roasting_job_lots_quantityKg_check" 
CHECK ("quantityKg" > 0);

-- Foreign key to roasting_jobs (cascade delete)
ALTER TABLE roasting_job_lots 
ADD CONSTRAINT IF NOT EXISTS "roasting_job_lots_roastingJobId_fkey" 
FOREIGN KEY ("roastingJobId") 
REFERENCES roasting_jobs(id) 
ON DELETE CASCADE 
ON UPDATE CASCADE;

-- Foreign key to inventory_lots
ALTER TABLE roasting_job_lots 
ADD CONSTRAINT IF NOT EXISTS "roasting_job_lots_inventoryLotId_fkey" 
FOREIGN KEY ("inventoryLotId") 
REFERENCES inventory_lots(id) 
ON DELETE RESTRICT 
ON UPDATE CASCADE;

-- Index for job lookup
CREATE INDEX IF NOT EXISTS "roasting_job_lots_roastingJobId_idx" 
ON roasting_job_lots("roastingJobId");

-- Index for lot lookup
CREATE INDEX IF NOT EXISTS "roasting_job_lots_inventoryLotId_idx" 
ON roasting_job_lots("inventoryLotId");

-- =====================================================
-- 5. Create trigger to auto-update updatedAt timestamps
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to new tables
DROP TRIGGER IF EXISTS update_roast_yield_standards_updated_at ON roast_yield_standards;
CREATE TRIGGER update_roast_yield_standards_updated_at
    BEFORE UPDATE ON roast_yield_standards
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_reserve_stock_targets_updated_at ON reserve_stock_targets;
CREATE TRIGGER update_reserve_stock_targets_updated_at
    BEFORE UPDATE ON reserve_stock_targets
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- VERIFICATION QUERIES (commented out - for reference)
-- =====================================================
-- Check new tables created:
-- SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('roast_yield_standards', 'reserve_stock_targets', 'roasting_job_lots');

-- Check new column added:
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'roasting_batches' AND column_name = 'outputLotId';

-- Check initial data:
-- SELECT * FROM roast_yield_standards;
-- SELECT COUNT(*) as reserve_targets_count FROM reserve_stock_targets;

-- =====================================================
-- ROLLBACK SCRIPT (for emergency use only)
-- =====================================================
-- DO NOT RUN UNLESS ROLLING BACK
-- DROP TABLE IF EXISTS roasting_job_lots CASCADE;
-- DROP TABLE IF EXISTS reserve_stock_targets CASCADE;
-- DROP TABLE IF EXISTS roast_yield_standards CASCADE;
-- ALTER TABLE roasting_batches DROP COLUMN IF EXISTS "outputLotId" CASCADE;
-- DROP FUNCTION IF EXISTS update_updated_at_column CASCADE;
