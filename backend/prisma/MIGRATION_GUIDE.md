# Phase 1 Database Migration Guide
## Inventory and Production Foundation

**Created:** November 16, 2026  
**Status:** Ready for Application  
**Safety Level:** ✅ SAFE - Additive changes only, no data loss

---

## 📋 Executive Summary

This migration adds essential database structures for:
1. **Roasting output inventory tracking** - Links roasted batches to inventory lots
2. **Multi-lot roasting support** - Enables using multiple green coffee lots in one roasting job
3. **Yield standards management** - Configurable expected yields per roast level
4. **Reserve stock policy** - 20kg targets per origin×roast-level combination

**Total Changes:**
- ✅ 3 new tables
- ✅ 1 new column on existing table
- ✅ 0 modified existing columns
- ✅ 0 data deletions
- ✅ Initial seed data for standards

---

## 🎯 Business Requirements Fulfilled

### From Original Assignment:

#### Section 6.6: "Roasted inventory creation"
> "Upon valid roasting completion: The roasted output must be created as traceable inventory"

**Solution:** `outputLotId` on `roasting_batches` + reverse relation on `inventory_lots`

#### Section 6.1: "Roasting input - Multiple lots, same origin"
> "A roasting operation may consume multiple green coffee lots... All source lots must have the same origin"

**Solution:** `roasting_job_lots` junction table with foreign keys

#### Section 6.3: "Roast levels and expected yield"
> "Implement a reliable way to manage expected yield standards... configurable"

**Solution:** `roast_yield_standards` table with per-roast-level configuration

#### Section 7: "Reserve stock management"
> "20 kilograms of roasted whole coffee beans for every origin × roast-level combination"

**Solution:** `reserve_stock_targets` table with automatic seed for all origins

---

## 📊 Schema Changes Detail

### 1. **roasting_batches** Table (Modified)

**New Column Added:**
```sql
outputLotId TEXT UNIQUE
  ↳ Foreign key to inventory_lots(id)
  ↳ Links completed roasting batch to roasted inventory lot
  ↳ NULL allowed (not yet completed)
  ↳ UNIQUE constraint (one batch = one output lot)
```

**Purpose:** Track which inventory lot was created from this roasting batch

**Impact:** ✅ NO IMPACT on existing data - nullable column, no constraints on existing rows

---

### 2. **roast_yield_standards** Table (New)

**Structure:**
```sql
CREATE TABLE roast_yield_standards (
  id                TEXT PRIMARY KEY,
  roastLevel        TEXT NOT NULL UNIQUE,  -- LIGHT, MEDIUM, MEDIUM_DARK, DARK
  expectedYieldPct  DOUBLE PRECISION NOT NULL,
  minYieldPct       DOUBLE PRECISION NOT NULL,
  description       TEXT,
  isActive          BOOLEAN DEFAULT true,
  createdAt         TIMESTAMP(3),
  updatedAt         TIMESTAMP(3)
)
```

**Initial Data (Industry Standards):**
| Roast Level  | Expected Yield % | Min Yield % | Description                          |
|--------------|------------------|-------------|--------------------------------------|
| LIGHT        | 88.0             | 85.0        | Light roast - minimal moisture loss  |
| MEDIUM       | 86.0             | 83.0        | Medium roast - moderate loss         |
| MEDIUM_DARK  | 84.0             | 81.0        | Medium dark - increased loss         |
| DARK         | 82.0             | 79.0        | Dark roast - maximum moisture loss   |

**Purpose:** 
- Define expected roasting performance per roast level
- Detect abnormal loss (below minYieldPct)
- Configurable by management without code changes

**Impact:** ✅ NO IMPACT - completely new table, no dependencies

---

### 3. **reserve_stock_targets** Table (New)

**Structure:**
```sql
CREATE TABLE reserve_stock_targets (
  id          TEXT PRIMARY KEY,
  originId    TEXT NOT NULL,              -- FK to coffee_origins
  roastLevel  TEXT NOT NULL,              -- LIGHT, MEDIUM, MEDIUM_DARK, DARK
  targetKg    DOUBLE PRECISION DEFAULT 20.0,
  description TEXT,
  isActive    BOOLEAN DEFAULT true,
  createdAt   TIMESTAMP(3),
  updatedAt   TIMESTAMP(3),
  UNIQUE (originId, roastLevel)
)
```

**Automatic Seed:**
- Creates 20kg target for **every existing origin** × **all 4 roast levels**
- If 5 origins exist → 20 reserve targets created (5 origins × 4 roast levels)
- Only active origins are included in seed

