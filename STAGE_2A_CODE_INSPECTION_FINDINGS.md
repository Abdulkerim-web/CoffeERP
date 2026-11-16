# STAGE 2A: CODE INSPECTION FINDINGS
## Actual Implementation Analysis

**Date:** January 16, 2027  
**Purpose:** Document actual codebase behavior before modifications

---

## 1. ORDER STRUCTURE (CONFIRMED)

### OrderLineItem Model
```prisma
model OrderLineItem {
  id             String       @id @default(uuid())
  orderId        String
  originId       String
  roastLevel     RoastLevel
  packageSizeId  String
  quantity       Int          // Number of packages
  weightKg       Float        // Total weight in kg
  unitPrice      Float        // Price per kg
  lineTotal      Float        // Computed: quantity * weightKg * unitPrice
  createdAt      DateTime     @default(now())
}
```

**Key Finding:** Uses BOTH `quantity` (packages) AND `weightKg` (total weight).

### Order Model
```prisma
model Order {
  id              String   @id @default(uuid())
  orderNo         String   @unique
  customerId      String
  status          OrderStatus @default(DRAFT)
  subtotal        Float    @default(0)
  taxAmount       Float    @default(0)
  totalAmount     Float    @default(0)  // Financial total
  
  // ❌ NO totalWeightKg field
  // ❌ NO deliveredWeightKg field
  // ❌ NO outstandingWeightKg field
  
  order_line_items       OrderLineItem[]
  delivery_records       DeliveryRecord?  // ONE-TO-ONE ⚠️
  inventory_reservations InventoryReservation[]
}
```

**Key Finding:** Order has NO weight tracking fields. Must aggregate from line items.

---

## 2. DELIVERY RECORD STRUCTURE (CONFIRMED)

```prisma
model DeliveryRecord {
  id            String   @id @default(uuid())
  deliveryNo    String   @unique
  orderId       String   @unique  // ⛔ BLOCKS MULTIPLE DELIVERIES
  driverId      String?
  status        DeliveryStatus @default(ASSIGNED)
  
  // ❌ NO quantityKg or weightKg field
  // ❌ NO line item relationship
  
  orders        Order    @relation(...)
}
```

**Critical Issues:**
1. `orderId @unique` prevents multiple deliveries
2. No quantity tracking whatsoever
3. No link to specific order line items

---

## 3. INVENTORY RESERVATION LOGIC (CRITICAL FINDING)

### Current Implementation (orders.service.ts line 159-210)

```typescript
private async reserveInventoryForOrder(order: any, tx: any) {
  for (const lineItem of order.order_line_items) {
    const requiredKg = lineItem.weightKg;
    
    const lots = await tx.inventoryLot.findMany({
      where: {
        originId: lineItem.originId,
        roastLevel: lineItem.roastLevel,
        type: 'PACKED',  // ← Reserves PACKED inventory
        isActive: true,
        availableWeightKg: { gt: 0 },  // ← Uses availableWeightKg
      },
      orderBy: { createdAt: 'asc' }, // FIFO
    });

    let remaining = requiredKg;
    const reservations: any[] = [];

    for (const lot of lots) {
      if (remaining <= 0) break;
      const reserveQty = Math.min(lot.availableWeightKg, remaining);
      
      reservations.push({
        lotId: lot.id,
        orderId: order.id,
        quantityKg: reserveQty,
        status: 'ACTIVE',
      });

      // ⚠️ DECREASES availableWeightKg when reserving
      await tx.inventoryLot.update({
        where: { id: lot.id },
        data: { availableWeightKg: { decrement: reserveQty } },
      });

      remaining -= reserveQty;
    }
    
    await tx.inventoryReservation.createMany({ data: reservations });
  }
}
```

**Key Finding:** Reservation DECREASES `availableWeightKg`, does NOT touch `reservedWeightKg`!

### Release Logic (orders.service.ts line 215-231)

```typescript
private async releaseInventoryReservations(orderId: string, tx: any) {
  const reservations = await tx.inventoryReservation.findMany({
    where: { orderId, status: 'ACTIVE' },
  });

  for (const reservation of reservations) {
    // ⚠️ INCREASES availableWeightKg when releasing
    await tx.inventoryLot.update({
      where: { id: reservation.lotId },
      data: { availableWeightKg: { increment: reservation.quantityKg } },
    });

    await tx.inventoryReservation.update({
      where: { id: reservation.id },
      data: { status: 'RELEASED' },
    });
  }
}
```

