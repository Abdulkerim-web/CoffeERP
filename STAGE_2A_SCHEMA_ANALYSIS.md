# STAGE 2A: SCHEMA ANALYSIS & ARCHITECTURE REVIEW
## Order and Delivery Structure Investigation

**Date:** January 16, 2027  
**Phase:** Stage 2a - Pre-Migration Analysis  
**Purpose:** Understand existing architecture before schema modifications

---

## 1. CURRENT ORDER ARCHITECTURE

### Order Model (Simplified)
```prisma
model Order {
  id                String                 @id @default(uuid())
  orderNo           String                 @unique
  customerId        String
  status            OrderStatus            @default(DRAFT)
  subtotal          Float                  @default(0)
  taxAmount         Float                  @default(0)
  totalAmount       Float                  @default(0)
  
  // Relationships
  order_line_items       OrderLineItem[]
  delivery_records       DeliveryRecord?      // ⚠️ ONE-TO-ONE (problematic)
  inventory_reservations InventoryReservation[]
  customers              Customer             @relation(...)
}
```

**Key Finding:** `delivery_records DeliveryRecord?` is **ONE-TO-ONE** relationship.

### OrderLineItem Model
```prisma
model OrderLineItem {
  id             String       @id @default(uuid())
  orderId        String
  originId       String
  roastLevel     RoastLevel
  packageSizeId  String
  quantity       Int          // Number of packages
  weightKg       Float        // Total weight for this line
  unitPrice      Float
  lineTotal      Float
  
  orders         Order        @relation(...)
  coffee_origins CoffeeOrigin @relation(...)
  package_sizes  PackageSize  @relation(...)
}
```

**Key Finding:** Orders have **multiple line items**, each with specific:
- Origin
- Roast level
- Package size
- Quantity (packages)
- Weight (kg)

### DeliveryRecord Model (Current)
```prisma
model DeliveryRecord {
  id                                         String         @id @default(uuid())
  deliveryNo                                 String         @unique
  orderId                                    String         @unique  // ⛔ PROBLEM!
  driverId                                   String?
  verifiedById                               String?
  vehicleNo                                  String?
  status                                     DeliveryStatus @default(ASSIGNED)
  scheduledDate                              DateTime?
  pickedUpAt                                 DateTime?
  deliveredAt                                DateTime?
  failedAt                                   DateTime?
  failureReason                              String?
  deliveryAddress                            String?
  recipientName                              String?
  podPhotoUrl                                String?
  verifiedAt                                 DateTime?
  notes                                      String?
  createdAt                                  DateTime       @default(now())
  updatedAt                                  DateTime       @updatedAt
  
  // ❌ NO QUANTITY FIELD
  
  orders                                     Order          @relation(...)
  users_delivery_records_driverIdTousers     User?          @relation(...)
  users_delivery_records_verifiedByIdTousers User?          @relation(...)
}
```

**Critical Issues:**
1. ❌ `orderId @unique` - Can only have ONE delivery per order
2. ❌ No `quantityKg` or similar field - Cannot track what was delivered
3. ❌ No relationship to specific order line items
4. ⚠️ Relationship is `Order → DeliveryRecord?` (optional, singular)

### OrderStatus Enum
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

**Missing:** `PARTIALLY_DELIVERED` status

### DeliveryStatus Enum
```prisma
enum DeliveryStatus {
  ASSIGNED
  PICKED_UP
  OUT_FOR_DELIVERY
  DELIVERED
  FAILED
}
```

**Status:** Adequate for delivery-level tracking

---

## 2. INVENTORY RESERVATION ARCHITECTURE

### InventoryReservation Model
```prisma
model InventoryReservation {
  id             String       @id @default(uuid())
  lotId          String
  orderId        String       // Links to Order
  quantityKg     Float        // Reserved amount
  status         String       @default("ACTIVE")
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt
  
  inventory_lots InventoryLot @relation(...)
  orders         Order        @relation(...)
}
```

**Key Finding:** Reservations link to **Order**, not individual line items.

