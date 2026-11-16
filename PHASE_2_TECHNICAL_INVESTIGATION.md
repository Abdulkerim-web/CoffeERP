# PHASE 2 TECHNICAL INVESTIGATION REPORT

**Date:** November 16, 2026  
**Investigator:** Kiro AI Development Environment  
**Objective:** Identify physical inventory consumption defects and propose corrections

---

## EXECUTIVE SUMMARY

This investigation has traced the complete coffee production workflow in the existing codebase. Critical defects have been identified in physical inventory consumption across all production transformations.

**Key Finding:** While Phase 1 fixed reservation accounting, physical inventory (`totalWeightKg`) is NEVER decremented during production. Reserved inventory is consumed, but physical inventory remains inflated.

**Business Impact:** Inventory reports show incorrect physical stock. Accounting records do not reflect actual coffee movement through production.

---

## 1. EXISTING PRODUCTION WORKFLOW IN CODEBASE

### Actual Implementation Flow

```
GREEN COFFEE RECEIVING
  ↓
ROASTING (GREEN → ROASTED)
  ↓
PROCESSING (ROASTED → PROCESSED) ← ⚠️ UNEXPECTED
  ↓
PACKAGING (PROCESSED → PACKED)
  ↓
DELIVERY (PACKED → CUSTOMER)
```

### Workflow Analysis

The existing codebase implements a **3-stage post-roasting production workflow**:

1. **Roasting:** GREEN → ROASTED
2. **Processing:** ROASTED → PROCESSED  
3. **Packaging:** PROCESSED → PACKED

This differs from the documented business workflow:

```
GREEN → ROASTING → ROASTED → GRINDING → PACKAGING → FINISHED GOODS
```

**Critical Observation:** The existing "Processing" stage does NOT represent grinding. Investigation of ProcessingBatch model reveals:

- Input: ROASTED coffee
- Output: PROCESSED coffee (new type not in business spec)
- Methods: WASHED, NATURAL, HONEY (ProcessingMethod enum)
- Purpose: Appears to model coffee **bean processing methods**, not post-roasting production

**Assessment:** `ProcessingMethod` enum values (WASHED, NATURAL, HONEY) are **green coffee processing characteristics**, not post-roasting transformations. These are applied BEFORE roasting at the farm/mill level, not after.

**Conclusion:** The "processing" stage is a **misimplemented business concept**. WASHED, NATURAL, and HONEY should be attributes of GREEN coffee lots (receivingRecord.processingMethod), not a post-roasting production stage.

---

## 2. PRISMA MODELS AND RELATIONSHIPS

### Core Inventory Model

```prisma
model InventoryLot {
  id                    String       @id @default(uuid())
  lotNo                 String       @unique
  originId              String
  warehouseId           String
  receivingRecordId     String?      @unique
  type                  String       // GREEN, ROASTED, PROCESSED, PACKED
  roastLevel            RoastLevel?
  grade                 CoffeeGrade?
  totalWeightKg         Float        // ⚠️ Physical inventory
  availableWeightKg     Float        // ⚠️ Unreserved
  reservedWeightKg      Float        @default(0)  // ✅ Fixed in Phase 1
  pricePerKg            Float?
  harvestYear           Int?
  processingMethod      ProcessingMethod?
  moisturePercent       Float?
  isActive              Boolean      @default(true)
  notes                 String?
  createdAt             DateTime     @default(now())
  updatedAt             DateTime     @updatedAt
  processingOutputLotId String?      @unique
  
  // Relations
  coffee_origins        CoffeeOrigin
  warehouses            Warehouse
  receiving_records     ReceivingRecord?
  inventory_ledger      InventoryLedger[]
  inventory_reservations InventoryReservation[]
  roasting_jobs         RoastingJob[]
  roasting_job_lots     RoastingJobLot[]
  roasting_batch_output RoastingBatch? @relation("roasting_batch_output_lot")
  processing_batches_input ProcessingBatch[] @relation("processing_batches_inventoryLotIdToinventory_lots")
  processing_batches_output ProcessingBatch? @relation("inventory_lots_processingOutputLotIdToprocessing_batches")
}
```

### Inventory Ledger Model

```prisma
model InventoryLedger {
  id             String       @id @default(uuid())
  lotId          String
  type           String       // IN, OUT
  quantity       Float
  balanceAfter   Float
  reference      String?      // Batch number, GRN, etc.
  notes          String?
  createdAt      DateTime     @default(now())
  inventory_lots InventoryLot
}
```

**Observations:**
- Ledger has `type` (IN/OUT) and `quantity`
- Ledger has `balanceAfter` to track running balance
- No `userId` field (cannot track who performed the operation)
- No separate transaction/movement enum

### RoastingJobLot Model (Phase 1)

