# PHASE 1 REMEDIATION PLAN
## Coffee Roasting ERP - Inventory and Production Foundation

**Document Version:** 1.0  
**Date:** November 16, 2026  
**Status:** READY FOR REVIEW  
**Purpose:** Comprehensive remediation plan based on independent codebase inspection

---

## EXECUTIVE SUMMARY

This document provides a detailed, file-by-file remediation plan for Phase 1 implementation defects discovered through independent codebase inspection. All findings have been verified against the current codebase state.

**Critical Status:** 
- ✅ 9 confirmed defects requiring immediate correction
- ⚠️ 2 architectural clarifications needed
- 🔍 1 business workflow confirmation required

**Impact Assessment:**
- **Production Blocker:** 3 defects (delivery service, migration, concurrency)
- **Data Integrity Risk:** 4 defects (race conditions, reservations, ledger)
- **Workflow Incomplete:** 1 defect (abnormal loss approval)
- **Testing Gap:** 1 defect (zero integration tests)

---

## 1. VERIFIED DEFECTS

### 1.1 CRITICAL: Delivery Service Field Mismatch ⛔

**Status:** ✅ CONFIRMED  
**Severity:** CRITICAL - Production Blocker  
**Impact:** Runtime exception on every delivery completion

**Location:**
```
File: backend/src/modules/delivery/delivery.service.ts
Line: 96
Method: consumeReservedInventory()
```

**Problem:**
```typescript
// CURRENT (WRONG):
await tx.inventoryLedger.create({
  data: {
    lotId: reservation.lotId,
    transactionType: 'OUT',  // ❌ WRONG FIELD NAME
    quantityKg: reservation.quantityKg,
    reference: `Order Delivery - ${orderId}`,
    performedById: null,
  },
});
```

**Schema Definition:**
```prisma
model InventoryLedger {
  id             String       @id @default(uuid())
  lotId          String
  type           String       // ✓ CORRECT FIELD NAME
  quantity       Float
  balanceAfter   Float
  reference      String?
  notes          String?
  createdAt      DateTime     @default(now())
  inventory_lots InventoryLot @relation(fields: [lotId], references: [id])
  @@map("inventory_ledger")
}
```

**Root Cause:**
Schema field is `type`, but code uses `transactionType`. Also uses `quantityKg` instead of `quantity`.

**Correction Required:**
```typescript
// CORRECTED:
await tx.inventoryLedger.create({
  data: {
    lotId: reservation.lotId,
    type: 'OUT',                      // ✓ Correct field
    quantity: reservation.quantityKg, // ✓ Correct field
    balanceAfter: 0,                  // ✓ Must calculate
    reference: `Order Delivery - ${orderId}`,
    notes: `Consumed reserved inventory for order delivery`,
  },
});
```

**Side Effects:**
- None - isolated bug fix
- Maintains backward API compatibility

**Required Tests:**
- Unit test: ledger entry creation with correct fields
- Integration test: delivery completion with real database
- Verify ledger balance calculation

---

### 1.2 CRITICAL: Delivery Missing Physical Inventory Deduction ⛔

**Status:** ✅ CONFIRMED  
**Severity:** CRITICAL - Data Integrity Violation  
**Impact:** Physical inventory never decreases; ledger becomes irreconcilable

**Location:**
```
File: backend/src/modules/delivery/delivery.service.ts
Lines: 89-108
Method: consumeReservedInventory()
```

**Problem:**
Current implementation only:
1. ✓ Creates ledger entry (but with wrong fields)
2. ✓ Marks reservation as CONSUMED
3. ❌ **Does NOT deduct from totalWeightKg**

**Current Behavior:**
- Order reservation: `availableWeightKg -= reservedQty` (soft lock)
- Delivery: Creates ledger entry only
- Result: `totalWeightKg` never changes, physical inventory incorrect

**Root Cause:**
Missing inventory deduction logic. Reservation reduces `availableWeightKg` but delivery never reduces `totalWeightKg`.

**Correction Required:**
```typescript
private async consumeReservedInventory(orderId: string, tx: any) {
  const reservations = await tx.inventoryReservation.findMany({
    where: { orderId, status: 'ACTIVE' },
    include: {
      inventory_lots: {
        select: { lotNo: true, totalWeightKg: true },
      },
    },
  });

  for (const reservation of reservations) {
    const lot = reservation.inventory_lots;
    const newTotal = lot.totalWeightKg - reservation.quantityKg;
    
    // CRITICAL: Deduct from physical inventory
    await tx.inventoryLot.update({
      where: { id: reservation.lotId },
      data: { 
        totalWeightKg: newTotal,
        // availableWeightKg already reduced during reservation
      },
    });

    // Create OUT ledger entry
    await tx.inventoryLedger.create({
      data: {
        lotId: reservation.lotId,
        type: 'OUT',
        quantity: reservation.quantityKg,
        balanceAfter: newTotal,  // ✓ Physical balance
        reference: `Order Delivery - ${orderId}`,
        notes: `Delivered to customer. Lot: ${lot.lotNo}`,
      },
    });

    // Mark reservation as consumed
    await tx.inventoryReservation.update({
      where: { id: reservation.id },
      data: { status: 'CONSUMED' },
    });
  }
}
```

**Verification Logic:**
At any point in time:
```
totalWeightKg = availableWeightKg + reservedWeightKg + (consumed but not in stock)
```

After delivery:
```
Ledger SUM(IN) - SUM(OUT) = totalWeightKg (for each lot)
```

**Side Effects:**
- None - fixes broken functionality
- No API changes required

**Required Tests:**
- Unit test: totalWeightKg deduction verified
- Integration test: multiple deliveries, verify running balance
- Edge case: delivery with zero reservations
- Ledger reconciliation test

---

### 1.3 CRITICAL: Database Migration Not Applied ⛔

**Status:** ✅ CONFIRMED  
**Severity:** CRITICAL - Production Blocker  
**Impact:** Backend will crash on first API call to new tables

**Location:**
```
File: backend/prisma/migrations/add_roasting_inventory_and_reserve_stock.sql
Status: EXISTS but NOT APPLIED via Prisma
```

**Problem:**
Migration SQL file exists but is outside Prisma's migration folder structure:
```
❌ backend/prisma/migrations/add_roasting_inventory_and_reserve_stock.sql
✓ backend/prisma/migrations/{timestamp}_{name}/migration.sql (expected)
```

**Evidence:**
1. Schema contains `RoastYieldStandard`, `ReserveStockTarget`, `RoastingJobLot`
2. Code references these models
3. Prisma Client generated successfully (from schema)
4. Backend server starts (no immediate query to new tables)
5. **First API call to `/inventory/reserve-stock/status` WILL FAIL**

**Expected Error:**
```
relation "roast_yield_standards" does not exist
```

**Root Cause:**
Migration created manually as standalone SQL, not via `npx prisma migrate dev`. Prisma doesn't track it.

**Correction Required:**

**Option A: Apply via Prisma (RECOMMENDED)**
```bash
# 1. Create proper migration folder
cd backend
mkdir -p prisma/migrations/$(date +%Y%m%d%H%M%S)_add_roasting_inventory_and_reserve_stock
mv prisma/migrations/add_roasting_inventory_and_reserve_stock.sql \
   prisma/migrations/$(date +%Y%m%d%H%M%S)_add_roasting_inventory_and_reserve_stock/migration.sql

# 2. Apply migration
npx prisma migrate deploy

# 3. Verify
npx prisma migrate status
```

**Option B: Apply Manually (If Prisma migrate unavailable)**
```bash
# Connect to database
psql $DATABASE_URL

# Run SQL
\i backend/prisma/migrations/add_roasting_inventory_and_reserve_stock.sql

# Manually insert into _prisma_migrations table
INSERT INTO _prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
VALUES (
  gen_random_uuid()::text,
  'manual_migration',
  NOW(),
  'add_roasting_inventory_and_reserve_stock',
  NULL,
  NULL,
  NOW(),
  1
);
```

**Verification Queries:**
```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('roast_yield_standards', 'reserve_stock_targets', 'roasting_job_lots');

-- Check column added
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'roasting_batches' AND column_name = 'outputLotId';

-- Verify seed data
SELECT COUNT(*) FROM roast_yield_standards; -- Should be 4
SELECT COUNT(*) FROM reserve_stock_targets; -- Should be ~20
```

**Side Effects:**
- None if migration is idempotent (uses IF NOT EXISTS)
- Requires brief downtime (2-5 minutes)

**Required Tests:**
- Pre-migration: Verify tables don't exist
- Post-migration: Verify all tables, columns, indexes created
- Smoke test: Call `/inventory/reserve-stock/status`

---

### 1.4 HIGH: Concurrent Inventory Operations Race Condition ⚠️

**Status:** ✅ CONFIRMED  
**Severity:** HIGH - Data Integrity Risk  
**Impact:** Negative inventory possible under concurrent load

**Locations:**
1. `backend/src/modules/roasting/roasting.service.ts` Lines 101-150
2. `backend/src/modules/orders/orders.service.ts` Lines 159-192

**Problem:**

**Scenario 1: Concurrent Roasting**
```
Time T1: Job A reads lot.availableWeightKg = 1000kg
Time T2: Job B reads lot.availableWeightKg = 1000kg (same value)
Time T3: Job A deducts 800kg → availableWeightKg = 200kg
Time T4: Job B deducts 800kg → availableWeightKg = -600kg ❌
```