**Implication:** System reserves inventory at order level, not line-item level.

---

## 3. ARCHITECTURAL ANALYSIS

### Current Design Pattern

**Order Structure:**
```
Order (100kg total)
├── OrderLineItem 1: 50kg Yirgacheffe Light
├── OrderLineItem 2: 30kg Guji Medium
└── OrderLineItem 3: 20kg Harar Dark
```

**Reservation Structure:**
```
InventoryReservation (links to Order)
├── Lot A: 30kg (Yirgacheffe Light)
├── Lot B: 20kg (Yirgacheffe Light)
├── Lot C: 30kg (Guji Medium)
└── Lot D: 20kg (Harar Dark)
```

**Delivery Structure (BROKEN):**
```
DeliveryRecord (ONE per order) ❌
└── orderId @unique ← BLOCKS PARTIAL DELIVERY
```

### Levels of Tracking

The system has THREE levels:

1. **Order Level** - Overall order totals
2. **Line Item Level** - Per-product quantities
3. **Reservation Level** - Per-lot allocations

**Question:** At which level should partial delivery be tracked?

---

## 4. PARTIAL DELIVERY ARCHITECTURE OPTIONS

### Option A: Order-Level Tracking (SIMPLE)

**Schema Changes:**
```prisma
model Order {
  totalWeightKg            Float   // Sum of all line items
  deliveredWeightKg        Float   @default(0)  // ✓ ADD
  outstandingWeightKg      Float   // Calculated or stored
}

model DeliveryRecord {
  orderId      String   // ✓ REMOVE @unique
  quantityKg   Float    // ✓ ADD delivered amount
}
```

**Pros:**
- Simple to implement
- Matches current reservation model (order-level)
- Easy to reconcile

**Cons:**
- Cannot track which specific line items were delivered
- Cannot support partial delivery of individual products
- Example: If order has 2 products, can't deliver just one

**Verdict:** ⚠️ **TOO SIMPLE** - Doesn't support line-item partial delivery

---

### Option B: Line-Item-Level Tracking (RECOMMENDED)

**Schema Changes:**
```prisma
model OrderLineItem {
  id                    String  @id @default(uuid())
  orderId               String
  originId              String
  roastLevel            RoastLevel
  packageSizeId         String
  quantity              Int     // Ordered packages
  weightKg              Float   // Ordered weight
  deliveredQuantity     Int     @default(0)  // ✓ ADD
  deliveredWeightKg     Float   @default(0)  // ✓ ADD
  outstandingQuantity   Int     // Calculated
  outstandingWeightKg   Float   // Calculated
  
  delivery_line_items   DeliveryLineItem[]  // ✓ ADD relationship
}

model DeliveryRecord {
  orderId             String  // ✓ REMOVE @unique
  // Keep order-level fields
  
  delivery_line_items DeliveryLineItem[]  // ✓ ADD
}

model DeliveryLineItem {  // ✓ NEW MODEL
  id                String  @id @default(uuid())
  deliveryRecordId  String
  orderLineItemId   String
  quantity          Int     // Delivered packages
  weightKg          Float   // Delivered weight
  
  delivery_records  DeliveryRecord @relation(...)
  order_line_items  OrderLineItem  @relation(...)
}
```

**Pros:**
- Precise tracking of what was delivered
- Supports partial delivery of individual products
- Example: Deliver Yirgacheffe but not Guji
- Maintains traceability

**Cons:**
- More complex schema
- More complex logic
- Need to aggregate to order level

**Verdict:** ✅ **RECOMMENDED** - Full traceability and flexibility

---

### Option C: Hybrid Approach (PRAGMATIC)

