# Flavor ERP — Integration Completion Action Plan

**Status**: 78/100 — Near Production-Ready  
**Timeline**: 2-3 weeks to full production readiness  
**Strategy**: Testing-first approach with focused gap closure

---

## SPRINT 1: Testing & Critical Verification (Week 1)

### Goal: Establish confidence through automated testing

### Day 1-2: E2E Test Infrastructure Setup

**Tasks**:
1. Set up test database (Supabase test instance or local PostgreSQL)
2. Create test data fixtures (suppliers, customers, users, warehouses)
3. Configure Jest e2e test environment
4. Create helper utilities (auth tokens, test user creation, cleanup)

**Deliverable**: Working e2e test infrastructure

---

### Day 3-4: Core Workflow E2E Tests

**Priority 1: Procurement Chain** (HIGHEST VALUE)
```typescript
describe('Procurement to Inventory Chain', () => {
  it('should complete full procurement cycle', async () => {
    // 1. Manager creates purchase request
    const pr = await createPurchaseRequest(manager, {
      supplierId, originId, quantityKg: 1000, estimatedPricePerKg: 150
    });
    expect(pr.status).toBe('PENDING');
    
    // 2. Supplier accepts request
    const accepted = await supplierAcceptRequest(supplier, pr.id);
    expect(accepted.supplierStatus).toBe('ACCEPTED');
    
    // 3. Manager approves and creates PO
    const po = await managerCreatePO(manager, pr.id);
    expect(po.orderNo).toMatch(/^PO-/);
    
    // 4. Receive goods
    const grn = await createReceiving({
      purchaseOrderId: po.id, supplierId, 
      numberOfBags: 20, grossWeightKg: 1200, tare: 20
    });
    expect(grn.status).toBe('HOLDING');
    expect(grn.netWeightKg).toBe(1180);
    
    // 5. QC inspection
    const inspection = await createQCInspection(qcOfficer, grn.id, {
      primaryDefects: 2, secondaryDefects: 5,
      moisturePercent: 11.5, colorRating: 4, smellRating: 5
    });
    
    // 6. QC passes inspection
    await passInspection(qcOfficer, inspection.id);
    const updatedGRN = await getReceivingRecord(grn.id);
    expect(updatedGRN.status).toBe('AWAITING_ACCEPTANCE');
    
    // 7. Storekeeper confirms acceptance
    const lot = await storekeeperConfirm(storekeeper, grn.id, warehouseId);
    expect(lot.type).toBe('GREEN');
    expect(lot.totalWeightKg).toBe(1180);
    expect(lot.availableWeightKg).toBe(1180);
    
    // 8. Verify supplier payable created
    const payable = await getSupplierPayable({ receivingRecordId: grn.id });
    expect(payable).toBeDefined();
    expect(payable.totalAmount).toBe(1180 * 150); // quantity × price
    expect(payable.status).toBe('UNPAID');
    
    // 9. Verify inventory ledger
    const ledger = await getInventoryLedger(lot.id);
    expect(ledger.length).toBe(1);
    expect(ledger[0].type).toBe('IN');
    expect(ledger[0].quantity).toBe(1180);
  });
});
```