**Scenario 2: Concurrent Order Reservations**
```
Time T1: Order A reads lot.availableWeightKg = 100kg
Time T2: Order B reads lot.availableWeightKg = 100kg (same value)
Time T3: Order A reserves 80kg → availableWeightKg = 20kg
Time T4: Order B reserves 80kg → availableWeightKg = -60kg ❌
```

**Current Code (Roasting):**
```typescript
for (const jobLot of jobLots) {
  const lot = jobLot.inventory_lots;
  const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg, lot.availableWeightKg);
  
  // ❌ NO LOCK - Another transaction can modify lot simultaneously
  await tx.inventoryLot.update({
    where: { id: lot.id },
    data: { availableWeightKg: newAvailable },
  });
}
```

**Current Code (Orders):**
```typescript
for (const lot of lots) {
  const reserveQty = Math.min(lot.availableWeightKg, remaining);
  
  // ❌ NO LOCK - Another transaction can reserve simultaneously
  await tx.inventoryLot.update({
    where: { id: lot.id },
    data: { availableWeightKg: { decrement: reserveQty } },
  });
}
```

**Root Cause:**
PostgreSQL default isolation level (READ COMMITTED) allows dirty reads. No row-level locks prevent concurrent modifications.

**Correction Required:**

**Solution: Pessimistic Locking with SELECT FOR UPDATE**

```typescript
// ROASTING SERVICE - completeBatch()
for (const jobLot of jobLots) {
  // Lock the row for this transaction
  const lot = await tx.$queryRaw<any[]>`
    SELECT id, "lotNo", "availableWeightKg", "totalWeightKg"
    FROM inventory_lots
    WHERE id = ${jobLot.inventory_lots.id}::uuid
    FOR UPDATE
  `;
  
  if (lot.length === 0) {
    throw new BadRequestException(`Lot ${jobLot.inventory_lots.lotNo} not found`);
  }
  
  const lockedLot = lot[0];
  const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg, lockedLot.availableWeightKg);
  
  if (deductQty === 0) {
    throw new BadRequestException(
      `Insufficient inventory in lot ${lockedLot.lotNo}. Available: ${lockedLot.availableWeightKg} kg`
    );
  }
  
  const newAvailable = lockedLot.availableWeightKg - deductQty;
  
  await tx.inventoryLot.update({
    where: { id: lockedLot.id },
    data: { availableWeightKg: newAvailable },
  });
  
  // ... rest of logic
}
```

**For Orders Service:**
```typescript
// ORDER RESERVATION
for (const lot of lots) {
  // Lock the row
  const lockedLot = await tx.$queryRaw<any[]>`
    SELECT id, "lotNo", "availableWeightKg"
    FROM inventory_lots
    WHERE id = ${lot.id}::uuid
    FOR UPDATE
  `;
  
  if (lockedLot.length === 0 || lockedLot[0].availableWeightKg <= 0) {
    continue; // Skip exhausted lots
  }
  
  const reserveQty = Math.min(lockedLot[0].availableWeightKg, remaining);
  
  // Safe to update now (row is locked)
  await tx.inventoryLot.update({
    where: { id: lot.id },
    data: { availableWeightKg: { decrement: reserveQty } },
  });
  
  // ... create reservation
}
```

**Alternative Solution: Optimistic Locking**
```prisma
// Add version field to InventoryLot
model InventoryLot {
  // ... existing fields
  version Int @default(0)  // Incremented on every update
}
```

```typescript
// Update with version check
const result = await tx.inventoryLot.updateMany({
  where: { 
    id: lot.id,
    version: lot.version,  // Only update if version matches
  },
  data: { 
    availableWeightKg: newAvailable,
    version: { increment: 1 },
  },
});

if (result.count === 0) {
  throw new BadRequestException('Inventory was modified by another transaction. Please retry.');
}
```

**Recommendation:** Use **pessimistic locking (SELECT FOR UPDATE)** because:
1. Less code changes (no schema modification)
2. Guaranteed to work (no retry logic needed)
3. PostgreSQL handles deadlock detection
4. Transaction already in progress

**Side Effects:**
- Performance: Slight increase in transaction time (acceptable for correctness)
- Deadlock risk: Mitigated by consistent lock ordering (always lock oldest lots first)

**Required Tests:**
- Concurrent test: 10 simultaneous roasting operations on same lot
- Concurrent test: 20 simultaneous order reservations
- Verify: No negative inventory ever occurs
- Deadlock test: Intentionally create circular lock dependencies

---

### 1.5 HIGH: Roasting Lot Assignment No Reservation ⚠️

**Status:** ✅ CONFIRMED  
**Severity:** HIGH - Business Logic Gap  
**Impact:** Lot quantities can be stolen between assignment and roasting

**Location:**
```
File: backend/src/modules/roasting/roasting.service.ts
Lines: 280-380
Method: assignLotsToJob()
```

**Problem:**

**Current Workflow:**
1. User assigns lots to roasting job (e.g., LOT-001: 500kg, LOT-002: 300kg)
2. System checks: `lot.availableWeightKg >= requestedQty` ✓
3. Creates `roasting_job_lots` entries
4. **Inventory NOT reserved** - still shows as available
5. **Hours/days later:** User starts roasting
6. At roasting start: Another job may have consumed LOT-001 and LOT-002
7. Roasting fails with "insufficient inventory"

**Current Code:**
```typescript
async assignLotsToJob(jobId: string, lots: { lotId: string; quantityKg: number }[]) {
  // Validate availability
  for (const lotInput of lots) {
    const lot = lotDetails.find(l => l.id === lotInput.lotId);
    if (lot && lotInput.quantityKg > lot.availableWeightKg) {
      throw new BadRequestException(
        `Lot ${lot.lotNo} only has ${lot.availableWeightKg} kg available`
      );
    }
  }
  
  // ❌ Create assignment WITHOUT reserving inventory
  for (let i = 0; i < lots.length; i++) {
    await tx.roastingJobLot.create({
      data: {
        roastingJobId: jobId,
        inventoryLotId: lots[i].lotId,
        quantityKg: lots[i].quantityKg,
        sequence: i + 1,
      },
    });
  }
  // Inventory still shows as available for other operations
}
```

**Root Cause:**
No soft-lock mechanism. System assumes roasting happens immediately after assignment.

**Correction Required:**

**Solution 1: Reserve Immediately (RECOMMENDED)**
```typescript
async assignLotsToJob(jobId: string, lots: { lotId: string; quantityKg: number }[]) {
  // ... validation code ...
  
  return this.prisma.$transaction(async (tx) => {
    // Delete existing assignments if any
    const existingAssignments = await tx.roastingJobLot.findMany({
      where: { roastingJobId: jobId },
    });
    
    // Release previous reservations
    for (const assignment of existingAssignments) {
      await tx.inventoryLot.update({
        where: { id: assignment.inventoryLotId },
        data: { 
          reservedWeightKg: { decrement: assignment.quantityKg },
          availableWeightKg: { increment: assignment.quantityKg },
        },
      });
    }
    
    await tx.roastingJobLot.deleteMany({
      where: { roastingJobId: jobId },
    });
    
    // Create new assignments WITH reservation
    for (let i = 0; i < lots.length; i++) {
      const lot = await tx.$queryRaw<any[]>`
        SELECT id, "availableWeightKg", "reservedWeightKg"
        FROM inventory_lots
        WHERE id = ${lots[i].lotId}::uuid
        FOR UPDATE
      `;
      
      if (lot[0].availableWeightKg < lots[i].quantityKg) {
        throw new BadRequestException(
          `Insufficient inventory in lot. Available: ${lot[0].availableWeightKg}kg, Requested: ${lots[i].quantityKg}kg`
        );
      }
      
      // Reserve inventory
      await tx.inventoryLot.update({
        where: { id: lots[i].lotId },
        data: {
          availableWeightKg: { decrement: lots[i].quantityKg },
          reservedWeightKg: { increment: lots[i].quantityKg },
        },
      });
      
      // Create assignment
      await tx.roastingJobLot.create({
        data: {
          roastingJobId: jobId,
          inventoryLotId: lots[i].lotId,
          quantityKg: lots[i].quantityKg,
          sequence: i + 1,
        },
      });
    }
    
    return { success: true, message: 'Lots assigned and reserved' };
  });
}
```

**Update completeBatch() to handle reserved inventory:**
```typescript
async completeBatch(batchId: string, body: { roastedOutputKg: number; warehouseId: string; notes?: string }) {
  // ... existing code ...
  
  for (const jobLot of jobLots) {
    const lot = await tx.$queryRaw<any[]>`
      SELECT id, "availableWeightKg", "reservedWeightKg", "totalWeightKg"
      FROM inventory_lots
      WHERE id = ${jobLot.inventory_lots.id}::uuid
      FOR UPDATE
    `;
    
    const lockedLot = lot[0];
    const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg);
    
    // Deduct from both reserved and total
    await tx.inventoryLot.update({
      where: { id: lockedLot.id },
      data: {
        totalWeightKg: { decrement: deductQty },
        reservedWeightKg: { decrement: deductQty },
        // availableWeightKg unchanged (already reduced during reservation)
      },
    });
    
    // ... create ledger entry
  }
}
```