**Example Seeded Data:**
| Origin      | Roast Level | Target Kg | Active |
|-------------|-------------|-----------|--------|
| Yirgacheffe | LIGHT       | 20.0      | ✓      |
| Yirgacheffe | MEDIUM      | 20.0      | ✓      |
| Yirgacheffe | MEDIUM_DARK | 20.0      | ✓      |
| Yirgacheffe | DARK        | 20.0      | ✓      |
| Sidama      | LIGHT       | 20.0      | ✓      |
| ...         | ...         | ...       | ...    |

**Purpose:**
- Enforce company policy: maintain 20kg roasted stock per combination
- Monitor reserve shortages
- Calculate replenishment requirements
- Configurable targets per combination

**Impact:** ✅ NO IMPACT - new table with automatic seeding

---

### 4. **roasting_job_lots** Table (New - Junction)

**Structure:**
```sql
CREATE TABLE roasting_job_lots (
  id             TEXT PRIMARY KEY,
  roastingJobId  TEXT NOT NULL,           -- FK to roasting_jobs (CASCADE DELETE)
  inventoryLotId TEXT NOT NULL,           -- FK to inventory_lots
  quantityKg     DOUBLE PRECISION NOT NULL CHECK (quantityKg > 0),
  sequence       INTEGER DEFAULT 1,
  createdAt      TIMESTAMP(3),
  UNIQUE (roastingJobId, inventoryLotId)
)
```

**Purpose:**
- Enable multi-lot roasting (current RoastingJob.lotId is single-lot only)
- Track exactly which green lots and quantities went into each roasting job
- Sequence field maintains order of lot consumption
- CASCADE DELETE: deleting roasting job removes its lot entries automatically

**Business Rule Enforcement (in Service Layer):**
- All lots in one roasting job must have the same origin
- Total quantityKg must match roasting job input
- Cannot exceed available inventory

**Impact:** ✅ NO IMPACT - new table, no dependencies

---

## 🔒 Safety Measures

### Data Preservation
- ✅ **NO existing columns modified**
- ✅ **NO existing data deleted**
- ✅ **NO existing constraints changed**
- ✅ New column (`outputLotId`) is NULLABLE - existing rows unaffected
- ✅ All new tables are independent
- ✅ Foreign keys use `ON DELETE RESTRICT` or `ON DELETE SET NULL` for safety

### Rollback Safety
- Complete rollback script provided in migration SQL (commented)
- Rolling back removes new tables and column only
- NO risk to existing data

### Testing Verification
```sql
-- Verify all tables created
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('roast_yield_standards', 'reserve_stock_targets', 'roasting_job_lots');

-- Verify new column exists
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'roasting_batches' 
AND column_name = 'outputLotId';

-- Check seed data loaded
SELECT "roastLevel", "expectedYieldPct" FROM roast_yield_standards;
SELECT COUNT(*) as total_targets FROM reserve_stock_targets;
```

---

## 🚀 Migration Steps