**Priority 2: Production Chain**
```typescript
describe('Roasting Production', () => {
  it('should complete roasting with accurate metrics', async () => {
    // 1. Create roasting job with allocation
    const job = await createRoastingJob(roaster, {
      originId, roastLevel: 'MEDIUM', targetWeightKg: 500,
      lots: [{ lotId: greenLot.id, quantityKg: 500 }]
    });
    expect(job.status).toBe('SCHEDULED');
    
    // 2. Verify green coffee reserved
    const updatedGreen = await getInventoryLot(greenLot.id);
    expect(updatedGreen.availableWeightKg).toBe(greenLot.availableWeightKg - 500);
    expect(updatedGreen.reservedWeightKg).toBe(500);
    
    // 3. Start roasting batch
    const batch = await startRoastingBatch(roaster, job.id, {
      greenInputKg: 500, temperature: 220, durationMinutes: 15
    });
    expect(batch.status).toBe('IN_PROGRESS');
    
    // 4. Complete batch
    const completed = await completeRoastingBatch(roaster, batch.id, {
      roastedOutputKg: 430, warehouseId
    });
    expect(completed.success).toBe(true);
    expect(completed.yieldPercent).toBeCloseTo(86, 1);
    expect(completed.roastLossKg).toBeCloseTo(70, 1);
    
    // 5. Verify green coffee consumed
    const greenAfter = await getInventoryLot(greenLot.id);
    expect(greenAfter.totalWeightKg).toBe(greenLot.totalWeightKg - 500);
    expect(greenAfter.reservedWeightKg).toBe(0);
    
    // 6. Verify roasted lot created
    const roastedLot = await getInventoryLot(completed.outputLot.id);
    expect(roastedLot.type).toBe('ROASTED');
    expect(roastedLot.totalWeightKg).toBe(430);
    expect(roastedLot.availableWeightKg).toBe(430);
    expect(roastedLot.roastLevel).toBe('MEDIUM');
    
    // 7. Verify ledger entries
    const greenLedger = await getInventoryLedger(greenLot.id);
    const outEntry = greenLedger.find(e => e.type === 'OUT');
    expect(outEntry.quantity).toBe(500);
    
    const roastedLedger = await getInventoryLedger(roastedLot.id);
    expect(roastedLedger[0].type).toBe('IN');
    expect(roastedLedger[0].quantity).toBe(430);
  });
});
```

**Priority 3: Order Fulfillment**
```typescript
describe('Order to Delivery Chain', () => {
  it('should complete order fulfillment with correct inventory consumption', async () => {
    // 1. Create order
    const order = await createOrder(salesRep, {
      customerId, lineItems: [
        { originId, roastLevel: 'MEDIUM', packageSizeId, 
          quantity: 10, unitPrice: 500 }
      ]
    });
    expect(order.status).toBe('DRAFT');
    
    // 2. Submit for approval
    const submitted = await submitForApproval(salesRep, order.id);
    expect(submitted.status).toBe('PENDING_APPROVAL');
    
    // 3. Manager approves (creates reservations)
    const approved = await approveOrder(manager, order.id);
    expect(approved.status).toBe('APPROVED');
    
    // 4. Verify reservation created
    const reservations = await getInventoryReservations({ orderId: order.id });
    expect(reservations.length).toBeGreaterThan(0);
    expect(reservations[0].status).toBe('ACTIVE');
    
    // 5. Verify inventory reserved
    const lot = await getInventoryLot(finishedGoodsLot.id);
    expect(lot.reservedWeightKg).toBeGreaterThan(0);
    
    // 6. Create delivery
    const delivery = await createDelivery(manager, {
      orderId: order.id, driverId, vehicleNo: 'ET-123'
    });
    
    // 7. Dispatch delivery
    const dispatched = await dispatchDelivery(driver, delivery.id);
    expect(dispatched.status).toBe('OUT_FOR_DELIVERY');
    
    // 8. Complete delivery
    const completed = await completeDelivery(driver, delivery.id);
    expect(completed.status).toBe('DELIVERED');
    
    // 9. Verify inventory consumed
    const lotAfter = await getInventoryLot(finishedGoodsLot.id);
    expect(lotAfter.totalWeightKg).toBe(lot.totalWeightKg - reservations[0].quantityKg);
    expect(lotAfter.reservedWeightKg).toBe(lot.reservedWeightKg - reservations[0].quantityKg);
    
    // 10. Verify reservation consumed
    const resAfter = await getInventoryReservations({ orderId: order.id });
    expect(resAfter[0].status).toBe('CONSUMED');
    
    // 11. Verify customer receivable created
    const receivable = await getCustomerReceivable({ orderId: order.id });
    expect(receivable).toBeDefined();
    expect(receivable.invoiceNo).toMatch(/^INV-/);
    expect(receivable.status).toBe('UNPAID');
    expect(receivable.totalAmount).toBe(order.totalAmount);
  });
});
```

**Deliverable**: 3 critical e2e test suites passing

---

### Day 5: Authorization Testing