```prisma
model RoastingJobLot {
  id             String       @id @default(uuid())
  roastingJobId  String
  inventoryLotId String
  quantityKg     Float
  sequence       Int          @default(1)
  createdAt      DateTime     @default(now())
  roasting_jobs  RoastingJob
  inventory_lots InventoryLot
  
  @@unique([roastingJobId, inventoryLotId])
}
```

**Observations:**
- Tracks which GREEN lots are assigned to each roasting job
- `quantityKg` represents allocated quantity
- `sequence` indicates FIFO order
- Phase 1 fixed: reservations now created atomically

### RoastingBatch Model

```prisma
model RoastingBatch {
  id              String        @id @default(uuid())
  batchNo         String        @unique
  roastingJobId   String
  greenInputKg    Float         // Total GREEN consumed
  roastedOutputKg Float?
  yieldPercent    Float?
  roastLevel      RoastLevel
  temperature     Float?
  durationMinutes Int?
  startedAt       DateTime      @default(now())
  completedAt     DateTime?
  status          String        @default("IN_PROGRESS")
  notes           String?
  outputLotId     String?       @unique
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  
  packing_jobs    PackingJob[]
  roasting_jobs   RoastingJob
  output_lot      InventoryLot? @relation("roasting_batch_output_lot")
}
```

**Observations:**
- `outputLotId` links to created ROASTED inventory lot
- `greenInputKg` tracks total input
- One batch → one roasting job → multiple GREEN lots

### ProcessingBatch Model

```prisma
model ProcessingBatch {
  id                      String           @id @default(uuid())
  batchNo                 String           @unique
  inventoryLotId          String           // Input ROASTED lot
  method                  ProcessingMethod // WASHED, NATURAL, HONEY ⚠️
  inputWeightKg           Float
  outputWeightKg          Float?
  yieldPercent            Float?
  startedAt               DateTime         @default(now())
  completedAt             DateTime?
  dryingDays              Int?
  finalMoisture           Float?
  status                  String           @default("IN_PROGRESS")
  notes                   String?
  createdAt               DateTime         @default(now())
  updatedAt               DateTime         @updatedAt
  
  // Input lot
  inventory_lots_processing_batches_inventoryLotIdToinventory_lots InventoryLot
  // Output lot (via processingOutputLotId on InventoryLot)
  inventory_lots_inventory_lots_processingOutputLotIdToprocessing_batches InventoryLot?
}
```

**Observations:**
- Input: ROASTED coffee
- Output: PROCESSED coffee (creates new lot)
- Method: WASHED/NATURAL/HONEY (⚠️ These are PRE-roasting methods!)
- `dryingDays`, `finalMoisture` suggest drying process (PRE-roasting)

**Assessment:** This model conflates **green coffee processing methods** (farm-level: WASHED, NATURAL, HONEY) with a post-roasting transformation. This is architecturally incorrect.

### PackingJob Model

```prisma
model PackingJob {
  id                      String                 @id @default(uuid())
  jobNo                   String                 @unique
  roastingBatchId         String                 // Links to roasting batch
  orderId                 String?
  storekeeperById         String
  packageSizeId           String
  quantity                Int                    // Number of packages
  totalWeightKg           Float                  // quantity × package weight
  status                  String                 @default("PENDING")
  startedAt               DateTime?
  completedAt             DateTime?
  notes                   String?
  createdAt               DateTime               @default(now())
  updatedAt               DateTime               @updatedAt
  
  orders                  Order?
  package_sizes           PackageSize
  roasting_batches        RoastingBatch
  users                   User
  packing_material_usages PackingMaterialUsage[]
}
```

**Observations:**
- Links directly to `roastingBatchId` (expects ROASTED input)
- Creates PACKED (finished goods) output
- Tracks packaging materials via `PackingMaterialUsage`
- Intended workflow: ROASTED → PACKED (skips "processing")

### ProcessingMethod Enum

```prisma
enum ProcessingMethod {
  WASHED
  NATURAL
  HONEY
}
```

**Critical Finding:** These are **green coffee processing methods** applied at the farm/washing station BEFORE export and roasting. They describe how the cherry was processed to extract the bean:

- **WASHED (Wet):** Cherry pulp removed, beans fermented and washed
- **NATURAL (Dry):** Whole cherries dried with fruit intact
- **HONEY (Pulped Natural):** Some fruit mucilage left during drying

These are NOT post-roasting transformations. They should be attributes of `ReceivingRecord` or GREEN `InventoryLot`, not a production stage.

---

## 3. CURRENT INVENTORY CALCULATIONS

### A. GREEN Coffee Receiving (`receiving.service.ts`)

**Function:** `confirm()`