**Add cleanup for cancelled/deleted jobs:**
```typescript
async deleteJob(jobId: string) {
  return this.prisma.$transaction(async (tx) => {
    // Get assignments
    const assignments = await tx.roastingJobLot.findMany({
      where: { roastingJobId: jobId },
    });
    
    // Release reservations
    for (const assignment of assignments) {
      await tx.inventoryLot.update({
        where: { id: assignment.inventoryLotId },
        data: {
          reservedWeightKg: { decrement: assignment.quantityKg },
          availableWeightKg: { increment: assignment.quantityKg },
        },
      });
    }
    
    // Delete assignments
    await tx.roastingJobLot.deleteMany({
      where: { roastingJobId: jobId },
    });
    
    // Delete job
    await tx.roastingJob.delete({
      where: { id: jobId },
    });
  });
}
```

**Schema Addition Required:**
```prisma
model InventoryLot {
  // ... existing fields
  reservedWeightKg Float @default(0)  // NEW FIELD
  // availableWeightKg = totalWeightKg - reservedWeightKg - (consumed stock)
}
```

**Side Effects:**
- Requires schema migration (add `reservedWeightKg` column)
- Changes inventory calculation logic
- Affects inventory reports (must show reserved quantities separately)

**Required Tests:**
- Assign lots → verify reservation
- Delete job → verify reservation released
- Modify assignment → verify old reservation released, new reservation created
- Concurrent assignment → verify no double-reservation

---

### 1.6 MEDIUM: Abnormal Loss Approval Workflow Incomplete 🟡

**Status:** ✅ CONFIRMED  
**Severity:** MEDIUM - Business Requirement Gap  
**Impact:** Workflow 20% complete (notification only)

**Current Implementation:**
- ✓ Detection (yield < minYieldPct)
- ✓ Manager notification
- ❌ Roaster explanation submission
- ❌ Manager review interface
- ❌ Approval/rejection decision
- ❌ Correction and resubmission
- ❌ Complete approval history

**Locations:**
- `backend/src/modules/roasting/roasting.service.ts` Lines 85-89, 208-232
- `backend/src/modules/processing/processing.service.ts` Lines 77-80, 162-187

**Problem:**

Current code only creates notification:
```typescript
if (isAbnormalLoss && yieldStandard) {
  // Find managers to notify
  const managers = await tx.user.findMany({
    where: {
      role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] },
      status: 'ACTIVE',
    },
  });

  for (const manager of managers) {
    await tx.notification.create({
      data: {
        userId: manager.id,
        type: 'STOCK_ALERT',
        title: 'Abnormal Roasting Loss Detected',
        message: `Batch ${batch.batchNo} yield ${yieldPercent.toFixed(2)}% is below minimum ${yieldStandard.minYieldPct}% for ${batch.roastLevel} roast. Loss: ${lossPct}%. Requires investigation.`,
        entityType: 'roasting_batch',
        entityId: batchId,
      },
    });
  }
}
```

**Required Business Workflow:**
1. System detects abnormal loss → Batch status = PENDING_EXPLANATION
2. Roaster submits explanation → Batch status = PENDING_APPROVAL
3. Manager reviews → Can request clarification
4. Manager approves → Batch status = APPROVED (final)
5. Manager rejects → Batch status = REJECTED, roaster can revise
6. All actions logged with timestamps and actors

**Correction Required:**

**Schema Changes:**
```prisma
// NEW TABLE
model AbnormalLossExplanation {
  id                String    @id @default(uuid())
  batchId           String
  batchType         String    // 'ROASTING' or 'PROCESSING'
  entityId          String    // roastingBatchId or processingBatchId
  submittedById     String
  reviewedById      String?
  explanation       String
  expectedYield     Float
  actualYield       Float
  lossPercentage    Float
  status            AbnormalLossStatus @default(PENDING_REVIEW)
  reviewNotes       String?
  reviewedAt        DateTime?
  resubmittedCount  Int       @default(0)
  previousVersionId String?   // Link to previous explanation if resubmitted
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
  
  submitted_by      User      @relation("abnormal_loss_submitted", fields: [submittedById], references: [id])
  reviewed_by       User?     @relation("abnormal_loss_reviewed", fields: [reviewedById], references: [id])
  previous_version  AbnormalLossExplanation? @relation("abnormal_loss_revision", fields: [previousVersionId], references: [id])
  revisions         AbnormalLossExplanation[] @relation("abnormal_loss_revision")
  
  @@map("abnormal_loss_explanations")
}

enum AbnormalLossStatus {
  PENDING_REVIEW
  UNDER_REVIEW
  APPROVED
  REJECTED
  RESUBMITTED
}
```

**New Service Methods:**
```typescript
// roasting.service.ts or new abnormal-loss.service.ts

async submitAbnormalLossExplanation(batchId: string, explanation: string, submittedById: string) {
  const batch = await this.prisma.roastingBatch.findUnique({
    where: { id: batchId },
    include: { roasting_jobs: true },
  });
  
  if (!batch || !batch.isAbnormalLoss) {
    throw new BadRequestException('Batch does not have abnormal loss');
  }
  
  return this.prisma.$transaction(async (tx) => {
    // Create explanation
    const explanation = await tx.abnormalLossExplanation.create({
      data: {
        batchId: batch.batchNo,
        batchType: 'ROASTING',
        entityId: batchId,
        submittedById,
        explanation,
        expectedYield: batch.yieldStandard?.expectedYieldPct || 0,
        actualYield: batch.yieldPercent,
        lossPercentage: (expectedYield - actualYield),
        status: 'PENDING_REVIEW',
      },
    });
    
    // Update batch status
    await tx.roastingBatch.update({
      where: { id: batchId },
      data: { status: 'PENDING_APPROVAL' },
    });
    
    // Notify managers
    const managers = await tx.user.findMany({
      where: { role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] } },
    });
    
    for (const manager of managers) {
      await tx.notification.create({
        data: {
          userId: manager.id,
          type: 'APPROVAL',
          title: 'Abnormal Loss Explanation Submitted',
          message: `Batch ${batch.batchNo} explanation ready for review`,
          entityType: 'abnormal_loss_explanation',
          entityId: explanation.id,
        },
      });
    }
    
    return explanation;
  });
}

async reviewAbnormalLossExplanation(
  explanationId: string,
  reviewerId: string,
  decision: 'APPROVED' | 'REJECTED',
  reviewNotes?: string
) {
  const explanation = await this.prisma.abnormalLossExplanation.findUnique({
    where: { id: explanationId },
  });
  
  if (!explanation) {
    throw new NotFoundException('Explanation not found');
  }
  
  if (explanation.status !== 'PENDING_REVIEW') {
    throw new BadRequestException('Explanation already reviewed');
  }
  
  return this.prisma.$transaction(async (tx) => {
    // Update explanation
    await tx.abnormalLossExplanation.update({
      where: { id: explanationId },
      data: {
        status: decision,
        reviewedById: reviewerId,
        reviewNotes,
        reviewedAt: new Date(),
      },
    });
    
    // Update batch status
    await tx.roastingBatch.update({
      where: { id: explanation.entityId },
      data: { 
        status: decision === 'APPROVED' ? 'COMPLETED' : 'REQUIRES_RESUBMISSION' 
      },
    });
    
    // Notify submitter
    await tx.notification.create({
      data: {
        userId: explanation.submittedById,
        type: 'APPROVAL',
        title: decision === 'APPROVED' 
          ? 'Abnormal Loss Explanation Approved'
          : 'Abnormal Loss Explanation Rejected',
        message: decision === 'APPROVED'
          ? `Your explanation for batch ${explanation.batchId} has been approved`
          : `Your explanation for batch ${explanation.batchId} requires revision: ${reviewNotes}`,
        entityType: 'abnormal_loss_explanation',
        entityId: explanationId,
      },
    });
    
    return { success: true, decision };
  });
}

async resubmitAbnormalLossExplanation(
  originalExplanationId: string,
  newExplanation: string,
  submittedById: string
) {
  const original = await this.prisma.abnormalLossExplanation.findUnique({
    where: { id: originalExplanationId },
  });
  
  if (!original || original.status !== 'REJECTED') {
    throw new BadRequestException('Cannot resubmit this explanation');
  }
  
  return this.prisma.$transaction(async (tx) => {
    // Create new version
    const newVersion = await tx.abnormalLossExplanation.create({
      data: {
        batchId: original.batchId,
        batchType: original.batchType,
        entityId: original.entityId,
        submittedById,
        explanation: newExplanation,
        expectedYield: original.expectedYield,
        actualYield: original.actualYield,
        lossPercentage: original.lossPercentage,
        status: 'RESUBMITTED',
        resubmittedCount: original.resubmittedCount + 1,
        previousVersionId: originalExplanationId,
      },
    });
    
    // Notify managers
    const managers = await tx.user.findMany({
      where: { role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] } },
    });
    
    for (const manager of managers) {
      await tx.notification.create({
        data: {
          userId: manager.id,
          type: 'APPROVAL',
          title: 'Abnormal Loss Explanation Revised',
          message: `Batch ${original.batchId} explanation has been resubmitted (revision ${newVersion.resubmittedCount})`,
          entityType: 'abnormal_loss_explanation',
          entityId: newVersion.id,
        },
      });
    }
    
    return newVersion;
  });
}

async getAbnormalLossHistory(batchId: string) {
  return this.prisma.abnormalLossExplanation.findMany({
    where: { entityId: batchId },
    include: {
      submitted_by: { select: { name: true, employeeId: true } },
      reviewed_by: { select: { name: true, employeeId: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
}
```