**Task**: Create authorization boundary tests
```typescript
describe('Authorization Boundaries', () => {
  it('should prevent QC inspection by non-QC officer', async () => {
    await expect(
      createQCInspection(salesRep, grnId, inspectionData)
    ).rejects.toThrow('403');
  });
  
  it('should prevent storekeeper confirmation by non-storekeeper', async () => {
    await expect(
      storekeeperConfirm(roaster, grnId, warehouseId)
    ).rejects.toThrow('403');
  });
  
  it('should prevent cross-supplier access to purchase requests', async () => {
    await expect(
      supplierGetRequest(supplierB, supplierAPurchaseRequestId)
    ).rejects.toThrow('403');
  });
  
  it('should prevent sales rep accessing other rep customers', async () => {
    const orders = await getOrders(salesRepA);
    expect(orders.every(o => o.createdById === salesRepA.id)).toBe(true);
  });
});
```

**Deliverable**: Authorization test suite with 10+ test cases

---

## SPRINT 2: Verification & Gap Closure (Week 2)

### Goal: Verify unverified workflows and close critical gaps

### Day 1: Payment Workflow Inspection

**Tasks**:
1. Inspect `payments.service.ts` or `customer-payments.service.ts`
2. Inspect `supplier-payments.service.ts`
3. Verify bank account balance updates
4. Document payment recording logic
5. Add payment workflow to e2e tests

**Test Case**:
```typescript
describe('Payment Workflows', () => {
  it('should record customer payment and update receivable', async () => {
    // Create payment
    const payment = await recordCustomerPayment(accountant, {
      customerId, receivableId, amount: 5000, method: 'BANK_TRANSFER'
    });
    
    // Verify receivable updated
    const receivable = await getCustomerReceivable(receivableId);
    expect(receivable.paidAmount).toBe(5000);
    expect(receivable.balance).toBe(receivable.totalAmount - 5000);
    
    // Verify bank account credited
    const bankAccount = await getBankAccount(bankAccountId);
    expect(bankAccount.balance).toHaveIncreased();
    
    // Verify bank transaction created
    const bankTx = await getBankTransaction({ reference: payment.paymentNo });
    expect(bankTx.type).toBe('DEPOSIT');
  });
});
```

---

### Day 2-3: Grinding & Packaging Completion

**Tasks**:
1. Read `grinding.service.ts` completion method (expected at offset 300+)
2. Read `packaging.service.ts` completion method (expected at offset 300+)
3. Verify similar atomic pattern to roasting
4. Add completion tests to e2e suite

**Expected Pattern** (verify):
```typescript
// Grinding completion
- Atomic status claim
- FIFO consumption of roasted lots
- Deduct totalWeightKg and reservedWeightKg
- Create ledger OUT entries for roasted
- Create ground coffee lot
- Create ledger IN entry for ground
- Link outputLot to job
```

---

### Day 4: Delivery Edge Cases

**Tasks**:
1. Implement POD photo upload endpoint
2. Implement failed delivery workflow
3. Add delivery verification workflow
4. Test edge cases

**Implementation**:
```typescript
// POD Upload
@Post(':id/pod-upload')
@UseInterceptors(FileInterceptor('photo'))
async uploadPOD(
  @Param('id') id: string,
  @UploadedFile() file: Express.Multer.File
) {
  const url = await this.uploadToStorage(file);
  return this.deliveryService.updatePOD(id, url);
}

// Failed Delivery
async failDelivery(id: string, reason: string) {
  return this.prisma.$transaction(async (tx) => {
    // Update delivery status
    await tx.deliveryRecord.update({
      where: { id },
      data: { status: 'FAILED', failedAt: new Date(), failureReason: reason }
    });
    
    // Update order status back to APPROVED
    const delivery = await tx.deliveryRecord.findUnique({ where: { id } });
    await tx.order.update({
      where: { id: delivery.orderId },
      data: { status: 'APPROVED' }
    });
    
    // Keep reservations active (don't release)
    // Allow reassignment to new delivery
  });
}
```

---

### Day 5: Order Approval Workflow

**Tasks**:
1. Inspect order approval implementation
2. Verify reservation creation logic
3. Add approval tests