**Schema Changes:**
```prisma
model Order {
  totalWeightKg       Float
  deliveredWeightKg   Float   @default(0)  // ✓ ADD aggregate
}

model DeliveryRecord {
  orderId    String   // ✓ REMOVE @unique
  weightKg   Float    // ✓ ADD delivered amount (order-level)
  
  delivery_line_items DeliveryLineItem[]  // ✓ ADD for detail
}

model DeliveryLineItem {  // ✓ NEW MODEL
  id                String  @id @default(uuid())
  deliveryRecordId  String
  orderLineItemId   String
  quantity          Int     // Delivered packages
  weightKg          Float   // Delivered weight
  
  delivery_records  DeliveryRecord @relation(...)
  order_line_items  OrderLineItem  @relation(...)
}

// OrderLineItem aggregates calculated from DeliveryLineItem
```

**Pros:**
- Line-item tracking for detail
- Order-level aggregates for quick queries
- Best of both worlds

**Cons:**
- Must maintain consistency between aggregates and details
- Potential for drift if not properly transactional

**Verdict:** ✅ **BEST BALANCE** - Detail + Performance

---

## 5. RECOMMENDED APPROACH

**Choice:** **Option C (Hybrid)**

### Rationale

1. **Business Requirement:** Need to track partial deliveries
2. **Existing Architecture:** Orders have line items, but reservations are order-level
3. **Traceability:** Need to know which products were delivered
4. **Performance:** Aggregate fields avoid complex joins for dashboards
5. **Consistency:** Aggregates computed transactionally from details

### Implementation Strategy

1. **Add aggregate fields to Order**
   - Store cumulative delivered weight
   - Calculate outstanding weight

2. **Remove unique constraint on DeliveryRecord.orderId**
   - Allow multiple deliveries per order

3. **Add delivered weight to DeliveryRecord**
   - Track order-level delivery amount

4. **Create DeliveryLineItem model**
   - Track which specific products were delivered
   - Link to OrderLineItem for traceability

5. **Maintain consistency**
   - All updates in single transaction
   - Compute order aggregates from delivery details
   - Validate delivery totals against order totals

---

## 6. SCHEMA MIGRATION PLAN

### Migration 1: Add Partial Delivery Support

**Changes:**
```sql
-- 1. Add aggregate fields to orders table
ALTER TABLE orders 
  ADD COLUMN total_weight_kg DECIMAL(10,2),
  ADD COLUMN delivered_weight_kg DECIMAL(10,2) DEFAULT 0,
  ADD COLUMN outstanding_weight_kg DECIMAL(10,2);

-- 2. Add PARTIALLY_DELIVERED status
ALTER TYPE "OrderStatus" ADD VALUE 'PARTIALLY_DELIVERED';

-- 3. Remove unique constraint from delivery_records
ALTER TABLE delivery_records 
  DROP CONSTRAINT IF EXISTS delivery_records_orderId_key;

-- 4. Add weight tracking to delivery_records
ALTER TABLE delivery_records 
  ADD COLUMN weight_kg DECIMAL(10,2);

-- 5. Create delivery_line_items table
CREATE TABLE delivery_line_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  delivery_record_id UUID NOT NULL REFERENCES delivery_records(id) ON DELETE CASCADE,
  order_line_item_id UUID NOT NULL REFERENCES order_line_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL,
  weight_kg DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT delivery_line_items_delivery_record_id_fkey 
    FOREIGN KEY (delivery_record_id) REFERENCES delivery_records(id),
  CONSTRAINT delivery_line_items_order_line_item_id_fkey 
    FOREIGN KEY (order_line_item_id) REFERENCES order_line_items(id)
);

CREATE INDEX idx_delivery_line_items_delivery_record_id 
  ON delivery_line_items(delivery_record_id);
CREATE INDEX idx_delivery_line_items_order_line_item_id 
  ON delivery_line_items(order_line_item_id);

-- 6. Populate order total_weight_kg from existing line items
UPDATE orders o
SET total_weight_kg = (
  SELECT COALESCE(SUM(weight_kg), 0)
  FROM order_line_items
  WHERE order_id = o.id
),
outstanding_weight_kg = (
  SELECT COALESCE(SUM(weight_kg), 0)
  FROM order_line_items
  WHERE order_id = o.id
);

-- 7. For existing deliveries, mark order as fully delivered
UPDATE orders
SET delivered_weight_kg = total_weight_kg,
    outstanding_weight_kg = 0
WHERE status = 'DELIVERED';
```