```typescript
await tx.inventoryLot.create({
  data: {
    lotNo, 
    originId, 
    warehouseId,
    receivingRecordId: id,
    type: 'GREEN',
    grade: inspection.grade,
    totalWeightKg: record.netWeightKg,      // ✅ Physical inventory set
    availableWeightKg: record.netWeightKg,  // ✅ All available initially
    // reservedWeightKg defaults to 0        // ✅ No reservations yet
    moisturePercent: record.moisturePercent,
    notes: `QC Inspection: ${inspection.inspectionNo} - Result: PASSED`,
  },
});

await tx.inventoryLedger.create({
  data: {
    lotId: lot.id, 
    type: 'IN',
    quantity: record.netWeightKg,
    balanceAfter: record.netWeightKg,        // ✅ Ledger matches physical
    reference: `${record.grnNo} | QC: ${inspection.inspectionNo}`,
  },
});
```

**Assessment:** ✅ CORRECT
- Physical inventory created properly
- Ledger entry recorded
- Invariant: `total = available + reserved` → `200 = 200 + 0` ✅

---

### B. GREEN Coffee Reservation for Roasting (`roasting.service.ts` - Phase 1 Fixed)

**Function:** `assignLotsToJob()`

```typescript
// Phase 1 FIX
await tx.inventoryLot.update({
  where: { id: lots[i].lotId },
  data: {
    availableWeightKg: { decrement: lots[i].quantityKg },  // ✅ Decrease available
    reservedWeightKg: { increment: lots[i].quantityKg },   // ✅ Increase reserved
  },
});
```

**Assessment:** ✅ CORRECT (Phase 1 Fix)
- Reservation properly updates both fields
- Physical inventory unchanged (reservation is commitment, not consumption)
- Invariant maintained: `200 = 100 + 100` (after reserving 100kg)

---

### C. Roasting Batch Completion (`roasting.service.ts`)

**Function:** `completeBatch()`

**Current Implementation (DEFECTIVE):**

```typescript
for (const jobLot of jobLots) {
  if (remainingToDeduct <= 0) break;

  const lot = jobLot.inventory_lots;
  const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg, lot.availableWeightKg);

  if (deductQty > 0) {
    // ❌ DEFECT: Only updates availableWeightKg
    const newAvailable = lot.availableWeightKg - deductQty;
    await tx.inventoryLot.update({
      where: { id: lot.id },
      data: { availableWeightKg: newAvailable },  // ❌ Deducts from available
      // ❌ MISSING: totalWeightKg not decreased
      // ❌ MISSING: reservedWeightKg not decreased
    });

    // Ledger entry
    await tx.inventoryLedger.create({
      data: {
        lotId: lot.id,
        type: 'OUT',
        quantity: deductQty,
        balanceAfter: newAvailable,  // ❌ WRONG: Should be total, not available
        reference: `Roasting Batch: ${batch.batchNo}`,
      },
    });

    remainingToDeduct -= deductQty;
  }
}
```

**Problem Analysis:**

1. **Double Deduction from Available:**
   - Available already decreased during reservation (Phase 1)
   - Deducting again causes available to go negative or incorrect

2. **Physical Inventory Never Decreases:**
   - `totalWeightKg` never touched
   - Physical GREEN inventory remains inflated

3. **Reserved Inventory Never Consumed:**
   - `reservedWeightKg` never decremented
   - Reservation persists after consumption

4. **Invariant Violated:**
   ```
   Before: total=500, available=300, reserved=200 (✅ 500 = 300 + 200)
   After:  total=500, available=100, reserved=200 (❌ 500 ≠ 100 + 200)
   
   Should be: total=300, available=100, reserved=0 (✅ 300 = 100 + 0)
   ```

5. **Ledger Balance Incorrect:**
   - `balanceAfter` set to `availableWeightKg`
   - Should be `totalWeightKg`

**Correct Implementation Should Be:**

```typescript
const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg);

// Consume physical AND reserved inventory
await tx.inventoryLot.update({
  where: { id: lot.id },
  data: { 
    totalWeightKg: { decrement: deductQty },     // ✅ Consume physical
    reservedWeightKg: { decrement: deductQty },  // ✅ Consume reservation
    // availableWeightKg NOT TOUCHED - already deducted at reservation
  },
});

// Get updated lot for ledger balance
const updatedLot = await tx.inventoryLot.findUnique({ where: { id: lot.id } });

await tx.inventoryLedger.create({
  data: {
    lotId: lot.id,
    type: 'OUT',
    quantity: deductQty,
    balanceAfter: updatedLot.totalWeightKg,  // ✅ Physical balance
    reference: `Roasting Batch: ${batch.batchNo}`,
  },
});
```

**Output Lot Creation:** ✅ CORRECT
- ROASTED lot created with proper `totalWeightKg`
- Ledger entry recorded

---

### D. Processing Batch Completion (`processing.service.ts`)

**Function:** `complete()`

**Current Implementation (DEFECTIVE):**