**Controller Endpoints:**
```typescript
@Post('roasting/:id/abnormal-loss/explain')
@Roles(UserRole.HEAD_ROASTER)
async submitExplanation(
  @Param('id') id: string,
  @Body() dto: { explanation: string },
  @CurrentUser() user: any,
) {
  return this.service.submitAbnormalLossExplanation(id, dto.explanation, user.id);
}

@Put('roasting/abnormal-loss/:id/review')
@Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
async reviewExplanation(
  @Param('id') id: string,
  @Body() dto: { decision: 'APPROVED' | 'REJECTED'; notes?: string },
  @CurrentUser() user: any,
) {
  return this.service.reviewAbnormalLossExplanation(id, user.id, dto.decision, dto.notes);
}

@Post('roasting/abnormal-loss/:id/resubmit')
@Roles(UserRole.HEAD_ROASTER)
async resubmitExplanation(
  @Param('id') id: string,
  @Body() dto: { explanation: string },
  @CurrentUser() user: any,
) {
  return this.service.resubmitAbnormalLossExplanation(id, dto.explanation, user.id);
}

@Get('roasting/:id/abnormal-loss/history')
@Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.HEAD_ROASTER)
async getHistory(@Param('id') id: string) {
  return this.service.getAbnormalLossHistory(id);
}
```

**Side Effects:**
- Requires schema migration
- Changes roasting batch status values
- Adds new notification types

**Required Tests:**
- Submit explanation → verify batch status
- Approve explanation → verify notifications
- Reject explanation → verify roaster can resubmit
- View history → verify all revisions shown
- Concurrent review attempts → verify only one reviewer

---

### 1.7 MEDIUM: No Integration Tests 🟡

**Status:** ✅ CONFIRMED  
**Severity:** MEDIUM - Quality Assurance Gap  
**Impact:** No verification of real database behavior

**Current State:**
- Unit tests: 55 (all with mocked Prisma)
- Integration tests: 0
- Database tests: 0

**Problem:**
All tests mock Prisma Client:
```typescript
const mockPrismaService = {
  inventoryLot: {
    findMany: jest.fn(),
    update: jest.fn(),
    create: jest.fn(),
  },
  $transaction: jest.fn((callback) => callback(mockTx)),
};
```

**What's NOT Tested:**
- Actual database transactions
- FIFO ordering via Prisma `orderBy`
- Foreign key constraints
- Unique constraints
- Database-level concurrency
- Transaction rollback behavior
- Index performance

**Correction Required:**

**Setup Test Database:**
```typescript
// test/setup.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL,
    },
  },
});

export async function setupTestDatabase() {
  // Reset database
  await prisma.$executeRawUnsafe('DROP SCHEMA public CASCADE');
  await prisma.$executeRawUnsafe('CREATE SCHEMA public');
  
  // Run migrations
  await prisma.$executeRawUnsafe(`
    -- Paste migration SQL here
  `);
  
  // Seed minimal test data
  await seedTestData();
}

export async function teardownTestDatabase() {
  await prisma.$disconnect();
}

global.beforeAll(setupTestDatabase);
global.afterAll(teardownTestDatabase);
```

**Integration Test Example:**
```typescript
// roasting.service.integration.spec.ts
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { RoastingService } from './roasting.service';

describe('RoastingService Integration Tests', () => {
  let service: RoastingService;
  let prisma: PrismaService;
  
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [RoastingService, PrismaService],
    }).compile();
    
    service = module.get(RoastingService);
    prisma = module.get(PrismaService);
  });
  
  afterEach(async () => {
    // Clean test data
    await prisma.inventoryLot.deleteMany();
    await prisma.roastingBatch.deleteMany();
    await prisma.roastingJob.deleteMany();
  });
  
  it('should handle concurrent roasting operations without negative inventory', async () => {
    // Create test lot
    const lot = await prisma.inventoryLot.create({
      data: {
        lotNo: 'TEST-001',
        type: 'GREEN',
        originId: testOriginId,
        warehouseId: testWarehouseId,
        totalWeightKg: 1000,
        availableWeightKg: 1000,
      },
    });
    
    // Create 10 roasting jobs attempting to use same lot
    const jobs = await Promise.all(
      Array(10).fill(0).map((_, i) =>
        createRoastingJob({ targetWeightKg: 200 })
      )
    );
    
    // Assign same lot to all jobs
    await Promise.all(
      jobs.map(job =>
        service.assignLotsToJob(job.id, [{ lotId: lot.id, quantityKg: 200 }])
      )
    );
    
    // Attempt concurrent roasting
    const results = await Promise.allSettled(
      jobs.map(job =>
        service.completeBatch(job.batches[0].id, {
          roastedOutputKg: 170,
          warehouseId: testWarehouseId,
        })
      )
    );
    
    // Verify: Only 5 should succeed (1000kg / 200kg = 5 jobs)
    const succeeded = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    
    expect(succeeded).toBe(5);
    expect(failed).toBe(5);
    
    // Verify: Final inventory is correct
    const finalLot = await prisma.inventoryLot.findUnique({
      where: { id: lot.id },
    });
    
    expect(finalLot.availableWeightKg).toBe(0);
    expect(finalLot.totalWeightKg).toBe(0);
    
    // Verify: No negative values ever occurred
    const ledger = await prisma.inventoryLedger.findMany({
      where: { lotId: lot.id },
    });
    
    ledger.forEach(entry => {
      expect(entry.balanceAfter).toBeGreaterThanOrEqual(0);
    });
  });
  
  it('should correctly apply FIFO ordering', async () => {
    // Create lots with specific creation times
    const lot1 = await prisma.inventoryLot.create({
      data: { /* oldest */ createdAt: new Date('2026-01-01'), availableWeightKg: 100 },
    });
    
    const lot2 = await prisma.inventoryLot.create({
      data: { /* middle */ createdAt: new Date('2026-02-01'), availableWeightKg: 100 },
    });
    
    const lot3 = await prisma.inventoryLot.create({
      data: { /* newest */ createdAt: new Date('2026-03-01'), availableWeightKg: 100 },
    });
    
    // Reserve 150kg (should take all of lot1 + 50kg from lot2)
    const reservations = await service.allocateInventoryFIFO(originId, 'MEDIUM', 150);
    
    expect(reservations).toHaveLength(2);
    expect(reservations[0].lotId).toBe(lot1.id);
    expect(reservations[0].quantity).toBe(100);
    expect(reservations[1].lotId).toBe(lot2.id);
    expect(reservations[1].quantity).toBe(50);
    
    // Verify lot3 untouched
    const lot3After = await prisma.inventoryLot.findUnique({ where: { id: lot3.id } });
    expect(lot3After.availableWeightKg).toBe(100);
  });
});
```

**Required Test Coverage:**
1. Concurrent operations (roasting, orders, delivery)
2. FIFO ordering verification
3. Transaction rollback scenarios
4. Ledger consistency checks
5. Foreign key constraint violations
6. Unique constraint violations
7. Deadlock recovery

**Side Effects:**
- Requires separate test database
- Increases test execution time (unit: ~26s → integration: ~2-5min)
- CI/CD must provision test database

---

## 2. ARCHITECTURAL CLARIFICATIONS NEEDED

### 2.1 Order Feasibility vs Reservation Inventory Type Mismatch 🔍

**Status:** ❓ REQUIRES CLARIFICATION  
**Severity:** MEDIUM - Logical Inconsistency  
**Location:** `backend/src/modules/orders/orders.service.ts`

**Problem:**

```typescript
// Line 101: checkFeasibility() looks for ROASTED inventory
async checkFeasibility(id: string) {
  const lots = await this.prisma.inventoryLot.findMany({
    where: { 
      originId: item.originId, 
      roastLevel: item.roastLevel, 
      type: 'ROASTED'  // ← Checking ROASTED
    },
  });
}

// Line 160: reserveInventoryForOrder() looks for PACKED inventory
private async reserveInventoryForOrder(order: any, tx: any) {
  const lots = await tx.inventoryLot.findMany({
    where: {
      originId: lineItem.originId,
      roastLevel: lineItem.roastLevel,
      type: 'PACKED',  // ← Reserving PACKED
    },
  });
}
```

**Questions:**
1. Should orders reserve ROASTED or PACKED inventory?
2. Is there grinding step between feasibility check and reservation?
3. Should feasibility check also look at PACKED inventory?

**Recommended Resolution:**

**Option A: Reserve PACKED Only (Recommended)**
```typescript
// Change checkFeasibility to match reservation logic
async checkFeasibility(id: string) {
  const lots = await this.prisma.inventoryLot.findMany({
    where: { 
      originId: item.originId, 
      roastLevel: item.roastLevel, 
      type: 'PACKED',  // ✓ Consistent with reservation
    },
  });
}
```

**Option B: Reserve ROASTED (If no packaging required)**
```typescript
// Change reservation to match feasibility
private async reserveInventoryForOrder(order: any, tx: any) {
  const lots = await tx.inventoryLot.findMany({
    where: {
      originId: lineItem.originId,
      roastLevel: lineItem.roastLevel,
      type: 'ROASTED',  // ✓ Consistent with feasibility
    },
  });
}
```