### Data Migration Strategy

**For Existing Records:**
1. Calculate `total_weight_kg` from sum of `order_line_items.weightKg`
2. If order status is `DELIVERED`, set `delivered_weight_kg = total_weight_kg`
3. Otherwise, set `delivered_weight_kg = 0`
4. Set `outstanding_weight_kg = total_weight_kg - delivered_weight_kg`

**For Existing DeliveryRecords:**
- Populate `weight_kg` from order's `total_weight_kg` if status is DELIVERED
- No delivery_line_items needed for historical data (acceptable gap)

---

## 7. INVENTORY CONSUMPTION ALGORITHM

### Current (Broken for Partial)
```typescript
// Consumes ALL active reservations
for (const reservation of reservations) {
  consumeEntireReservation(reservation);
}
```

### Required (Partial Support)
```typescript
async function consumePartialDelivery(
  orderId: string,
  deliveryWeightKg: number,
  tx: PrismaTransaction
) {
  // 1. Get active reservations (FIFO order)
  const reservations = await tx.inventoryReservation.findMany({
    where: { orderId, status: 'ACTIVE' },
    include: { inventory_lots: true },
    orderBy: { createdAt: 'asc' }, // FIFO
  });
  
  let remainingToConsume = deliveryWeightKg;
  
  // 2. Consume from reservations in FIFO order
  for (const reservation of reservations) {
    if (remainingToConsume <= 0) break;
    
    const consumeFromThis = Math.min(
      remainingToConsume,
      reservation.quantityKg
    );
    
    // 3. Deduct from physical inventory
    await deductInventory(reservation.lotId, consumeFromThis, tx);
    
    // 4. Update or close reservation
    if (consumeFromThis >= reservation.quantityKg) {
      // Fully consumed
      await tx.inventoryReservation.update({
        where: { id: reservation.id },
        data: { status: 'CONSUMED' },
      });
    } else {
      // Partially consumed
      await tx.inventoryReservation.update({
        where: { id: reservation.id },
        data: {
          quantityKg: reservation.quantityKg - consumeFromThis,
          // Optionally track consumed amount in new field
        },
      });
    }
    
    // 5. Create ledger entry
    await createLedgerEntry(reservation.lotId, consumeFromThis, tx);
    
    remainingToConsume -= consumeFromThis;
  }
  
  if (remainingToConsume > 0) {
    throw new Error(
      `Insufficient reserved inventory. ` +
      `Requested: ${deliveryWeightKg}kg, ` +
      `Available: ${deliveryWeightKg - remainingToConsume}kg`
    );
  }
}
```

---

## 8. ORDER STATUS TRANSITION LOGIC

### Current (Binary)
```typescript
if (deliveryCompleted) {
  order.status = 'DELIVERED';
}
```

### Required (Multi-State)
```typescript
function calculateOrderStatus(
  totalWeightKg: number,
  deliveredWeightKg: number,
  outstandingWeightKg: number
): OrderStatus {
  if (outstandingWeightKg === 0) {
    return 'DELIVERED';
  }
  if (deliveredWeightKg > 0 && outstandingWeightKg > 0) {
    return 'PARTIALLY_DELIVERED';
  }
  // ... other status logic
  return currentStatus;
}

// After delivery
const newDeliveredTotal = order.deliveredWeightKg + deliveryWeightKg;
const newOutstanding = order.totalWeightKg - newDeliveredTotal;

await tx.order.update({
  where: { id: orderId },
  data: {
    deliveredWeightKg: newDeliveredTotal,
    outstandingWeightKg: newOutstanding,
    status: calculateOrderStatus(
      order.totalWeightKg,
      newDeliveredTotal,
      newOutstanding
    ),
  },
});
```

---

## 9. VALIDATION RULES