```typescript
// 1. Deduct ROASTED coffee
const newAvailable = inputLot.availableWeightKg - batch.inputWeightKg;

await tx.inventoryLot.update({
  where: { id: inputLot.id },
  data: { availableWeightKg: newAvailable },  // ❌ Only available
  // ❌ MISSING: totalWeightKg not decreased
});

await tx.inventoryLedger.create({
  data: {
    lotId: inputLot.id,
    type: 'OUT',
    quantity: batch.inputWeightKg,
    balanceAfter: newAvailable,  // ❌ WRONG: Should be total
    reference: `Processing Batch: ${batch.batchNo}`,
  },
});

// 2. Create PROCESSED coffee output
const outputLot = await tx.inventoryLot.create({
  data: {
    lotNo: outputLotNo,
    originId: inputLot.originId,
    warehouseId: data.warehouseId,
    type: 'PROCESSED',  // ⚠️ Non-standard type
    roastLevel: inputLot.roastLevel,
    totalWeightKg: outputWeightKg,      // ✅ Output physical
    availableWeightKg: outputWeightKg,  // ✅ Output available
    notes: `Processed from batch ${batch.batchNo}. Method: ${batch.method}...`,
  },
});
```

**Problems:**
1. Same defect as roasting: only `availableWeightKg` deducted
2. `totalWeightKg` never decreased
3. No reservation system (should processing reserve ROASTED inventory?)
4. Creates "PROCESSED" inventory type (not in business spec)
5. `balanceAfter` incorrect

---

### E. Packaging Job Completion (`packaging.service.ts`)

**Function:** `complete()`

**Current Implementation (DEFECTIVE):**

```typescript
// 1. Deduct roasted coffee inventory
const requiredWeight = job.totalWeightKg;
const newAvailable = roastedLot.availableWeightKg - requiredWeight;

await tx.inventoryLot.update({
  where: { id: roastedLot.id },
  data: { availableWeightKg: newAvailable },  // ❌ Only available
  // ❌ MISSING: totalWeightKg not decreased
});

await tx.inventoryLedger.create({
  data: {
    lotId: roastedLot.id,
    type: 'OUT',
    quantity: requiredWeight,
    balanceAfter: newAvailable,  // ❌ WRONG: Should be total
    reference: `Packing Job: ${job.jobNo}`,
  },
});

// 2. Create finished goods (PACKED) lot
const finishedGoodsLot = await tx.inventoryLot.create({
  data: {
    lotNo: outputLotNo,
    originId: roastedLot.originId,
    warehouseId: data.warehouseId,
    type: 'PACKED',                         // ✅ Correct type
    roastLevel: roastedLot.roastLevel,
    totalWeightKg: job.totalWeightKg,       // ✅ Output physical
    availableWeightKg: job.totalWeightKg,   // ✅ Output available
    notes: `Packaged from job ${job.jobNo}...`,
  },
});
```

**Problems:**
1. Same defect: only `availableWeightKg` deducted
2. `totalWeightKg` never decreased
3. Input is `roasting_batches.output_lot` (ROASTED)
4. No grinding step implemented
5. `balanceAfter` incorrect

**Note:** Packaging accesses ROASTED lot via:
```typescript
const roastedLot = job.roasting_batches.output_lot;
```

This suggests the intended workflow skips "processing" and goes:
```
ROASTED → PACKED (via packaging)
```

---

### F. Delivery Consumption (`delivery.service.ts` - Phase 1 Fixed)

**Function:** `create()`

**Current Implementation (CORRECT - Phase 1 Fix):**

```typescript
await tx.inventoryLot.update({
  where: { id: reservation.lotId },
  data: {
    totalWeightKg: { decrement: deliverQty },      // ✅ Physical consumed
    reservedWeightKg: { decrement: deliverQty },   // ✅ Reservation consumed
    // availableWeightKg NOT TOUCHED               // ✅ Already deducted
  },
});
```

**Assessment:** ✅ CORRECT (Phase 1 Fix)
- Physical and reserved properly consumed
- Available not double-deducted
- Invariant maintained

---

## 4. IDENTIFIED DEFECTS

### Defect #1: Roasting Batch Consumption (CRITICAL)

**Location:** `backend/src/modules/roasting/roasting.service.ts` Line 117

**Issue:** Only deducts from `availableWeightKg`, never touches `totalWeightKg` or `reservedWeightKg`

**Impact:**
- Physical GREEN inventory never decreases
- Invariant violated after every roasting batch
- Over-reports actual physical inventory
- Could lead to accepting new orders based on non-existent GREEN inventory

**Severity:** CRITICAL

---

### Defect #2: Processing Batch Consumption (CRITICAL)

**Location:** `backend/src/modules/processing/processing.service.ts` Line 92

**Issue:** Same as roasting - only deducts `availableWeightKg`

**Impact:**
- Physical ROASTED inventory never decreases
- If processing is actually used, inventory permanently inflated

**Severity:** CRITICAL (if processing used), LOW (if processing unused)

