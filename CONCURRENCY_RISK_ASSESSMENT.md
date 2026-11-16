# CONCURRENCY RISK ASSESSMENT: INVENTORY CONSUMPTION

**Date:** Phase 2C Investigation  
**Scope:** Roasting and Packaging inventory consumption operations  
**Status:** MEDIUM RISK - Mitigation recommended for Phase 3

---

## EXECUTIVE SUMMARY

Current roasting and packaging inventory consumption uses **pre-check validation + atomic decrement** within transactions. This provides partial protection but is vulnerable to **time-of-check-time-of-use (TOCTOU) race conditions** when concurrent operations attempt to consume the same inventory.

**Risk Level:** MEDIUM  
**Production Impact:** LOW (unlikely with current usage patterns)  
**Mitigation Priority:** Phase 3  

---

## CURRENT IMPLEMENTATION

### Packaging Service Pattern (Phase 2B)

```typescript
// 1. PRE-CHECK: Verify sufficient inventory
if (roastedLot.totalWeightKg < requiredWeight) {
  throw new BadRequestException(`Insufficient roasted coffee...`);
}

if (roastedLot.availableWeightKg < requiredWeight) {
  throw new BadRequestException(`Insufficient available roasted coffee...`);
}

// 2. ATOMIC UPDATE: Within transaction
await tx.inventoryLot.update({
  where: { id: roastedLot.id },
  data: { 
    totalWeightKg: { decrement: requiredWeight },      // Atomic
    availableWeightKg: { decrement: requiredWeight },  // Atomic
  },
});
```

### Roasting Service Pattern (Phase 2A)

```typescript
// Similar pattern: pre-check + atomic decrement
if (totalWeightKg < requiredWeight) {
  throw new BadRequestException(`Insufficient physical inventory...`);
}

if (reservedWeightKg < requiredWeight) {
  throw new BadRequestException(`Insufficient reserved inventory...`);
}

await tx.inventoryLot.update({
  where: { id: lot.id },
  data: {
    totalWeightKg: { decrement: consumedWeight },
    reservedWeightKg: { decrement: consumedWeight },
  },
});
```

---

## PROTECTION MECHANISMS PRESENT

### ✅ What Works

1. **Atomic Decrement Operations**
   - Prisma `{ decrement: value }` translates to `field = field - value`
   - Database executes as single atomic operation
   - No lost updates within single decrement

2. **Transaction Isolation**
   - All operations wrapped in `prisma.$transaction()`
   - Maintains consistency across inventory + ledger updates
   - Rollback on failure

3. **Duplicate Completion Protection**
   - Roasting: `status === 'COMPLETED'` check
   - Packaging: `status === 'COMPLETED'` check
   - Prevents same job from consuming twice

---

## VULNERABILITIES IDENTIFIED

### ❌ Time-of-Check-Time-of-Use (TOCTOU) Race Condition

**Scenario: Two Concurrent Packaging Completions**

| Time | Thread A (Job 1) | Thread B (Job 2) | Inventory State |
|------|------------------|------------------|-----------------|
| T0 | - | - | available: 100kg |
| T1 | Read: available=100kg | - | available: 100kg |
| T2 | Check: 80kg < 100kg ✓ | Read: available=100kg | available: 100kg |
| T3 | Check: 80kg < 100kg ✓ | Check: 60kg < 100kg ✓ | available: 100kg |
| T4 | Update: decrement 80kg | - | available: 20kg |
| T5 | - | Update: decrement 60kg | available: **-40kg** ❌ |

**Result:** Negative inventory (overselling)

### Root Cause

Pre-checks read current value **outside the critical section** where decrements occur. Between check and update, another transaction can modify the same row.

---

## DATABASE-LEVEL SAFEGUARDS

### ❌ NOT CURRENTLY IMPLEMENTED