### Pre-Delivery Validation
```typescript
// 1. Order must be eligible for delivery
if (!['PACKED', 'OUT_FOR_DELIVERY', 'PARTIALLY_DELIVERED'].includes(order.status)) {
  throw new Error('Order not ready for delivery');
}

// 2. Delivery quantity must be positive
if (deliveryWeightKg <= 0) {
  throw new Error('Delivery quantity must be positive');
}

// 3. Cannot deliver more than outstanding
if (deliveryWeightKg > order.outstandingWeightKg) {
  throw new Error(
    `Cannot deliver ${deliveryWeightKg}kg. ` +
    `Outstanding: ${order.outstandingWeightKg}kg`
  );
}

// 4. Must have sufficient reserved inventory
const totalReserved = sumReservations(orderId);
if (deliveryWeightKg > totalReserved) {
  throw new Error('Insufficient reserved inventory');
}
```

---

## 10. RECONCILIATION LOGIC

### Invariants to Maintain
```typescript
// Order level
order.totalWeightKg === sum(orderLineItems.weightKg)
order.deliveredWeightKg === sum(deliveryLineItems.weightKg)
order.outstandingWeightKg === order.totalWeightKg - order.deliveredWeightKg

// Delivery level
deliveryRecord.weightKg === sum(deliveryLineItems.weightKg)

// Physical inventory
sum(inventoryLedger WHERE type='IN') - sum(WHERE type='OUT') 
  === sum(inventoryLot.totalWeightKg)
```

### Reconciliation Query
```sql
-- Verify order delivered quantities
SELECT 
  o.id,
  o.order_no,
  o.total_weight_kg,
  o.delivered_weight_kg AS stored_delivered,
  COALESCE(SUM(dli.weight_kg), 0) AS calculated_delivered,
  o.outstanding_weight_kg AS stored_outstanding,
  o.total_weight_kg - COALESCE(SUM(dli.weight_kg), 0) AS calculated_outstanding
FROM orders o
LEFT JOIN delivery_records dr ON dr.order_id = o.id
LEFT JOIN delivery_line_items dli ON dli.delivery_record_id = dr.id
GROUP BY o.id
HAVING 
  o.delivered_weight_kg != COALESCE(SUM(dli.weight_kg), 0)
  OR o.outstanding_weight_kg != (o.total_weight_kg - COALESCE(SUM(dli.weight_kg), 0));
```

---

## 11. STAGE 2A DECISION

### Chosen Architecture: **Hybrid (Option C)**

**Implementation Order:**
1. ✅ Schema analysis complete (this document)
2. ⏳ Create Prisma schema changes
3. ⏳ Generate and test migration
4. ⏳ Implement enhanced delivery logic
5. ⏳ Add validation and reconciliation
6. ⏳ Create integration tests

### Next Steps

1. **Update Prisma Schema**
   - Add fields to Order model
   - Add weightKg to DeliveryRecord
   - Remove @unique from DeliveryRecord.orderId
   - Create DeliveryLineItem model
   - Add PARTIALLY_DELIVERED to OrderStatus enum

2. **Generate Migration**
   - `npx prisma migrate dev --name add_partial_delivery_support`
   - Test in isolated Docker database

3. **Implement Logic**
   - Enhance delivery.service.ts
   - Add proportional consumption
   - Add order status logic
   - Add validation

4. **Test Thoroughly**
   - Unit tests for logic
   - Integration tests for scenarios
   - Verify invariants

---

## STAGE 2A CONCLUSION

**Architecture Decision Made:** Hybrid approach with line-item detail and order-level aggregates.

**Ready to Proceed:**
- ✅ Schema analysis complete
- ✅ Migration plan documented
- ✅ Logic requirements clear
- ✅ Validation rules defined
- ✅ Reconciliation strategy established

**Next Action:** Create Prisma schema modifications and generate migration.

---

**Document Control**
- **Created:** January 16, 2027
- **Status:** Complete
- **Version:** 1.0
- **Author:** Kiro AI - Database Architect
- **Next:** Prisma Schema Modification