**Additional Issue:** Processing implements WASHED/NATURAL/HONEY as post-roasting methods, which is architecturally incorrect. These are pre-roasting green coffee processing methods.

---

### Defect #3: Packaging Job Consumption (CRITICAL)

**Location:** `backend/src/modules/packaging/packaging.service.ts` Line 101

**Issue:** Same as roasting - only deducts `availableWeightKg`

**Impact:**
- Physical ROASTED inventory never decreases
- PACKED inventory created without consuming input
- Total system inventory grows with every packaging operation

**Severity:** CRITICAL

---

### Defect #4: Ledger Balance Tracking (HIGH)

**Location:** All consumption operations

**Issue:** `balanceAfter` field set to `availableWeightKg` instead of `totalWeightKg`

**Impact:**
- Ledger audit trail incorrect
- Cannot reconcile ledger with actual inventory
- Reporting shows wrong balances

**Severity:** HIGH

---

### Defect #5: Missing Grinding Stage (MEDIUM)

**Location:** System architecture

**Issue:** No grinding transformation implemented. Business workflow requires:
```
ROASTED WHOLE BEANS → GRINDING → GROUND COFFEE → PACKAGING
```

Current implementation jumps from ROASTED → PACKED without grinding.

**Impact:**
- Cannot track grinding separately from packaging
- Cannot detect grinding loss
- Packaging assumes input is already ground

**Severity:** MEDIUM (business process gap)

---

### Defect #6: "Processing" Stage Misimplementation (MEDIUM)

**Location:** `backend/src/modules/processing/`

**Issue:** ProcessingBatch implements WASHED/NATURAL/HONEY as post-roasting transformations. These are actually PRE-roasting green coffee processing methods applied at the farm.

**Impact:**
- Confusing business logic
- Incorrect reporting
- May not be used in production (needs verification)

**Severity:** MEDIUM (architectural confusion)

**Recommendation:** Investigate actual usage. If unused, deprecate. If used, refactor to represent actual business transformation (possibly grinding).

---

### Defect #7: No Reservation System for Post-Roasting Production (LOW)

**Location:** Processing and Packaging services

**Issue:** Neither processing nor packaging reserves their input inventory before consumption. Orders reserve PACKED inventory, but production stages don't reserve intermediate inventory.

**Impact:**
- Potential over-allocation of ROASTED inventory
- Production jobs could conflict

**Severity:** LOW (mitigated by status-based locking)

---

### Defect #8: Packaging Material Accounting Not Verified (LOW)

**Location:** `backend/src/modules/packaging/packaging.service.ts`

**Issue:** `PackingMaterialUsage` records material consumption, but no physical inventory verification.

**Impact:**
- Cannot verify if packaging materials are properly tracked
- Materials might not have inventory lots

**Severity:** LOW (out of immediate scope)

---

## 5. PROPOSED CORRECTIONS

### 5.1 Fix Roasting Batch Consumption

**File:** `backend/src/modules/roasting/roasting.service.ts`

**Method:** `completeBatch()` Line 90-264

**Current Code:**
```typescript
const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg, lot.availableWeightKg);

if (deductQty > 0) {
  const newAvailable = lot.availableWeightKg - deductQty;
  await tx.inventoryLot.update({
    where: { id: lot.id },
    data: { availableWeightKg: newAvailable },  // ❌ WRONG
  });

  await tx.inventoryLedger.create({
    data: {
      lotId: lot.id,
      type: 'OUT',
      quantity: deductQty,
      balanceAfter: newAvailable,  // ❌ WRONG
      reference: `Roasting Batch: ${batch.batchNo}`,
      notes: `Green coffee consumed in roasting...`,
    },
  });

  remainingToDeduct -= deductQty;
}
```

**Proposed Fix:**
```typescript
const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg);

if (deductQty > 0) {
  // FIXED: Consume physical and reserved inventory
  await tx.inventoryLot.update({
    where: { id: lot.id },
    data: { 
      totalWeightKg: { decrement: deductQty },     // ✅ Physical consumption
      reservedWeightKg: { decrement: deductQty },  // ✅ Release reservation
      // availableWeightKg NOT TOUCHED - already decremented at reservation
    },
  });

  // Get updated lot for correct balance
  const updatedLot = await tx.inventoryLot.findUnique({ 
    where: { id: lot.id },
    select: { totalWeightKg: true }
  });

  await tx.inventoryLedger.create({
    data: {
      lotId: lot.id,
      type: 'OUT',
      quantity: deductQty,
      balanceAfter: updatedLot.totalWeightKg,  // ✅ Physical balance
      reference: `Roasting Batch: ${batch.batchNo}`,
      notes: `Green coffee consumed in roasting. Origin: ${lot.coffee_origins.name}, Roast: ${batch.roastLevel}`,
    },
  });

  deductionDetails.push({
    lotNo: lot.lotNo,
    lotId: lot.id,
    quantityKg: deductQty,
    origin: lot.coffee_origins.name,
  });

  remainingToDeduct -= deductQty;
}
```