**Business Context:**
Per confirmed workflow: GREEN → ROAST → GRIND → PACKAGE → DELIVER

This suggests orders should reserve **PACKED** inventory (finished goods ready for delivery).

**Recommended Action:** Change feasibility check to use PACKED inventory type.

---

### 2.2 Processing Stage Business Justification 🔍

**Status:** ❓ REQUIRES BUSINESS CONFIRMATION  
**Severity:** LOW - Potential Unnecessary Complexity  
**Location:** `backend/src/modules/processing/*`

**Problem:**

Processing module implements ROASTED → PROCESSED transformation with methods:
- WASHED
- NATURAL
- HONEY

These are **green coffee processing methods** (wet/dry/pulped), not post-roast operations.

**Current Workflow:**
```
GREEN → QC → GREEN_INVENTORY → ROASTING → ROASTED → PROCESSING → PROCESSED → PACKAGING → PACKED
```

**Confirmed Business Workflow:**
```
GREEN → QC → GREEN_INVENTORY → ROASTING → ROASTED → GRINDING → PACKAGING → PACKED
```

**Analysis:**
1. ✓ Processing module exists and is implemented
2. ✓ No other module depends on PROCESSED inventory type
3. ❓ WASHED/NATURAL/HONEY are pre-roast methods, not post-roast
4. ❓ No grinding module exists (expected per workflow)
5. ✓ Packaging correctly transforms ROASTED → PACKED

**Findings:**
- Processing module appears to be misnamed or misplaced
- WET/DRY/HONEY processing happens at farm/supplier level (before receiving)
- Post-roast "processing" is actually grinding (not tracked as inventory transformation)

**Recommended Actions:**

**Option A: Remove Processing Module**
- Delete processing service, controller, tests
- Update workflow: ROASTED → PACKAGING → PACKED
- Assumes grinding happens during packaging (not tracked separately)

**Option B: Repurpose as Grinding Module**
- Rename to GrindingModule
- Change methods to WHOLE_BEAN, COARSE, MEDIUM, FINE, EXTRA_FINE
- Keep ROASTED → GROUND transformation
- Update packaging to accept GROUND inventory

**Option C: Keep As-Is**
- Document that WASHED/NATURAL/HONEY are metadata only
- Processing stage is optional workflow step
- Most batches skip processing and go direct to packaging

**Required:** Business stakeholder confirmation on actual workflow

---

## 3. DATABASE MIGRATION STRATEGY

### 3.1 Migration File Organization

**Current State:**
```
backend/prisma/migrations/
  └── add_roasting_inventory_and_reserve_stock.sql (standalone)
```

**Target State:**
```
backend/prisma/migrations/
  ├── 20261116000001_add_roasting_inventory_and_reserve_stock/
  │   └── migration.sql
  ├── 20261116000002_add_reserved_weight_kg_field/
  │   └── migration.sql
  └── 20261116000003_add_abnormal_loss_workflow/
      └── migration.sql
```

### 3.2 Migration Sequence

**Phase 1a: Core Tables (IMMEDIATE)**
```sql
-- Already exists in add_roasting_inventory_and_reserve_stock.sql
-- Apply as-is, then track in Prisma
```

**Phase 1b: Reserved Inventory Support (AFTER DEFECT 1.5 FIX)**
```sql
-- Migration: add_reserved_weight_kg_field.sql
ALTER TABLE inventory_lots 
ADD COLUMN IF NOT EXISTS "reservedWeightKg" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Add check constraint
ALTER TABLE inventory_lots 
ADD CONSTRAINT inventory_lots_reserved_check 
CHECK ("reservedWeightKg" >= 0);

-- Add comment
COMMENT ON COLUMN inventory_lots."reservedWeightKg" IS 
'Quantity reserved for roasting jobs or orders but not yet consumed';
```

**Phase 1c: Abnormal Loss Workflow (AFTER DEFECT 1.6 FIX)**
```sql
-- Migration: add_abnormal_loss_workflow.sql
CREATE TYPE "AbnormalLossStatus" AS ENUM (
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'RESUBMITTED'
);

CREATE TABLE IF NOT EXISTS abnormal_loss_explanations (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "batchId" TEXT NOT NULL,
  "batchType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "submittedById" TEXT NOT NULL,
  "reviewedById" TEXT,
  explanation TEXT NOT NULL,
  "expectedYield" DOUBLE PRECISION NOT NULL,
  "actualYield" DOUBLE PRECISION NOT NULL,
  "lossPercentage" DOUBLE PRECISION NOT NULL,
  status "AbnormalLossStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "reviewNotes" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "resubmittedCount" INTEGER NOT NULL DEFAULT 0,
  "previousVersionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT "abnormal_loss_explanations_submittedById_fkey"
    FOREIGN KEY ("submittedById") REFERENCES users(id),
  CONSTRAINT "abnormal_loss_explanations_reviewedById_fkey"
    FOREIGN KEY ("reviewedById") REFERENCES users(id),
  CONSTRAINT "abnormal_loss_explanations_previousVersionId_fkey"
    FOREIGN KEY ("previousVersionId") REFERENCES abnormal_loss_explanations(id)
);

CREATE INDEX IF NOT EXISTS "abnormal_loss_explanations_entityId_idx"
ON abnormal_loss_explanations("entityId");

CREATE INDEX IF NOT EXISTS "abnormal_loss_explanations_status_idx"
ON abnormal_loss_explanations(status);
```

### 3.3 Migration Execution Plan

**Pre-Migration Checklist:**
- [ ] Full database backup taken
- [ ] Staging environment migration successful
- [ ] Rollback script tested
- [ ] Maintenance window scheduled (2-5 minutes)
- [ ] All backend instances stopped

**Execution Steps:**
```bash
# 1. Backup database
pg_dump $DATABASE_URL > backup_pre_phase1_$(date +%Y%m%d_%H%M%S).sql

# 2. Apply Phase 1a migration
cd backend
npx prisma migrate deploy

# 3. Verify tables created
npx prisma studio  # Visual check

# 4. Smoke test critical endpoints
curl http://localhost:3000/api/v1/inventory/reserve-stock/status

# 5. Monitor logs for errors
tail -f logs/application.log
```

**Rollback Plan:**
```sql
-- If migration fails, rollback:
DROP TABLE IF EXISTS roasting_job_lots CASCADE;
DROP TABLE IF EXISTS reserve_stock_targets CASCADE;
DROP TABLE IF EXISTS roast_yield_standards CASCADE;
ALTER TABLE roasting_batches DROP COLUMN IF EXISTS "outputLotId" CASCADE;

-- Restore from backup
psql $DATABASE_URL < backup_pre_phase1_YYYYMMDD_HHMMSS.sql
```

---

## 4. BACKEND REMEDIATION IMPLEMENTATION SEQUENCE

### Priority 1: Critical Defects (Week 1)

**Day 1: Delivery Service Fixes**
1. Fix field mismatch (1.1) - 1 hour
2. Add physical inventory deduction (1.2) - 2 hours
3. Write unit tests - 2 hours
4. Write integration tests - 3 hours

**Day 2: Database Migration**
1. Reorganize migration file structure - 1 hour
2. Apply Phase 1a migration to staging - 1 hour
3. Verify all tables, indexes, seed data - 2 hours
4. Apply to production (maintenance window) - 30 minutes
5. Smoke test all new endpoints - 2 hours

**Day 3-4: Concurrency Protection**
1. Add SELECT FOR UPDATE to roasting service (1.4) - 4 hours
2. Add SELECT FOR UPDATE to orders service (1.4) - 3 hours
3. Write concurrent operation tests - 6 hours
4. Load testing - 3 hours

**Day 5: Lot Reservation System**
1. Add reservedWeightKg schema field - 1 hour
2. Implement reservation in assignLotsToJob (1.5) - 4 hours
3. Update completeBatch to handle reserved stock - 2 hours
4. Add cleanup for cancelled jobs - 2 hours
5. Write tests - 3 hours

### Priority 2: Workflow Completion (Week 2)

**Day 6-7: Abnormal Loss Approval Workflow**
1. Add AbnormalLossExplanation schema (1.6) - 2 hours
2. Implement submission method - 3 hours
3. Implement review method - 3 hours
4. Implement resubmission method - 2 hours
5. Add history retrieval - 1 hour
6. Write tests - 5 hours

**Day 8: Order Inventory Type Clarification**
1. Confirm business requirement with stakeholders - 1 hour
2. Update checkFeasibility if needed (2.1) - 1 hour
3. Update tests - 1 hour
4. Update API documentation - 1 hour

**Day 9: Processing Module Review**
1. Confirm business workflow with stakeholders - 2 hours
2. Decide: remove, repurpose, or document (2.2)
3. Implement decision - 4 hours
4. Update tests and docs - 2 hours

### Priority 3: Testing & Quality (Week 2)

**Day 10: Integration Test Suite**
1. Setup test database infrastructure (1.7) - 3 hours
2. Write concurrent operation tests - 4 hours
3. Write FIFO verification tests - 2 hours
4. Write transaction rollback tests - 3 hours

---

## 5. FRONTEND IMPLEMENTATION PLAN

### 5.1 Critical Frontend Gaps