**Key Finding:** Release INCREASES `availableWeightKg`.

---

## 4. INVENTORY LOT FIELD USAGE (CRITICAL INCONSISTENCY)

### Schema
```prisma
model InventoryLot {
  totalWeightKg     Float  // Total physical inventory
  availableWeightKg Float  // Available for reservation
  reservedWeightKg  Float  @default(0)  // Reserved quantity
}
```

### Current Usage Analysis

**Orders Service:**
- When reserving: `availableWeightKg.decrement`
- When releasing: `availableWeightKg.increment`
- **Never touches `reservedWeightKg`**

**Delivery Service (Stage 1):**
- When consuming: `totalWeightKg.decrement` AND `reservedWeightKg.decrement`
- **Expects `reservedWeightKg` to be populated**

### THE PROBLEM

**Scenario:**
1. Order confirmed → reserves 100kg
   - `availableWeightKg`: 200 → 100 ✓
   - `reservedWeightKg`: 0 → 0 (unchanged!) ❌

2. Delivery completed → consumes 100kg
   - Tries to decrement `reservedWeightKg` from 0
   - **Results in negative reservedWeightKg!** ❌

### THE INVARIANT IS BROKEN

**Expected:**
```
totalWeightKg = availableWeightKg + reservedWeightKg
```

**Actual with current code:**
```
After reservation:
totalWeightKg = 200
availableWeightKg = 100 (decreased)
reservedWeightKg = 0 (unchanged)
INVARIANT: 200 ≠ 100 + 0 ❌
```

---

## 5. CORRECTED UNDERSTANDING

The system has TWO reservation mechanisms:

### Mechanism A: Order Reservations (Current)
- Decreases `availableWeightKg`
- Creates `InventoryReservation` record
- Does NOT populate `reservedWeightKg` field

### Mechanism B: Expected (For roasting jobs?)
- Should use `reservedWeightKg` field
- Maintains invariant: `total = available + reserved`

**Conclusion:** The `reservedWeightKg` field exists but is NOT used by order reservation logic!

---

## 6. STAGE 1 DELIVERY SERVICE ISSUE

### What Stage 1 Implemented
```typescript
// Assumes reservedWeightKg is populated
const newReservedWeight = lot.reservedWeightKg - reservation.quantityKg;

await tx.inventoryLot.update({
  where: { id: reservation.lotId },
  data: {
    totalWeightKg: newTotalWeight,
    reservedWeightKg: newReservedWeight,  // ← This will be negative!
  },
});
```

### The Disconnect

**Order service reserves:** `availableWeightKg` decreases  
**Delivery service expects:** `reservedWeightKg` to be populated  
**Result:** Stage 1 will fail or create negative `reservedWeightKg`

---

## 7. REQUIRED FIXES

### Fix #1: Orders Service Reservation Logic

**CURRENT (WRONG):**
```typescript
await tx.inventoryLot.update({
  where: { id: lot.id },
  data: { availableWeightKg: { decrement: reserveQty } },
});
```

**CORRECTED:**
```typescript
await tx.inventoryLot.update({
  where: { id: lot.id },
  data: {
    availableWeightKg: { decrement: reserveQty },
    reservedWeightKg: { increment: reserveQty },  // ✓ ADD THIS
  },
});
```

**Invariant maintained:** When reserving, `available↓` and `reserved↑` by same amount, `total` unchanged.

### Fix #2: Orders Service Release Logic

**CURRENT (INCOMPLETE):**
```typescript
await tx.inventoryLot.update({
  where: { id: reservation.lotId },
  data: { availableWeightKg: { increment: reservation.quantityKg } },
});
```

**CORRECTED:**
```typescript
await tx.inventoryLot.update({
  where: { id: reservation.lotId },
  data: {
    availableWeightKg: { increment: reservation.quantityKg },
    reservedWeightKg: { decrement: reservation.quantityKg },  // ✓ ADD THIS
  },
});
```

**Invariant maintained:** When releasing, `available↑` and `reserved↓` by same amount, `total` unchanged.

### Fix #3: Delivery Service (Already Correct)

Stage 1 implementation is correct - it just assumed orders service was populating `reservedWeightKg`.

```typescript
await tx.inventoryLot.update({
  where: { id: reservation.lotId },
  data: {
    totalWeightKg: newTotalWeight,      // ✓ Physical inventory decreases
    reservedWeightKg: newReservedWeight, // ✓ Reserved decreases
    // availableWeightKg unchanged (it was already not available)
  },
});
```