**Validation Changes:**
```typescript
// REMOVE: Check against availableWeightKg
// if (deductQty > lot.availableWeightKg) { throw ... }

// ADD: Check against reservedWeightKg
const availableReservation = jobLot.quantityKg; // What was originally reserved
if (deductQty > availableReservation) {
  throw new BadRequestException(
    `Attempting to consume ${deductQty}kg but only ${availableReservation}kg was reserved for this lot.`
  );
}
```

---

### 5.2 Fix Processing Batch Consumption (If Keeping Processing)

**File:** `backend/src/modules/processing/processing.service.ts`

**Method:** `complete()` Line 54-195

**Same pattern as roasting:**

```typescript
// FIXED: Consume physical inventory
await tx.inventoryLot.update({
  where: { id: inputLot.id },
  data: { 
    totalWeightKg: { decrement: batch.inputWeightKg },
    availableWeightKg: { decrement: batch.inputWeightKg },
    // Note: Processing doesn't use reservations currently
  },
});

// Get updated balance
const updatedInput = await tx.inventoryLot.findUnique({ 
  where: { id: inputLot.id },
  select: { totalWeightKg: true }
});

await tx.inventoryLedger.create({
  data: {
    lotId: inputLot.id,
    type: 'OUT',
    quantity: batch.inputWeightKg,
    balanceAfter: updatedInput.totalWeightKg,  // ✅ Physical balance
    reference: `Processing Batch: ${batch.batchNo}`,
    notes: `Roasted coffee consumed in processing (${batch.method})...`,
  },
});
```

**However:** Recommend investigating whether processing stage is actually used in production before fixing. May need to deprecate entirely.

---

### 5.3 Fix Packaging Job Consumption

**File:** `backend/src/modules/packaging/packaging.service.ts`

**Method:** `complete()` Line 66-226

**Current Code:**
```typescript
const requiredWeight = job.totalWeightKg;
const newAvailable = roastedLot.availableWeightKg - requiredWeight;

await tx.inventoryLot.update({
  where: { id: roastedLot.id },
  data: { availableWeightKg: newAvailable },  // ❌ WRONG
});

await tx.inventoryLedger.create({
  data: {
    lotId: roastedLot.id,
    type: 'OUT',
    quantity: requiredWeight,
    balanceAfter: newAvailable,  // ❌ WRONG
    reference: `Packing Job: ${job.jobNo}`,
    notes: `Roasted coffee consumed in packaging...`,
  },
});
```

**Proposed Fix:**
```typescript
const requiredWeight = job.totalWeightKg;

// FIXED: Consume physical inventory
await tx.inventoryLot.update({
  where: { id: roastedLot.id },
  data: { 
    totalWeightKg: { decrement: requiredWeight },
    availableWeightKg: { decrement: requiredWeight },
    // Note: Packaging doesn't use reservations currently
  },
});

// Get updated balance
const updatedInput = await tx.inventoryLot.findUnique({ 
  where: { id: roastedLot.id },
  select: { totalWeightKg: true }
});

await tx.inventoryLedger.create({
  data: {
    lotId: roastedLot.id,
    type: 'OUT',
    quantity: requiredWeight,
    balanceAfter: updatedInput.totalWeightKg,  // ✅ Physical balance
    reference: `Packing Job: ${job.jobNo}`,
    notes: `Roasted coffee consumed in packaging. Package: ${job.package_sizes.name}, Quantity: ${job.quantity} units`,
  },
});
```

---

### 5.4 Implement Grinding Stage (Future Enhancement)

**Recommendation:** Defer to future phase after Phase 2 complete.

**Proposed Architecture:**
1. Create `GrindingBatch` model
2. Input: ROASTED lot
3. Output: GROUND lot (new type)
4. Track grind size
5. Expect 100% yield (no loss)
6. Alert on discrepancies

**Workflow:**
```
ROASTED → GRINDING → GROUND → PACKAGING → PACKED
```

---

### 5.5 Processing Stage Resolution

**Option A: Deprecate Processing (RECOMMENDED)**
- Investigation shows WASHED/NATURAL/HONEY are PRE-roasting methods
- Should be attributes of GREEN coffee, not post-roasting transformation
- Schema migration: Add `processingMethod` to `ReceivingRecord`
- Mark ProcessingBatch table as deprecated
- No new processing batches allowed

**Option B: Repurpose Processing for Grinding**
- Rename ProcessingBatch → GrindingBatch
- Change `method` enum to represent grind sizes
- Update relations and workflow
- Requires significant refactoring

**Option C: Keep Processing, Fix Consumption**
- Apply same consumption fix as roasting/packaging
- Accept architectural confusion
- Document as legacy