**Current State Analysis:**
- ✓ ReceivingPage exists (list view only)
- ❌ No QC inspection interface
- ❌ No GRN confirmation workflow
- ❌ No roasting lot assignment UI
- ❌ No reserve stock dashboard
- ❌ No abnormal loss explanation submission
- ❌ No abnormal loss approval interface
- ❌ No order reservation view

### 5.2 Required Frontend Pages/Components

#### 5.2.1 Enhanced Receiving & QC Module

**A. ReceivingDetailPage (NEW)**
```
URL: /receiving/:id
Purpose: View GRN details and trigger QC workflow
User Roles: INVENTORY_MANAGER, QUALITY_INSPECTOR

Layout:
┌─────────────────────────────────────────┐
│ GRN-2026-001 · PENDING QC              │
│ [Initiate QC] [Reject]                 │
├─────────────────────────────────────────┤
│ Supplier: Ethiopia Premium Coffee      │
│ Bags: 120 × 50kg                       │
│ Gross: 6,050 kg | Tare: 50 kg         │
│ Net Weight: 6,000 kg                   │
│ Moisture: 11.5%                        │
│ Truck: AA-12345 | Driver: Tesfaye     │
├─────────────────────────────────────────┤
│ QC Status: NOT_STARTED                 │
│ [View QC Status]                       │
└─────────────────────────────────────────┘

Actions:
- Initiate QC → Navigate to QC inspection page
- View QC Status → Show checkQcStatus() response
- Reject → Open rejection reason modal
```

**B. QualityInspectionPage (NEW)**
```
URL: /quality/inspect/:grnId
Purpose: Perform 4-layer QC inspection
User Roles: QUALITY_INSPECTOR

Form Sections:
1. Physical Inspection
   - Sample weight (g): [300]
   - Primary defects: [0-5 scale]
   - Secondary defects: [0-5 scale]
   - Foreign matter: [Yes/No]

2. Moisture Test
   - Moisture %: [10-13 range]
   - Pass threshold: < 12.5%

3. Visual Assessment
   - Color rating: [1-5 stars]
   - Smell rating: [1-5 stars]

4. Overall Grade
   - Auto-calculated based on scores
   - Grade: [SPECIALTY/PREMIUM/GRADE_1/GRADE_2/GRADE_3/BELOW_GRADE]
   - Overall score: [0-100]

Result:
   (*) PASSED
   ( ) REJECTED

Notes: [Detailed observations...]

[Submit Inspection]
```

**C. ReceivingConfirmationModal (ENHANCED)**
```
Modal: Confirm GRN
Trigger: After QC PASSED

┌──────────────────────────────────────┐
│ ✓ QC Inspection Passed              │
│ Grade: PREMIUM                      │
│                                     │
│ Select Warehouse:                   │
│ [▼ Main Warehouse           ]      │
│                                     │
│ Select Origin:                      │
│ [▼ Yirgacheffe              ]      │
│                                     │
│ This will create:                   │
│ • GREEN inventory lot               │
│ • Lot number: LOT-2026-0042        │
│ • Quantity: 6,000 kg               │
│ • Grade: PREMIUM                    │
│                                     │
│ [Cancel] [Confirm & Create Stock]  │
└──────────────────────────────────────┘
```

#### 5.2.2 Enhanced Roasting Module

**A. RoastingJobDetailPage (ENHANCED)**
```
URL: /roasting/:id
Current: Basic job details
Enhancement: Add lot assignment interface

┌─────────────────────────────────────────┐
│ ROJ-2026-012 · SCHEDULED               │
│ Origin: Yirgacheffe | Roast: MEDIUM    │
│ Target: 500 kg                         │
├─────────────────────────────────────────┤
│ 📦 GREEN COFFEE LOTS                   │
│ [+ Assign Lots]                        │
│                                        │
│ Assigned Lots:                         │
│ ┌──────────────────────────────────┐ │
│ │ LOT-2026-005 | 300 kg            │ │
│ │ Available: 450 kg | Age: 12 days │ │
│ │ Grade: PREMIUM | [Remove]        │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ LOT-2026-008 | 200 kg            │ │
│ │ Available: 280 kg | Age: 5 days  │ │
│ │ Grade: PREMIUM | [Remove]        │ │
│ └──────────────────────────────────┘ │
│                                        │
│ Total Assigned: 500 kg / 500 kg       │
│ Status: ✓ Ready for Roasting          │
│                                        │
│ [Start Batch]                          │
└─────────────────────────────────────────┘
```

**B. LotAssignmentModal (NEW)**
```
Modal: Assign Green Coffee Lots

┌──────────────────────────────────────────┐
│ Select Lots (Yirgacheffe - GREEN)      │
│                                         │
│ Available Lots (FIFO sorted):          │
│                                         │
│ [✓] LOT-2026-005 | 450 kg available   │
│     Grade: PREMIUM | Age: 12 days      │
│     Assign: [300] kg                   │
│                                         │
│ [✓] LOT-2026-008 | 280 kg available   │
│     Grade: PREMIUM | Age: 5 days       │
│     Assign: [200] kg                   │
│                                         │
│ [ ] LOT-2026-012 | 150 kg available   │
│     Grade: GRADE_1 | Age: 2 days       │
│     Assign: [___] kg                   │
│                                         │
│ ────────────────────────────────────   │
│ Total Assigned: 500 kg                 │
│ Job Target: 500 kg                     │
│ Status: ✓ Exact match                  │
│                                         │
│ ⚠ Output grade will be: PREMIUM        │
│   (lowest of selected lots)            │
│                                         │
│ [Cancel] [Assign Lots]                 │
└──────────────────────────────────────────┘
```

**C. CompleteBatchModal (ENHANCED)**
```
Modal: Complete Roasting Batch

┌──────────────────────────────────────────┐
│ Batch: RB-2026-045                      │
│ Green Input: 500 kg                     │
│                                         │
│ Roasted Output (kg): [425]             │
│                                         │
│ Yield: 85.0%                           │
│ Expected: 86% (Medium roast)           │
│ ⚠ Below minimum (83%)                  │
│                                         │
│ Select Warehouse:                       │
│ [▼ Main Warehouse           ]          │
│                                         │
│ Notes:                                  │
│ [Power fluctuation during roast...]    │
│                                         │
│ ⚠ Abnormal Loss Detected               │
│ You will be required to submit an      │
│ explanation after completion.          │
│                                         │
│ [Cancel] [Complete Batch]              │
└──────────────────────────────────────────┘
```

**D. AbnormalLossExplanationModal (NEW)**
```
Modal: Explain Abnormal Loss

┌──────────────────────────────────────────┐
│ Batch: RB-2026-045                      │
│ Expected Yield: 86%                     │
│ Actual Yield: 85%                       │
│ Loss: 1% (5 kg additional loss)        │
│                                         │
│ Explanation: *                          │
│ ┌────────────────────────────────────┐ │
│ │ Power fluctuation occurred at      │ │
│ │ 12-minute mark, causing uneven     │ │
│ │ roasting. Some beans were          │ │
│ │ overdeveloped and discarded to     │ │
│ │ maintain quality standards.        │ │
│ │                                    │ │
│ │ Preventive action: Installing UPS  │ │
│ │ backup power system next week.     │ │
│ └────────────────────────────────────┘ │
│                                         │
│ [Cancel] [Submit for Approval]         │
└──────────────────────────────────────────┘
```

**E. AbnormalLossReviewPage (NEW)**
```
URL: /roasting/abnormal-loss-review
Purpose: Manager review pending explanations
User Roles: GENERAL_MANAGER, OPERATIONS_MANAGER

┌─────────────────────────────────────────┐
│ Abnormal Loss Reviews (3 pending)      │
├─────────────────────────────────────────┤
│ ┌───────────────────────────────────┐ │
│ │ RB-2026-045 | MEDIUM | Yirgacheffe│ │
│ │ Roaster: Tesfaye Bekele           │ │
│ │ Submitted: 2h ago                 │ │
│ │                                   │ │
│ │ Loss: 85% actual vs 86% expected │ │
│ │                                   │ │
│ │ Explanation:                      │ │
│ │ "Power fluctuation occurred..."   │ │
│ │ [Read full explanation]           │ │
│ │                                   │ │
│ │ [Approve] [Reject & Request Fix] │ │
│ └───────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

#### 5.2.3 Reserve Stock Monitoring

**A. ReserveStockDashboardPage (NEW)**
```
URL: /inventory/reserve-stock
Purpose: Monitor reserve stock health across all origin×roast combinations
User Roles: INVENTORY_MANAGER, OPERATIONS_MANAGER

┌──────────────────────────────────────────────────────┐
│ 🎯 Reserve Stock Dashboard                          │
│                                                      │
│ Overall Health: 72/100 · WARNING                    │
│ Critical: 2 | Low: 3 | Warning: 5 | Healthy: 10    │
├──────────────────────────────────────────────────────┤
│ Origin: [All ▼] Roast: [All ▼] Status: [All ▼]    │
├──────────────────────────────────────────────────────┤
│ Origin        Roast      Current  Target  Status    │
│ ─────────────────────────────────────────────────── │
│ Yirgacheffe   LIGHT      8 kg    20 kg   🔴 CRITICAL│
│ Yirgacheffe   MEDIUM     25 kg   20 kg   🟢 HEALTHY │
│ Guji          DARK       12 kg   20 kg   🟠 LOW     │
│ Bench Maji    MEDIUM     18 kg   20 kg   🟡 WARNING │
│ ...                                                  │
│                                                      │
│ [View Recommendations] [Set Targets] [Export CSV]  │
└──────────────────────────────────────────────────────┘
```

**B. ReserveStockDetailModal (NEW)**
```
Modal: Reserve Stock Details
Trigger: Click on origin×roast row