**Test**:
```typescript
describe('Order Approval', () => {
  it('should create inventory reservations on approval', async () => {
    const order = await createOrder(salesRep, orderData);
    
    // Before approval: no reservations
    let reservations = await getReservations({ orderId: order.id });
    expect(reservations.length).toBe(0);
    
    // Approve order
    await approveOrder(manager, order.id);
    
    // After approval: reservations created
    reservations = await getReservations({ orderId: order.id });
    expect(reservations.length).toBeGreaterThan(0);
    expect(reservations[0].status).toBe('ACTIVE');
  });
});
```

---

## SPRINT 3: Polish & Production Prep (Week 3)

### Goal: Final hardening and deployment readiness

### Day 1-2: Concurrency & Load Testing

**Tasks**:
1. Test concurrent inventory reservations
2. Test multiple simultaneous deliveries
3. Test batch completion race conditions
4. Verify no duplicate consumption

**Load Test Script**:
```typescript
describe('Concurrency Tests', () => {
  it('should handle concurrent reservations without over-allocation', async () => {
    // Create lot with 1000kg available
    const lot = await createInventoryLot({ availableWeightKg: 1000 });
    
    // Attempt 10 concurrent reservations of 150kg each
    // Total: 1500kg (exceeds available)
    const promises = Array(10).fill(null).map((_, i) => 
      createRoastingJob(roaster, {
        originId, targetWeightKg: 150,
        lots: [{ lotId: lot.id, quantityKg: 150 }]
      })
    );
    
    const results = await Promise.allSettled(promises);
    
    // Expect some to succeed, some to fail
    const succeeded = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    
    expect(succeeded).toBeLessThanOrEqual(6); // Max 900kg / 150kg = 6 jobs
    expect(failed).toBeGreaterThan(0);
    
    // Verify lot integrity
    const finalLot = await getInventoryLot(lot.id);
    expect(finalLot.totalWeightKg).toBe(finalLot.availableWeightKg + finalLot.reservedWeightKg);
  });
});
```

---

### Day 3: Inventory Reconciliation

**Task**: Implement periodic inventory health check

```typescript
// inventory-reconciliation.service.ts
@Injectable()
export class InventoryReconciliationService {
  @Cron('0 2 * * *') // Daily at 2 AM
  async reconcileInventory() {
    // Check invariant: total = available + reserved
    const violatingLots = await this.prisma.$queryRaw`
      SELECT id, lotNo, totalWeightKg, availableWeightKg, reservedWeightKg
      FROM inventory_lots
      WHERE ABS(totalWeightKg - (availableWeightKg + reservedWeightKg)) > 0.01
    `;
    
    if (violatingLots.length > 0) {
      await this.notifyManagers('Inventory Anomaly Detected', violatingLots);
    }
    
    // Check ledger consistency
    const ledgerDiscrepancies = await this.prisma.$queryRaw`
      WITH lot_balances AS (
        SELECT lotId, 
               SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END) AS ledger_balance
        FROM inventory_ledger 
        GROUP BY lotId
      )
      SELECT l.lotNo, l.totalWeightKg, lb.ledger_balance
      FROM inventory_lots l
      JOIN lot_balances lb ON l.id = lb.lotId
      WHERE ABS(l.totalWeightKg - lb.ledger_balance) > 0.01
    `;
    
    if (ledgerDiscrepancies.length > 0) {
      await this.notifyManagers('Ledger Discrepancy Detected', ledgerDiscrepancies);
    }
  }
}
```

---

### Day 4: Database Migrations

**Task**: Initialize Prisma migrations

```bash
cd backend
npx prisma migrate dev --name init
npx prisma migrate dev --name add_grinding_packing_tables
npx prisma migrate dev --name add_supplier_evaluation

# Generate migration history
git add prisma/migrations
git commit -m "feat: Add database migrations for deployment tracking"
```

---

### Day 5: Deployment Prep

**Tasks**:
1. Update environment variables documentation
2. Create deployment checklist
3. Create operational runbook
4. Final security review
5. Performance benchmarking