**Invariant maintained:** When consuming, `total↓` and `reserved↓`, `available` unchanged.

---

## 8. ORDER STATUS TRANSITIONS (CONFIRMED)

### Current Statuses (Prisma enum)
```prisma
enum OrderStatus {
  DRAFT
  CONFIRMED
  IN_PRODUCTION
  PACKED
  OUT_FOR_DELIVERY
  DELIVERED
  CANCELLED
  PAID
}
```

### Transition Logic (orders.service.ts line 128-147)
```typescript
const validTransitions: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: [CONFIRMED, CANCELLED],
  CONFIRMED: [IN_PRODUCTION, CANCELLED],
  IN_PRODUCTION: [PACKED],
  PACKED: [OUT_FOR_DELIVERY],
  OUT_FOR_DELIVERY: [DELIVERED],
  DELIVERED: [PAID],
  CANCELLED: [],
  PAID: [],
};
```

**Business Logic:**
- Reservation happens on: `DRAFT → CONFIRMED`
- Release happens on: Any → `CANCELLED`

**Required Addition:** `PARTIALLY_DELIVERED` status for partial deliveries

**Proposed Transitions:**
```typescript
PACKED: [OUT_FOR_DELIVERY],
OUT_FOR_DELIVERY: [DELIVERED, PARTIALLY_DELIVERED],
PARTIALLY_DELIVERED: [DELIVERED],  // After final delivery
```

---

## 9. QUANTITY UNITS CLARIFICATION

### Order Line Items Use:
1. **`quantity`** (Int) - Number of packages
2. **`weightKg`** (Float) - Total weight in kg

**Example:**
```
quantity: 10 packages
weightKg: 25.0 kg (10 packages × 2.5 kg per package)
```

### For Partial Delivery:
Must track BOTH in DeliveryLineItem:
- Number of packages delivered
- Total weight delivered

**Cannot use packages alone** - different package sizes exist.  
**Cannot use weight alone** - need to know package count for inventory management.

---

## 10. FEASIBILITY CHECK LOGIC

### Current Implementation (orders.service.ts line 112-123)

```typescript
async checkFeasibility(id: string) {
  const order = await this.findOne(id);
  const checks = await Promise.all(
    order.order_line_items.map(async (item: any) => {
      const lots = await this.prisma.inventoryLot.findMany({
        where: { 
          originId: item.originId, 
          roastLevel: item.roastLevel, 
          isActive: true, 
          type: 'ROASTED'  // ⚠️ Checks ROASTED, but reserves PACKED
        },
      });
      const available = lots.reduce((s, l) => s + l.availableWeightKg, 0);
      return { 
        origin: item.originId, 
        roastLevel: item.roastLevel, 
        required: item.weightKg, 
        available, 
        feasible: available >= item.weightKg 
      };
    }),
  );
}
```

**INCONSISTENCY FOUND:**
- Feasibility checks `type: 'ROASTED'`
- Reservation uses `type: 'PACKED'`

**This is Defect #8 from original audit!**

User clarified:
> "Orders can involve: Green coffee, Roasted whole beans, Ground coffee. Reservation and feasibility checks must follow the actual fulfillment path."

**Required:** Both feasibility and reservation should check the SAME inventory type based on product.

---

## 11. SCHEMA MODIFICATIONS REQUIRED

### Add to Order Model
```prisma
model Order {
  // ... existing fields
  
  totalWeightKg       Float?  // ✓ ADD: Sum of line item weights
  deliveredWeightKg   Float   @default(0)  // ✓ ADD: Cumulative delivered
  outstandingWeightKg Float?  // ✓ ADD: Remaining to deliver
}
```

**Note:** Make fields nullable initially for backward compatibility. Compute on migration.

### Modify DeliveryRecord Model
```prisma
model DeliveryRecord {
  id            String   @id @default(uuid())
  deliveryNo    String   @unique
  orderId       String   // ✓ REMOVE @unique constraint
  weightKg      Float    // ✓ ADD: Total delivered in this shipment
  
  // ... existing fields
  
  delivery_line_items DeliveryLineItem[]  // ✓ ADD relationship
}
```

### Create DeliveryLineItem Model (NEW)
```prisma
model DeliveryLineItem {
  id                String   @id @default(uuid())
  deliveryRecordId  String
  orderLineItemId   String
  quantity          Int      // Packages delivered
  weightKg          Float    // Weight delivered
  createdAt         DateTime @default(now())
  
  delivery_records  DeliveryRecord @relation(fields: [deliveryRecordId], references: [id], onDelete: Cascade)
  order_line_items  OrderLineItem  @relation(fields: [orderLineItemId], references: [id])
  
  @@map("delivery_line_items")
}
```