┌──────────────────────────────────────────┐
│ Yirgacheffe · LIGHT                     │
│ Status: CRITICAL · Health: 40/100      │
├──────────────────────────────────────────┤
│ Current Stock: 8 kg                     │
│ Target: 20 kg                           │
│ Shortfall: 12 kg                        │
│                                         │
│ Days of Supply: 2 days (critical!)     │
│ Avg Daily Consumption: 4 kg            │
│                                         │
│ Available Lots (FIFO):                 │
│ ┌────────────────────────────────────┐ │
│ │ LOT-2026-023 | 5 kg | 18 days old │ │
│ │ Grade: PREMIUM                     │ │
│ └────────────────────────────────────┘ │
│ ┌────────────────────────────────────┐ │
│ │ LOT-2026-031 | 3 kg | 5 days old  │ │
│ │ Grade: GRADE_1                     │ │
│ └────────────────────────────────────┘ │
│                                         │
│ Recommendation:                         │
│ 🔥 URGENT: Roast 15 kg immediately     │
│                                         │
│ Green Coffee Available: 45 kg          │
│ Required for replenishment: 17 kg      │
│ (accounting for 88% yield)             │
│                                         │
│ [Create Roasting Job] [Close]          │
└──────────────────────────────────────────┘
```

**C. ReplenishmentRecommendationsPage (NEW)**
```
URL: /inventory/replenishment
Purpose: Smart recommendations for roasting to replenish reserves

┌──────────────────────────────────────────────────────┐
│ 📊 Replenishment Recommendations                    │
│ Generated: 5 minutes ago                            │
├──────────────────────────────────────────────────────┤
│ Priority: [Urgent ▼] Status: [All ▼]               │
├──────────────────────────────────────────────────────┤
│ 🔴 URGENT (2)                                       │
│ ┌──────────────────────────────────────────────┐  │
│ │ Yirgacheffe · LIGHT                         │  │
│ │ Status: CRITICAL · Days to depletion: 2     │  │
│ │                                             │  │
│ │ Recommendation: Roast 15 kg TODAY          │  │
│ │ Green needed: 17 kg (88% yield)            │  │
│ │ Green available: ✓ 45 kg                   │  │
│ │                                             │  │
│ │ Suggested lots:                             │  │
│ │ • LOT-2026-018: 10 kg (oldest)             │  │
│ │ • LOT-2026-022: 7 kg                       │  │
│ │                                             │  │
│ │ [Create Roasting Job]                      │  │
│ └──────────────────────────────────────────────┘  │
│                                                      │
│ 🟠 HIGH (3)                                         │
│ ┌──────────────────────────────────────────────┐  │
│ │ Guji · DARK                                 │  │
│ │ Status: LOW · Days to depletion: 5          │  │
│ │ ...                                         │  │
│ └──────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

#### 5.2.4 Order & Delivery Enhancements

**A. OrderDetailPage (ENHANCED)**
```
URL: /orders/:id
Enhancement: Add reservation details section

┌─────────────────────────────────────────┐
│ ORD-2026-034 · CONFIRMED               │
│ Customer: Tomoca Coffee Shop           │
│ Delivery: Dec 20, 2026                 │
├─────────────────────────────────────────┤
│ Line Items: (Same as existing)         │
├─────────────────────────────────────────┤
│ 🔒 INVENTORY RESERVATIONS              │
│ [View Reserved Lots]                   │
│                                        │
│ Status: FULLY RESERVED                 │
│ Reserved: 45 kg                        │
│ Required: 45 kg                        │
│                                        │
│ Reserved Lots:                         │
│ ┌────────────────────────────────────┐ │
│ │ LOT-2026-045 | 30 kg | 8 days old │ │
│ │ Origin: Yirgacheffe | MEDIUM      │ │
│ │ Grade: PREMIUM                     │ │
│ └────────────────────────────────────┘ │
│ ┌────────────────────────────────────┐ │
│ │ LOT-2026-051 | 15 kg | 3 days old │ │
│ │ Origin: Yirgacheffe | MEDIUM      │ │
│ │ Grade: GRADE_1                     │ │
│ └────────────────────────────────────┘ │
│                                        │
│ Reserved At: Dec 15, 2026 10:23 AM    │
│ Reserved By: Manager Alice Tesfaye    │
└─────────────────────────────────────────┘
```

### 5.3 Frontend Implementation Sequence

**Week 3: Critical UI (Priority 1)**
1. QualityInspectionPage - 2 days
2. ReceivingDetailPage with QC status - 1 day
3. ReceivingConfirmationModal enhancement - 0.5 days
4. LotAssignmentModal - 2 days
5. RoastingJobDetailPage enhancement - 1 day
6. CompleteBatchModal enhancement - 0.5 days

**Week 4: Workflow UI (Priority 2)**
1. AbnormalLossExplanationModal - 1 day
2. AbnormalLossReviewPage - 2 days
3. ReserveStockDashboardPage - 2 days
4. ReserveStockDetailModal - 1 day
5. ReplenishmentRecommendationsPage - 2 days

**Week 5: Enhancements (Priority 3)**
1. OrderDetailPage reservation section - 1 day
2. Inventory page filters and search - 1 day
3. Mobile responsive adjustments - 2 days
4. Loading/error states polish - 1 day
5. User testing and fixes - 1 day

---

## 6. TESTING STRATEGY

### 6.1 Unit Test Coverage

**Target:** 80% code coverage minimum

**Existing:** 55 unit tests (all mocked)
**Required:** 25 additional tests

**New Test Files Required:**
1. `delivery.service.spec.ts` - Add tests for fixed methods
2. `roasting.service.spec.ts` - Add concurrent operation mocks
3. `orders.service.spec.ts` - Add reservation edge cases
4. `abnormal-loss.service.spec.ts` - Full workflow coverage

### 6.2 Integration Test Suite (NEW)

**Infrastructure:**
```yaml
# docker-compose.test.yml
version: '3.8'
services:
  test-postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: test
      POSTGRES_PASSWORD: test
      POSTGRES_DB: coffee_erp_test
    ports:
      - "5433:5432"
    tmpfs:
      - /var/lib/postgresql/data  # In-memory for speed
```