### Prerequisites
- ✅ Backend TypeScript compilation successful (completed in Task #2)
- ✅ Database backup taken (recommended but optional - changes are safe)
- ✅ PostgreSQL access credentials available

### Step 1: Connect to Database
```bash
# Option A: Using psql
psql -h <supabase-host> -U postgres -d postgres

# Option B: Using Supabase SQL Editor
# Navigate to: Supabase Dashboard → SQL Editor → New Query
```

### Step 2: Apply Migration
```bash
# Copy entire contents of: prisma/migrations/add_roasting_inventory_and_reserve_stock.sql
# Paste into SQL Editor and execute

# OR run from command line:
psql -h <host> -U postgres -d postgres -f prisma/migrations/add_roasting_inventory_and_reserve_stock.sql
```

### Step 3: Regenerate Prisma Client
```bash
cd backend
npx prisma generate
```

### Step 4: Verify Migration Success
```bash
# Check TypeScript compilation still works
npx tsc --noEmit

# Expected: 0 errors (same as before migration)
```

---

## 📈 Expected Results

### Before Migration
- RoastingJob → single InventoryLot (via lotId)
- No output lot tracking
- No yield standards
- No reserve targets
- No multi-lot support

### After Migration
- RoastingJob → multiple InventoryLots (via roasting_job_lots)
- Output lots tracked (via outputLotId)
- 4 roast yield standards configured
- ~20 reserve targets (5 origins × 4 roast levels)
- Multi-lot roasting enabled

### Database Size Impact
- **roast_yield_standards:** 4 rows (~1KB)
- **reserve_stock_targets:** ~20 rows (~5KB)
- **roasting_job_lots:** 0 rows initially (populated during roasting operations)
- **Total Impact:** < 10KB additional storage

---

## 🧪 Testing Queries

### Verify Yield Standards
```sql
SELECT 
  "roastLevel",
  "expectedYieldPct",
  "minYieldPct",
  "isActive"
FROM roast_yield_standards
ORDER BY 
  CASE "roastLevel"
    WHEN 'LIGHT' THEN 1
    WHEN 'MEDIUM' THEN 2
    WHEN 'MEDIUM_DARK' THEN 3
    WHEN 'DARK' THEN 4
  END;
```

**Expected:** 4 rows with yields 88%, 86%, 84%, 82%

### Verify Reserve Targets
```sql
SELECT 
  co.name as origin_name,
  rst."roastLevel",
  rst."targetKg",
  rst."isActive"
FROM reserve_stock_targets rst
JOIN coffee_origins co ON co.id = rst."originId"
ORDER BY co.name, rst."roastLevel";
```

**Expected:** All active origins × 4 roast levels, each with 20kg target

### Check Available Origins
```sql
SELECT 
  name,
  code,
  region,
  "isActive"
FROM coffee_origins
ORDER BY name;
```

**Expected:** 5 origins (Bench Maji, Guji, Yirgacheffe, Harar, Jimma) or more

---

## ⚠️ Important Notes

### For Developers
1. **DO NOT manually edit seed data** - changes should go through proper update endpoints
2. **Yield standards** can be updated via System Settings API (to be implemented in Task #4-5)
3. **Reserve targets** can be configured per origin×roast-level (to be implemented in Task #8)

### For Database Administrators
1. Migration is **idempotent** - safe to run multiple times
2. All constraints use `IF NOT EXISTS` - won't fail on re-run
3. Seed data uses `ON CONFLICT DO NOTHING` - won't duplicate

### For QA/Testing
1. After migration, test creating new origins → reserve targets auto-created
2. Verify roasting operations can use old single-lot flow (backward compatible)
3. New multi-lot functionality will be implemented in Task #5

---

## 🔄 Next Steps (Post-Migration)

### Task #4: Implement QC Gate
- Use existing `quality_inspections` table
- Add business logic to prevent receiving confirmation without passing QC

### Task #5: Implement Roasting Inventory Integration
- Use `roasting_job_lots` for multi-lot input
- Use `outputLotId` to create roasted inventory
- Use `roast_yield_standards` to detect abnormal loss

### Task #8: Implement Reserve Stock Management
- Use `reserve_stock_targets` for monitoring
- Calculate shortages
- Recommend replenishment
- Apply FIFO selection

---

## 📞 Support

### If Migration Fails
1. Check error message for specific issue
2. Verify database user has CREATE TABLE permission
3. Ensure database is PostgreSQL 12+ (gen_random_uuid support)
4. Contact: Check application logs

### Rollback Process
```sql
-- EMERGENCY ROLLBACK ONLY
-- Removes all Phase 1 changes
DROP TABLE IF EXISTS roasting_job_lots CASCADE;
DROP TABLE IF EXISTS reserve_stock_targets CASCADE;
DROP TABLE IF EXISTS roast_yield_standards CASCADE;
ALTER TABLE roasting_batches DROP COLUMN IF EXISTS "outputLotId" CASCADE;
DROP FUNCTION IF EXISTS update_updated_at_column CASCADE;

-- Then regenerate Prisma client
-- cd backend && npx prisma generate
```

---

## ✅ Migration Checklist

- [ ] Database backup taken (optional but recommended)
- [ ] Migration SQL file reviewed
- [ ] Database credentials confirmed
- [ ] Migration executed successfully
- [ ] Prisma client regenerated
- [ ] TypeScript compilation verified (0 errors)
- [ ] Seed data verified (4 yield standards, ~20 reserve targets)
- [ ] Team notified of new tables
- [ ] Ready to proceed with Task #4 implementation

---

**Migration Status:** ✅ READY TO APPLY  
**Risk Level:** 🟢 LOW (additive changes only)  
**Estimated Time:** 2-5 minutes  
**Reversibility:** ✅ FULLY REVERSIBLE

---

*This migration is part of Phase 1: Inventory and Production Foundation*  
*Created with extreme care to preserve all existing functionality*