**Deployment Checklist**:
```markdown
## Pre-Deployment Checklist

### Environment
- [ ] Database connection string configured
- [ ] JWT secrets changed from defaults
- [ ] Encryption key set (32+ characters)
- [ ] SMTP settings configured
- [ ] Supabase credentials verified
- [ ] NODE_ENV=production

### Database
- [ ] Migrations applied
- [ ] Seed data loaded (if needed)
- [ ] Backup strategy configured
- [ ] Connection pooling enabled

### Security
- [ ] All admin users have MFA enabled
- [ ] Rate limiting configured
- [ ] CORS settings verified
- [ ] SSL/TLS certificates installed
- [ ] Audit logging enabled

### Testing
- [ ] E2E test suite: 100% pass rate
- [ ] Load tests completed
- [ ] Authorization tests pass
- [ ] Concurrency tests pass

### Monitoring
- [ ] Error tracking configured
- [ ] Performance monitoring enabled
- [ ] Inventory reconciliation scheduled
- [ ] Alert rules configured

### Documentation
- [ ] API documentation updated
- [ ] User guides completed
- [ ] Operational runbook reviewed
- [ ] Training completed
```

---

## SUCCESS CRITERIA

### Sprint 1
- ✅ E2E test suite with 20+ test cases
- ✅ Core workflows: 100% test pass rate
- ✅ Authorization tests: All passing

### Sprint 2
- ✅ Payment workflows verified and tested
- ✅ Grinding/packaging completion verified
- ✅ Delivery edge cases implemented
- ✅ Order approval workflow tested

### Sprint 3
- ✅ Concurrency tests passing
- ✅ Load tests completed (10+ concurrent users)
- ✅ Inventory reconciliation deployed
- ✅ Database migrations created
- ✅ Deployment checklist completed

---

## FINAL DELIVERABLES

1. **E2E Test Suite**: 30+ test cases, 100% pass rate
2. **Updated Audit Report**: All gaps closed or documented
3. **Deployment Package**: Migrations, config, checklist
4. **Operational Runbook**: Monitoring, alerts, troubleshooting
5. **Training Materials**: User guides by role
6. **Production Sign-Off**: Management approval

---

## RISK MITIGATION

### If Tests Reveal Critical Issues
- **Day 1-2**: Prioritize test infrastructure over test writing
- **Day 3-5**: Focus on highest-value tests first
- **Week 2**: Extend if critical defects found
- **Communication**: Daily standups with findings

### If Timeline Slips
- **Priority**: Core workflows must be tested (procurement, roasting, delivery)
- **Nice-to-have**: Edge cases can be phase 2
- **Minimum**: Procurement + roasting + delivery + 1 payment test

---

## TEAM ASSIGNMENTS

### Backend Lead
- Payment workflow inspection
- Grinding/packaging completion verification
- Inventory reconciliation implementation

### QA Lead
- E2E test infrastructure
- Core workflow test development
- Authorization test suite

### DevOps
- Test database setup
- CI/CD integration for tests
- Migration strategy
- Deployment preparation

### Full Stack Developer
- POD upload implementation
- Failed delivery workflow
- Delivery edge cases
- Frontend integration updates

---

## DAILY STANDUP FORMAT

**What was completed**:
- Test cases written/passing
- Code inspections completed
- Gaps closed

**What's blocking**:
- Test failures and root cause
- Unclear requirements
- Technical issues

**Next 24 hours**:
- Planned test coverage
- Code to inspect
- Features to implement

---

## DEFINITION OF DONE

**Testing Complete**:
- E2E test suite: 100% pass rate
- Authorization tests: All boundaries verified
- Concurrency tests: No race conditions
- Load tests: 10+ concurrent users successful

**Gaps Closed**:
- Payment workflows: Inspected and tested
- Grinding/packaging: Completion verified
- Delivery edge cases: Implemented and tested
- Order approval: Reservation logic verified

**Production Ready**:
- Deployment checklist: 100% complete
- Database migrations: Created and tested
- Monitoring: Configured and tested
- Documentation: Reviewed and approved

---

**Timeline**: 2-3 weeks  
**Confidence**: HIGH (based on current code quality)  
**Risk Level**: LOW (testing will reveal remaining issues)  
**Strategy**: Testing-first with focused gap closure

---

**Action Plan Generated**: 2026-11-23  
**Review Date**: End of each sprint  
**Success Metric**: Production deployment approval