**Recommendation:** Choose Option A (deprecate) unless processing is actively used in production.

---

## 6. REQUIRED SCHEMA CHANGES

### None Required for Phase 2

All proposed fixes work within existing schema. No migrations needed.

**Future Enhancements (Post-Phase 2):**
- Add `processingMethod` to `ReceivingRecord` or GREEN `InventoryLot`
- Create `GrindingBatch` model
- Add `GROUND` inventory type
- Add `userId` to `InventoryLedger` for audit trail

---

## 7. RISKS TO EXISTING FUNCTIONALITY

### Risk #1: Negative Inventory from Double Deduction

**Issue:** If any code path deducts from `availableWeightKg` during consumption, it will conflict with reservation deduction.

**Mitigation:** 
- Phase 1 already fixed reservations
- Phase 2 will NOT touch `availableWeightKg` during consumption
- Add validation: `reservedWeightKg >= consumedQty`

### Risk #2: Existing Batches with Inflated Inventory

**Issue:** Historical batches already completed with wrong accounting. Inventory may be inflated.

**Mitigation:**
- Phase 2 fixes going forward
- Phase 3 will reconcile historical data
- Do not attempt retroactive corrections in Phase 2

### Risk #3: Processing Stage Unknown Usage

**Issue:** Don't know if processing is actively used in production.

**Mitigation:**
- Fix consumption regardless
- Mark as deprecated if unused
- Investigate usage before removal

### Risk #4: Packaging Material Tracking

**Issue:** Packaging materials tracked separately, may not have inventory lots.

**Mitigation:**
- Out of scope for Phase 2
- Document as future enhancement

---

## 8. PROPOSED TEST CASES

### Test Group A: Roasting Consumption

1. **Single Lot Roasting:**
   - GREEN lot: 500kg total, 300kg available, 200kg reserved
   - Complete batch consuming 200kg
   - Verify: total=300kg, available=300kg, reserved=0kg
   - Verify: Invariant maintained

2. **Multi-Lot Roasting:**
   - Lot 1: 200kg reserved
   - Lot 2: 100kg reserved
   - Complete batch consuming 300kg total
   - Verify both lots correctly consumed
   - Verify FIFO order respected

3. **Insufficient Reserved Inventory:**
   - Reserved 200kg, attempt to consume 250kg
   - Should reject with clear error
   - No partial consumption

4. **Duplicate Batch Completion:**
   - Complete batch once
   - Attempt to complete again
   - Should reject (status check)

5. **Ledger Balance Verification:**
   - After each consumption
   - `balanceAfter` must equal `totalWeightKg`
   - Sum of ledger movements must reconcile with lot balance

6. **Roasted Output Creation:**
   - Verify ROASTED lot created
   - Verify yield calculation
   - Verify source traceability

### Test Group B: Packaging Consumption

1. **Single Package Job:**
   - ROASTED lot: 100kg total and available
   - Complete packaging of 100kg
   - Verify: total=0kg, available=0kg
   - Verify PACKED lot created

2. **Partial Packaging:**
   - ROASTED lot: 200kg
   - Package 80kg
   - Verify: total=120kg, available=120kg
   - Verify: 80kg PACKED created

3. **Multiple Package Jobs from Same Lot:**
   - ROASTED lot: 300kg
   - Job 1: 100kg
   - Job 2: 150kg
   - Verify: total=50kg after both
   - Verify both PACKED lots created

4. **Insufficient Inventory:**
   - ROASTED lot: 50kg
   - Attempt to package 100kg
   - Should reject

5. **Package Material Tracking:**
   - Verify PackingMaterialUsage records created
   - Verify quantities match job

### Test Group C: Processing Consumption (If Applicable)

1. **Basic Processing:**
   - ROASTED lot: 200kg
   - Process 200kg
   - Verify: total=0kg
   - Verify PROCESSED lot created

2. **Processing Yield:**
   - Input: 100kg
   - Output: 96kg (expected 96% yield)
   - Verify yield calculation
   - No abnormal loss alert

3. **Abnormal Processing Loss:**
   - Input: 100kg
   - Output: 90kg (< 93% minimum)
   - Verify abnormal loss alert sent
   - Verify manager notification

### Test Group D: End-to-End Production

1. **Complete Production Flow:**
   ```
   1. Receive 1000kg GREEN
   2. Reserve 500kg for roasting
   3. Complete roasting (produce 430kg ROASTED @ 86% yield)
   4. Package 400kg (create PACKED)
   5. Deliver 100kg to customer
   ```
   
   Verify at each stage:
   - Invariant maintained
   - Ledger accurate
   - Source traceability preserved
   - No inventory leaks or inflation

2. **Multi-Lot Source Traceability:**
   - Use 3 GREEN lots in one roasting batch
   - Track through packaging and delivery
   - Verify all source lots identifiable