### Add to OrderLineItem Model
```prisma
model OrderLineItem {
  // ... existing fields
  
  delivery_line_items DeliveryLineItem[]  // ✓ ADD relationship
}
```

### Add to OrderStatus Enum
```prisma
enum OrderStatus {
  // ... existing statuses
  PARTIALLY_DELIVERED  // ✓ ADD: Between first and final delivery
}
```

---

## 12. IMPLEMENTATION PRIORITY ORDER

### Priority 1: Fix Existing Bugs (CRITICAL)
1. ✅ Fix orders.service.ts reservation to populate `reservedWeightKg`
2. ✅ Fix orders.service.ts release to depopulate `reservedWeightKg`
3. ✅ Fix feasibility check to match reservation inventory type

**These fixes are REQUIRED before Stage 1 delivery service can work!**

### Priority 2: Add Partial Delivery Support
1. Schema migration (Order fields, DeliveryLineItem, etc.)
2. Enhanced delivery.service.ts with quantity parameter
3. Proportional consumption algorithm
4. Order status transitions

### Priority 3: Testing
1. Unit tests for fixes
2. Integration tests for partial delivery
3. Concurrent delivery tests

---

## 13. MIGRATION DATA STRATEGY

### For Existing Orders
```sql
-- Calculate totalWeightKg from line items
UPDATE orders o
SET total_weight_kg = (
  SELECT COALESCE(SUM(weight_kg), 0)
  FROM order_line_items
  WHERE order_id = o.id
);

-- Set delivered/outstanding based on status
UPDATE orders
SET 
  delivered_weight_kg = CASE 
    WHEN status = 'DELIVERED' THEN total_weight_kg
    ELSE 0
  END,
  outstanding_weight_kg = CASE
    WHEN status = 'DELIVERED' THEN 0
    ELSE total_weight_kg
  END;
```

### For Existing DeliveryRecords
```sql
-- Set weightKg to order's total weight (assumption: full delivery)
UPDATE delivery_records dr
SET weight_kg = (
  SELECT o.total_weight_kg
  FROM orders o
  WHERE o.id = dr.order_id
);
```

**Note:** Historical delivery_line_items not created (acceptable data gap).

---

## 14. STAGE 2A IMPLEMENTATION STEPS

### Step 1: Fix Existing Reservation Bugs (orders.service.ts)
- Update `reserveInventoryForOrder()` to increment `reservedWeightKg`
- Update `releaseInventoryReservations()` to decrement `reservedWeightKg`
- Fix feasibility check inventory type
- Add unit tests

### Step 2: Create Prisma Schema Changes
- Add fields to Order model
- Add weightKg to DeliveryRecord
- Remove @unique from DeliveryRecord.orderId
- Create DeliveryLineItem model
- Add PARTIALLY_DELIVERED status
- Generate migration

### Step 3: Implement Enhanced Delivery Service
- Add `quantityKg` parameter to `complete()`
- Implement proportional consumption (FIFO)
- Update order aggregates
- Add validation
- Add order status logic

### Step 4: Create DTOs and Controllers
- CompleteDeliveryDto with weightKg
- DeliveryLineItemDto
- Update delivery controller

### Step 5: Unit Tests
- Test reservation with reservedWeightKg
- Test partial consumption
- Test order status transitions
- Test validation rules

### Step 6: Integration Tests (Requires PostgreSQL)
- Test 100kg → 40kg → 35kg → 25kg scenario
- Test concurrent deliveries
- Test rollback behavior

---

## STAGE 2A CONCLUSION

**Critical Finding:** Orders service reservation logic is incomplete. Stage 1 delivery service will fail because `reservedWeightKg` is never populated during reservation.

**Must Fix First:** Update orders.service.ts to maintain the inventory invariant:
```
totalWeightKg = availableWeightKg + reservedWeightKg
```

**Then Proceed:** With partial delivery schema and logic enhancements.

**Ready to implement** with complete understanding of actual codebase behavior.

---

**Document Control**
- **Created:** January 16, 2027
- **Status:** Complete - Ready for Implementation
- **Version:** 1.0
- **Author:** Kiro AI - Senior Full-Stack Architect
- **Next Action:** Fix orders.service.ts reservation bugs, then implement partial delivery