1. **No CHECK Constraints**
   ```sql
   -- NOT present:
   ALTER TABLE inventory_lots 
   ADD CONSTRAINT check_available_non_negative 
   CHECK (availableWeightKg >= 0);
   
   ALTER TABLE inventory_lots
   ADD CONSTRAINT check_reserved_non_negative
   CHECK (reservedWeightKg >= 0);
   ```

2. **No Row-Level Locking**
   ```sql
   -- NOT used:
   SELECT * FROM inventory_lots 
   WHERE id = $1 
   FOR UPDATE;  -- Pessimistic lock
   ```

3. **No Conditional Updates**
   ```typescript
   // NOT used:
   const result = await tx.inventoryLot.updateMany({
     where: {
       id: lot.id,
       availableWeightKg: { gte: requiredWeight },  // Condition in WHERE
     },
     data: {
       availableWeightKg: { decrement: requiredWeight },
     },
   });
   
   if (result.count === 0) {
     throw new Error('Insufficient inventory or concurrent modification');
   }
   ```

---

## RISK ASSESSMENT

### Likelihood: LOW

**Factors Reducing Risk:**
1. **Single-user operations:** Roasting and packaging typically done by one operator at a time
2. **Job-based workflow:** Jobs processed sequentially, not concurrently
3. **UI prevents concurrent access:** Only one completion modal open at a time
4. **Current usage patterns:** Production staff complete jobs one at a time

### Impact: MEDIUM

**If race condition occurs:**
1. Negative inventory (data integrity violation)
2. Incorrect ledger balances
3. Overselling of inventory
4. Financial audit trail corrupted
5. Requires manual correction

### Overall Risk: MEDIUM

**Unlikely to occur** with current usage patterns, but **significant impact** if it does.

---

## RECOMMENDED MITIGATIONS

### Option A: Conditional Atomic Updates (RECOMMENDED)

**Implement in Phase 3 - Lowest Risk, High Confidence**

```typescript
// Packaging service
const updateResult = await tx.inventoryLot.updateMany({
  where: {
    id: roastedLot.id,
    totalWeightKg: { gte: requiredWeight },         // Guard condition
    availableWeightKg: { gte: requiredWeight },     // Guard condition
  },
  data: {
    totalWeightKg: { decrement: requiredWeight },
    availableWeightKg: { decrement: requiredWeight },
  },
});

if (updateResult.count === 0) {
  // Either lot not found OR insufficient inventory
  // Re-read to determine which
  const currentLot = await tx.inventoryLot.findUnique({
    where: { id: roastedLot.id },
    select: { totalWeightKg: true, availableWeightKg: true },
  });
  
  if (!currentLot) {
    throw new NotFoundException('Inventory lot not found');
  }
  
  throw new BadRequestException(
    `Insufficient inventory. Required: ${requiredWeight} kg. ` +
    `Available: ${currentLot.availableWeightKg} kg. ` +
    `Another operation may have consumed this inventory concurrently.`
  );
}
```

**Benefits:**
- ✅ Atomic check-and-update in database
- ✅ No race condition possible
- ✅ Clear error messages
- ✅ No schema changes required
- ✅ Works with existing Prisma

**Drawbacks:**
- Requires re-read on failure to provide detailed error
- Slightly more complex error handling

---

### Option B: Database CHECK Constraints

**Implement in Phase 3 - Additional Safety Layer**

```sql
-- Migration: Add CHECK constraints
ALTER TABLE inventory_lots 
ADD CONSTRAINT check_available_non_negative 
CHECK (availableWeightKg >= 0);

ALTER TABLE inventory_lots
ADD CONSTRAINT check_reserved_non_negative
CHECK (reservedWeightKg >= 0);

ALTER TABLE inventory_lots
ADD CONSTRAINT check_total_equals_sum
CHECK (totalWeightKg = availableWeightKg + reservedWeightKg);
```

**Benefits:**
- ✅ Database-level enforcement
- ✅ Cannot be bypassed by application code
- ✅ Catches errors even if guards fail