### Test Group E: Edge Cases

1. **Concurrent Batch Completion:**
   - Two users complete different batches from same GREEN lot
   - Verify no race condition
   - Verify both consume correctly

2. **Zero-Quantity Handling:**
   - Reject batches with 0kg input
   - Reject packaging with 0 units

3. **Floating Point Precision:**
   - Test with quantities like 33.333333kg
   - Verify rounding doesn't accumulate errors

4. **Transaction Rollback:**
   - Simulate failure during batch completion
   - Verify NO inventory changes persisted
   - Verify NO ledger entries created

---

## 9. IMPLEMENTATION SEQUENCE

### Phase 2A: Roasting Consumption Fix

1. Read and understand existing tests
2. Update `completeBatch()` in roasting.service.ts
3. Update existing unit tests
4. Add new consumption tests
5. Run all tests
6. Verify compilation
7. Commit changes

### Phase 2B: Packaging Consumption Fix

1. Update `complete()` in packaging.service.ts
2. Update/create unit tests
3. Run tests
4. Commit changes

### Phase 2C: Processing Investigation and Fix

1. Determine if processing is used in production
2. If used: fix consumption
3. If unused: document deprecation path
4. Update tests
5. Commit changes

### Phase 2D: Integration Testing

1. Set up isolated PostgreSQL (if available)
2. Run end-to-end production workflow
3. Verify inventory reconciliation
4. Verify ledger accuracy

### Phase 2E: Final Report

1. Compile all changes
2. Document before/after examples
3. List remaining limitations
4. Provide acceptance checklist

---

## 10. BLOCKERS AND DEPENDENCIES

### Blocker #1: PostgreSQL Integration Tests

**Issue:** Docker not installed on current workstation

**Impact:** Cannot run integration tests against real database

**Mitigation:** 
- Provide comprehensive unit tests with mocked transactions
- Document integration test requirements
- User can run integration tests separately

### Blocker #2: Processing Stage Business Validation

**Issue:** Unclear if processing is actively used

**Impact:** Don't know if fix is needed or deprecation is safe

**Mitigation:**
- Fix consumption regardless (defensive)
- Mark for business review
- Document both scenarios

### Blocker #3: Historical Data Reconciliation

**Issue:** Existing inventory may be inflated from previous operations

**Impact:** Reports may show incorrect balances

**Mitigation:**
- Phase 2 fixes going forward only
- Phase 3 will handle reconciliation
- Do not modify historical records in Phase 2

---

## 11. SUCCESS CRITERIA

Phase 2 is successful when:

1. ✅ Roasting batch completion consumes `totalWeightKg` and `reservedWeightKg`
2. ✅ Packaging job completion consumes `totalWeightKg` and `availableWeightKg`
3. ✅ Processing batch completion consumes correctly (if keeping processing)
4. ✅ Ledger `balanceAfter` reflects `totalWeightKg`, not `availableWeightKg`
5. ✅ Inventory invariant maintained: `total = available + reserved`
6. ✅ Source lot traceability preserved through all transformations
7. ✅ All unit tests pass
8. ✅ No regressions in Phase 1 functionality
9. ✅ Code compiles without errors
10. ✅ Comprehensive test coverage for all consumption operations

---

## 12. RECOMMENDATIONS

### Immediate (Phase 2):

1. ✅ Fix roasting consumption (CRITICAL)
2. ✅ Fix packaging consumption (CRITICAL)
3. ⚠️ Fix processing consumption (conditional)
4. ✅ Update ledger balance tracking
5. ✅ Add comprehensive tests

### Short-Term (Post-Phase 2):

1. Investigate processing stage actual usage
2. Implement grinding stage properly
3. Add packaging material inventory tracking
4. Add user tracking to inventory ledger

### Long-Term (Future Phases):

1. Product-aware orders (GREEN/ROASTED/GROUND)
2. Partial delivery support
3. Advanced yield analytics
4. Real-time inventory dashboard

---

## CONCLUSION

The investigation reveals systematic physical inventory consumption defects across all production transformations. While Phase 1 successfully fixed reservation accounting, physical inventory (`totalWeightKg`) is never decremented, causing permanent inflation.

The fixes are straightforward: consume from `totalWeightKg` and `reservedWeightKg` atomically during batch/job completion, leaving `availableWeightKg` untouched (already decremented at reservation).

Additional architectural issue identified: the "processing" stage implements green coffee processing methods (WASHED/NATURAL/HONEY) as a post-roasting transformation, which is incorrect. This requires business validation and potential deprecation or repurposing for grinding.

**Ready to proceed with implementation after approval of this investigation report.**

---

**Report Prepared By:** Kiro AI Development Environment  
**Date:** November 16, 2026  
**Status:** AWAITING APPROVAL TO PROCEED WITH IMPLEMENTATION