**Test Database Setup:**
```typescript
// test/integration-setup.ts
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL,
    },
  },
});

beforeAll(async () => {
  // Apply migrations
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
  });
  
  // Seed minimal test data
  await seedTestData();
});

afterEach(async () => {
  // Clean data between tests (preserve schema)
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  `;
  
  for (const table of tables) {
    if (table.tablename !== '_prisma_migrations') {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${table.tablename}" CASCADE`);
    }
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});
```

**Critical Integration Tests:**

**Test Suite 1: Concurrent Inventory Operations**
```typescript
describe('Concurrent Inventory Operations', () => {
  it('prevents negative inventory from concurrent roasting', async () => {
    // See detailed test in Defect 1.4
  });
  
  it('prevents double reservation from concurrent orders', async () => {
    // Similar to roasting test
  });
  
  it('handles deadlock gracefully', async () => {
    // Create circular dependency scenario
    // Verify PostgreSQL detects and resolves
  });
});
```

**Test Suite 2: Transaction Rollback Behavior**
```typescript
describe('Transaction Rollback', () => {
  it('rolls back inventory deduction if ledger creation fails', async () => {
    // Mock ledger create to throw error
    // Verify inventory unchanged
  });
  
  it('rolls back order reservation if notification fails', async () => {
    // Mock notification service
    // Verify inventory not reserved
  });
});
```

**Test Suite 3: FIFO Verification**
```typescript
describe('FIFO Ordering', () => {
  it('consistently orders lots by creation date', async () => {
    // See detailed test in Defect 1.4
  });
  
  it('handles same-second creation correctly', async () => {
    // Create lots with identical timestamps
    // Verify secondary sort (by id or lotNo)
  });
});
```

**Test Suite 4: Ledger Consistency**
```typescript
describe('Inventory Ledger', () => {
  it('maintains running balance correctly', async () => {
    // Perform sequence of IN/OUT operations
    // Verify ledger SUM equals inventory total
  });
  
  it('detects balance mismatch', async () => {
    // Intentionally create mismatch
    // Run reconciliation query
    // Verify discrepancy detected
  });
});
```

### 6.3 API Authorization Tests

**Required Tests:**
```typescript
describe('API Authorization', () => {
  it('blocks unauthorized user from confirming GRN', async () => {
    const token = generateToken({ role: 'SALES_REP' });
    const response = await request(app)
      .post('/api/v1/receiving/123/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ originId: 'x', warehouseId: 'y' });
    
    expect(response.status).toBe(403);
    expect(response.body.message).toContain('Forbidden');
  });
  
  it('allows INVENTORY_MANAGER to confirm GRN', async () => {
    const token = generateToken({ role: 'INVENTORY_MANAGER' });
    const response = await request(app)
      .post('/api/v1/receiving/123/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ originId: 'x', warehouseId: 'y' });
    
    expect(response.status).not.toBe(403);
  });
  
  // Repeat for all sensitive endpoints
});
```

### 6.4 Frontend Workflow Tests

**Using Playwright or Cypress:**

```typescript
// e2e/receiving-workflow.spec.ts
describe('Receiving & QC Workflow', () => {
  it('completes full GRN → QC → Confirmation flow', async ({ page }) => {
    // 1. Login as quality inspector
    await page.goto('/login');
    await page.fill('[name=email]', 'inspector@coffee.com');
    await page.fill('[name=password]', 'test123');
    await page.click('button[type=submit]');
    
    // 2. Navigate to receiving
    await page.goto('/receiving');
    
    // 3. Create GRN
    await page.click('text=Record GRN');
    await page.selectOption('[name=supplierId]', '...');
    await page.fill('[name=numberOfBags]', '120');
    await page.fill('[name=grossWeightKg]', '6050');
    await page.click('text=Record GRN');
    
    // 4. Initiate QC
    await page.click('text=GRN-2026-'); // Latest GRN
    await page.click('text=Initiate QC');
    
    // 5. Complete inspection
    await page.fill('[name=primaryDefects]', '1');
    await page.fill('[name=secondaryDefects]', '2');
    await page.fill('[name=moisturePercent]', '11.5');
    await page.click('[name=result][value=PASSED]');
    await page.click('text=Submit Inspection');
    
    // 6. Confirm GRN (as inventory manager)
    await loginAs(page, 'manager@coffee.com');
    await page.goto('/receiving');
    await page.click('text=GRN-2026-');
    await page.click('text=Confirm');
    await page.selectOption('[name=originId]', 'Yirgacheffe');
    await page.selectOption('[name=warehouseId]', 'Main');
    await page.click('text=Confirm & Create Stock');
    
    // 7. Verify inventory created
    await page.goto('/inventory');
    await expect(page.locator('text=LOT-2026-')).toBeVisible();
    await expect(page.locator('text=6,000 kg')).toBeVisible();
  });
});
```

### 6.5 Regression Test Plan

**Scope:** Verify existing functionality unaffected by changes

**Critical Paths:**
1. User login → Dashboard
2. Create customer → Create order
3. Create supplier → Create purchase order
4. View inventory → Adjust stock
5. View reports → Export CSV
6. Create notification → Mark as read

**Execution:**
- Manual testing: 4 hours
- Automated regression suite: 2 hours (if exists)

---

## 7. RISKS & DEPENDENCIES

### 7.1 Technical Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Database migration fails in production | Low | CRITICAL | Test on staging first; maintain rollback script |
| SELECT FOR UPDATE causes deadlocks | Medium | HIGH | Implement deadlock detection; retry logic |
| Frontend breaks existing workflows | Medium | MEDIUM | Comprehensive manual testing pre-deploy |
| Integration tests require CI/CD changes | High | LOW | Setup docker-compose.test.yml early |
| Performance degradation from locks | Medium | MEDIUM | Load testing before production |

### 7.2 Business Dependencies

| Dependency | Status | Required By | Blocker? |
|------------|--------|-------------|----------|
| Confirm: Orders reserve ROASTED or PACKED? | PENDING | Week 2 Day 8 | ⚠️ YES |
| Confirm: Processing stage needed? | PENDING | Week 2 Day 9 | ⚠️ YES |
| Approve: Abnormal loss workflow design | PENDING | Week 2 Day 6 | NO |
| Approve: Reserve stock targets (20kg) | ASSUMED | N/A | NO |

### 7.3 Development Dependencies

| Task | Depends On | Can Start |
|------|------------|-----------|
| Lot reservation (1.5) | Migration applied | After Day 2 |
| Abnormal loss workflow (1.6) | Schema design approved | After Week 1 |
| Frontend QC pages | Backend QC gate working | After Day 1 |
| Frontend reserve stock | Backend endpoints working | After Day 2 |
| Integration tests | Test DB infrastructure | Day 1 (parallel) |

---

## 8. ACCEPTANCE CRITERIA

### 8.1 Critical Defect Resolution

**Delivery Service:**
- [ ] Field mismatch fixed: `type` not `transactionType`
- [ ] Physical inventory deducted on delivery
- [ ] Ledger balance calculated correctly
- [ ] Integration test confirms inventory reduction

**Database Migration:**
- [ ] Migration applied via Prisma
- [ ] All 3 tables exist (yield standards, reserve targets, job lots)
- [ ] Column `outputLotId` added to roasting_batches
- [ ] Seed data loaded (4 yield standards, ~20 reserve targets)
- [ ] Smoke test passes: `/inventory/reserve-stock/status`

**Concurrency Protection:**
- [ ] SELECT FOR UPDATE added to roasting
- [ ] SELECT FOR UPDATE added to orders
- [ ] Concurrent test passes: 10 simultaneous operations
- [ ] No negative inventory ever occurs

**Lot Reservation:**
- [ ] Schema field `reservedWeightKg` added
- [ ] Reservation happens during lot assignment
- [ ] Reservation released on job cancellation
- [ ] completeBatch() handles reserved inventory

**Abnormal Loss Workflow:**
- [ ] Schema `AbnormalLossExplanation` created
- [ ] Roaster can submit explanation
- [ ] Manager can approve/reject
- [ ] Rejected explanations can be resubmitted
- [ ] Complete history visible

### 8.2 Frontend Completeness

**Receiving & QC:**
- [ ] QC inspection page functional
- [ ] GRN confirmation shows QC status
- [ ] Cannot confirm without QC pass
- [ ] Rejection creates supplier return

**Roasting:**
- [ ] Lot assignment UI works
- [ ] Shows available quantities
- [ ] Validates same-origin rule
- [ ] Batch completion shows yield
- [ ] Abnormal loss explanation submission

**Reserve Stock:**
- [ ] Dashboard shows all origin×roast combinations
- [ ] Health scores display correctly
- [ ] Status colors match thresholds
- [ ] Replenishment recommendations accurate
- [ ] Can create roasting job from recommendation

**Orders:**
- [ ] Shows reserved lots
- [ ] Displays reservation status
- [ ] Cannot over-reserve inventory

### 8.3 Testing Coverage

**Unit Tests:**
- [ ] All new methods have unit tests
- [ ] Fixed methods have updated tests
- [ ] Edge cases covered
- [ ] Code coverage ≥ 80%

**Integration Tests:**
- [ ] Test database infrastructure works
- [ ] Concurrent operations tested
- [ ] FIFO ordering verified
- [ ] Transaction rollback tested
- [ ] Ledger consistency verified

**Frontend Tests:**
- [ ] Critical workflows have E2E tests
- [ ] Regression tests pass
- [ ] Manual testing checklist complete

### 8.4 Documentation

**Technical:**
- [ ] API documentation updated (Swagger)
- [ ] Schema changes documented
- [ ] Migration guide accurate
- [ ] Deployment runbook created

**User:**
- [ ] User guide for QC workflow
- [ ] User guide for lot assignment
- [ ] User guide for abnormal loss
- [ ] User guide for reserve stock monitoring

---

## 9. IMPLEMENTATION TIMELINE

**Total Estimated Time:** 4 weeks (160 hours)

**Week 1: Critical Backend Fixes (40 hours)**
- Days 1-2: Delivery service + migration (16h)
- Days 3-4: Concurrency protection (16h)
- Day 5: Lot reservation (8h)

**Week 2: Workflow Completion (40 hours)**
- Days 6-7: Abnormal loss workflow (16h)
- Day 8: Order inventory clarification (4h)
- Day 9: Processing module review (8h)
- Day 10: Integration tests (12h)

**Week 3: Frontend Critical UI (40 hours)**
- QC & Receiving pages (24h)
- Roasting lot assignment (16h)

**Week 4: Frontend Workflow UI (40 hours)**
- Abnormal loss UI (24h)
- Reserve stock dashboard (16h)

**Contingency:** 20% buffer (32 hours) = Total 5 weeks

---

## 10. APPROVAL CHECKLIST

Before proceeding with implementation, confirm:

- [ ] All audit findings verified against current codebase
- [ ] Business stakeholders confirm order inventory type (ROASTED vs PACKED)
- [ ] Business stakeholders confirm processing stage need
- [ ] Technical approach approved (SELECT FOR UPDATE for concurrency)
- [ ] Database migration plan approved
- [ ] Integration test infrastructure approved
- [ ] Frontend designs reviewed by users
- [ ] Timeline and resource allocation approved
- [ ] Maintenance window scheduled for migration
- [ ] Rollback plan documented and understood

---

## FINAL RECOMMENDATION

**Status:** READY FOR REVIEW & APPROVAL

This remediation plan addresses all 9 confirmed defects with:
- ✅ Detailed root cause analysis
- ✅ Precise correction strategies
- ✅ Side effect documentation
- ✅ Comprehensive test plans
- ✅ Frontend implementation roadmap
- ✅ Risk mitigation strategies

**Next Steps:**
1. Review this plan with technical lead and product owner
2. Obtain business confirmation on 2 architectural questions
3. Approve timeline and resource allocation
4. Begin Week 1 implementation (Critical defects)

**Critical Path Dependencies:**
- Database migration MUST be applied before Week 1 Day 3
- Business decisions MUST be made by Week 2 Day 8

---

**Document Prepared By:** Kiro AI Senior Architect  
**Review Status:** PENDING APPROVAL  
**Last Updated:** November 16, 2026