**Drawbacks:**
- ❌ Requires schema migration
- ❌ Constraint violations are generic errors
- ❌ Doesn't prevent race (just catches result)

---

### Option C: Row-Level Locking (NOT RECOMMENDED)

**Pessimistic locking with SELECT FOR UPDATE**

```typescript
// Lock the row before checking
const lot = await tx.$queryRaw`
  SELECT * FROM inventory_lots 
  WHERE id = ${roastedLot.id} 
  FOR UPDATE
`;

// Now safe to check and update
if (lot.availableWeightKg < requiredWeight) {
  throw new BadRequestException('Insufficient inventory');
}

await tx.inventoryLot.update({...});
```

**Benefits:**
- ✅ Guarantees no concurrent modifications
- ✅ Traditional RDBMS concurrency control

**Drawbacks:**
- ❌ Requires raw SQL (Prisma doesn't support FOR UPDATE)
- ❌ Can cause lock contention and deadlocks
- ❌ Reduces throughput
- ❌ Overkill for current usage patterns

---

## IMPLEMENTATION RECOMMENDATION

### Phase 3 Mitigation Plan

**Priority 1: Conditional Atomic Updates (Option A)**
- Implement in roasting.service.ts `completeBatch()`
- Implement in packaging.service.ts `complete()`
- Add comprehensive error messages
- Test with concurrent completion attempts

**Priority 2: Database CHECK Constraints (Option B)**
- Create migration for CHECK constraints
- Test constraint enforcement
- Update error handling for constraint violations

**Priority 3: Monitoring & Alerts**
- Log whenever updateResult.count === 0 (concurrent modification detected)
- Alert on negative inventory (should never happen with Option A)
- Track frequency of concurrency conflicts

---

## TESTING STRATEGY

### Unit Tests (Mocked)

Current tests already mock concurrent scenarios. No changes needed.

### Integration Tests (Real Database)

```typescript
describe('Concurrent Inventory Consumption', () => {
  it('should handle two simultaneous packaging completions', async () => {
    // Setup: Roasted lot with 100kg available
    const lot = await createRoastedLot({ availableWeightKg: 100 });
    
    // Create two jobs: 60kg + 60kg = 120kg (exceeds available)
    const job1 = await createPackingJob({ roastedLotId: lot.id, totalWeightKg: 60 });
    const job2 = await createPackingJob({ roastedLotId: lot.id, totalWeightKg: 60 });
    
    // Execute concurrently
    const results = await Promise.allSettled([
      packagingService.complete(job1.id, { warehouseId: 'wh1' }),
      packagingService.complete(job2.id, { warehouseId: 'wh1' }),
    ]);
    
    // Verify: One succeeds, one fails with insufficient inventory
    expect(results.filter(r => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter(r => r.status === 'rejected').length).toBe(1);
    
    // Verify: Inventory never goes negative
    const finalLot = await prisma.inventoryLot.findUnique({ where: { id: lot.id } });
    expect(finalLot.availableWeightKg).toBeGreaterThanOrEqual(0);
    expect(finalLot.totalWeightKg).toBeGreaterThanOrEqual(0);
  });
});
```

---

## CONCLUSION

**Current State:**  
Partial protection via atomic decrements and transactions. Vulnerable to TOCTOU race conditions.

**Risk Level:**  
MEDIUM - Unlikely with current usage, but significant impact if occurs.

**Recommended Action:**  
Implement conditional atomic updates (Option A) in Phase 3. Add CHECK constraints (Option B) as additional safety layer.

**Timeline:**  
- Phase 2: Document risk, no immediate action required
- Phase 3: Implement Option A + Option B
- Ongoing: Monitor for concurrency conflicts

**Status:**  
ASSESSED - No immediate production risk, mitigation planned for Phase 3.

---

**Document Version:** 1.0  
**Last Updated:** Phase 2C Investigation  
**Next Review:** Phase 3 Planning
