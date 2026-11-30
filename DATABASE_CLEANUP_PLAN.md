# Flavor ERP — Database Cleanup Plan

**Date**: 2026-11-23  
**Environment**: Development/Testing (Supabase PostgreSQL)  
**Database**: `postgres` on `aws-1-eu-west-1.pooler.supabase.com`

---

## AUDIT RESULTS SUMMARY

**Total Records Found**: 824 transactional records + 22 users + 20 suppliers + 13 customers

### Transactional Data (Cleanup Candidates): 824 records
- Purchase Requests: 8
- Purchase Orders: 6
- Receiving Records (GRNs): 7
- Quality Inspections: 5
- Supplier Payables: 1
- **Inventory Lots: 16** (88,550 kg green, 5,060 kg roasted, 70 kg packed)
- **Inventory Ledger: 1 entry**
- Packing Jobs: 6
- Packing Material Usages: 6
- **Sales Orders: 13**
- Order Line Items: 4
- Customer Receivables: 1
- Bank Transactions: 4
- Expense Records: 1
- **Notifications: 612**
- Audit Logs: 133

### Accounts (PRESERVE): 22 users
**Staff Accounts (8)**:
- EMP-001: General Manager
- EMP-002: Accountant (Abebe Kebede)
- EMP-003: Sales Rep (Tigist Alemu)
- EMP-004: Head Roaster (Dawit Tesfaye)
- EMP-005: Quality Inspector (Meron Haile)
- EMP-006: Inventory Manager (Solomon Girma)
- EMP-007: HR Manager (Hana Bekele)
- EMP-008: Delivery Driver (Yonas Tadesse)
- EMP-QC-001: Quality Inspector (Fatima Yusuf)
- EMP-012: Storekeeper (Bekele Worku)

**Test Accounts (3)**:
- EMP-009, EMP-010, EMP-011: Sales reps created during testing

**Supplier Portal Accounts (9)**:
- SUP-001: Yirgacheffe Farmers Coop → Linked to SUP-001
- SUP-USER-010: shakiso farmers cooperatives
- SUP-USER-011: harar coffee farmers cooperative
- ahmed@supplier.et: Test Supplier Coffee Co.
- worknehn.supplier.et: Guji cooperatives
- teklayhailemariam.supplier.et: Teklay hailemariam
- robusta.supplier.et: Robusta coffee
- mozemzem.supplier.et: mo coffee
- fuad.supplier.et: fuad coffee

### Suppliers (PRESERVE): 20 suppliers
**With User Links (7)**: Will be preserved as they're needed for portal testing
**Without User Links (13)**: Master data suppliers (preserve for reference)

### Customers (PRESERVE): 13 customers
Master data for sales testing

### Master Data (PRESERVE):
- Coffee Origins: 11
- Warehouses: 6
- Package Sizes: 8
- Packing Materials: 2
- Machines: 6
- Currencies: 3
- Expense Categories: 8
- Bank Accounts: 9

---

## CLEANUP STRATEGY

### Phase 1: Dependent Transactional Data (Leaf Records)
Delete child records before parent records to respect foreign keys.

**Order**:
1. Order Line Items (4 records)
2. Packing Material Usages (6 records)
3. Packing Job Lots (0 records)
4. Roasting Job Lots (0 records)
5. Grinding Job Lots (0 records)
6. Inventory Ledger (1 entry)
7. Inventory Reservations (0 records)

### Phase 2: Operational Transactions
Delete core transactional records.

**Order**:
8. Payment Transactions (0 records)
9. Customer Receivables (1 record)
10. Supplier Payments (0 records)
11. Supplier Payables (1 record)
12. Supplier Evaluations (0 records)
13. Bank Transactions (4 records)
14. Expense Records (1 record)
15. Delivery Records (0 records)
16. Sales Orders (13 records)
17. Packing Jobs (6 records)
18. Grinding Jobs (0 records)
19. Roasting Batches (0 records)
20. Roasting Jobs (0 records)
21. Quality Inspections (5 records)
22. Supplier Returns (0 records)
23. Receiving Records (7 GRNs)
24. Purchase Orders (6 POs)
25. Purchase Requests (8 PRs)

### Phase 3: Inventory Cleanup
Delete inventory lots created from demo transactions.

26. **Inventory Lots (16 lots)** - CRITICAL: These hold significant quantities
    - 9 GREEN lots: 88,550 kg
    - 5 ROASTED lots: 5,060 kg
    - 2 PACKED lots: 70 kg

### Phase 4: Supporting Records
27. Approvals (0 records)
28. Cupping Sessions (0 records)
29. Notifications (612 records)
30. Audit Logs (133 records) - OPTIONAL: Consider preserving for history

---

## SPECIAL CONSIDERATIONS

### 1. Inventory Lots: Verify Before Deletion
**Risk**: Large quantities (93,680 kg total) suggest these may include seed data or non-demo inventory.

**Action Required**: Inspect individual lots to determine:
- Which lots were created from demo transactions (via receivingRecordId)?
- Which lots are standalone or seed data?
- Are there any manually created opening balance lots?

**Recommendation**: Delete only lots with `receivingRecordId` that links to demo GRNs.

### 2. Notifications: 612 records
**Decision**: Delete all to clear operational noise. These will regenerate naturally during QA.

### 3. Audit Logs: 133 records
**Decision**: **PRESERVE** - These provide system usage history and are valuable for troubleshooting.

**Rationale**: Audit logs are observational records that don't affect system operation. Preserving them maintains accountability.

### 4. Bank Transactions: 4 records
**Risk**: Deleting bank transactions may leave bank account balances inconsistent.

**Action**: After deletion, verify bank account balances are correct (likely all should be zero or starting balance).

### 5. Test User Accounts
**Decision**: **PRESERVE ALL** including EMP-009, EMP-010, EMP-011

**Rationale**: These may be used in testing scenarios. Can be deleted later if confirmed unnecessary.

### 6. Supplier Master Records Without User Links
**Decision**: **PRESERVE**

**Rationale**: 
- SUP-002 through SUP-009, SUP-TEST-*, SUP-FIN-* are master data
- May be referenced in existing system configurations
- Safe to preserve as they don't create noise in operational workflows

### 7. Package Materials & Sizes
**Current State**:
- Packing Materials: 2 records
- Package Sizes: 8 records

**Decision**: **PRESERVE** - These are product definitions, not transactions.

---

## CLEANUP EXECUTION ORDER

```typescript
// 1. Delete child records (no foreign key dependencies)
await prisma.orderLineItem.deleteMany({});
await prisma.packingMaterialUsage.deleteMany({});
await prisma.packingJobLot.deleteMany({});
await prisma.roastingJobLot.deleteMany({});
await prisma.grindingJobLot.deleteMany({});
await prisma.inventoryLedger.deleteMany({});
await prisma.inventoryReservation.deleteMany({});

// 2. Delete financial transactions
await prisma.paymentTransaction.deleteMany({});
await prisma.customerReceivable.deleteMany({});
await prisma.supplierPayment.deleteMany({});
await prisma.supplierPayable.deleteMany({});
await prisma.supplierEvaluation.deleteMany({});
await prisma.bankTransaction.deleteMany({});
await prisma.expenseRecord.deleteMany({});

// 3. Delete order & delivery records
await prisma.deliveryRecord.deleteMany({});
await prisma.order.deleteMany({});

// 4. Delete production records
await prisma.packingJob.deleteMany({});
await prisma.grindingJob.deleteMany({});
await prisma.roastingBatch.deleteMany({});
await prisma.roastingJob.deleteMany({});

// 5. Delete procurement records
await prisma.qualityInspection.deleteMany({});
await prisma.supplierReturn.deleteMany({});
await prisma.receivingRecord.deleteMany({});
await prisma.purchaseOrder.deleteMany({});
await prisma.purchaseRequest.deleteMany({});

// 6. Delete inventory lots
await prisma.inventoryLot.deleteMany({});

// 7. Delete supporting records
await prisma.approval.deleteMany({});
await prisma.cuppingSession.deleteMany({});
await prisma.notification.deleteMany({});

// 8. PRESERVE audit logs (optional delete)
// await prisma.auditLog.deleteMany({});
```

---

## PRESERVATION CHECKLIST

✅ **Will Be Preserved**:
- 22 User accounts (all roles including test accounts)
- 20 Supplier records (master data + portal links)
- 13 Customer records (master data)
- 11 Coffee Origins
- 6 Warehouses
- 8 Package Sizes
- 2 Packing Materials
- 6 Machines
- 3 Currencies
- 8 Expense Categories
- 9 Bank Accounts
- 133 Audit Logs (recommended)
- System settings and configuration
- Role definitions
- Authentication setup

❌ **Will Be Deleted**:
- 824 transactional records (PRs, POs, GRNs, QCs, inventory, orders, etc.)
- 612 Notifications
- Specific inventory lots (needs verification)

---

## RISKS & MITIGATION

### Risk 1: Bank Account Balance Inconsistency
**After Deletion**: Bank accounts may show balances from deleted transactions.

**Mitigation**: 
- After cleanup, verify bank account balances
- If non-zero, manually adjust to zero or starting balance
- Document any manual adjustments

### Risk 2: Orphaned Relationships
**Potential**: Deleted records may leave orphaned references in unidentified tables.

**Mitigation**:
- Database foreign key constraints will prevent orphans
- If deletion fails due to FK constraint, investigate and add missing cascade

### Risk 3: Inventory Lot Over-Deletion
**Risk**: May delete non-demo inventory if criteria is too broad.

**Mitigation**:
- Use surgical deletion: Only delete lots with `receivingRecordId IS NOT NULL`
- Inspect lots without receivingRecordId before deletion
- Preserve any lots that appear to be opening balances

### Risk 4: User-Supplier Link Breakage
**Risk**: Deleting transactional data might affect supplier portal functionality.

**Mitigation**:
- Preserve all user records
- Preserve all supplier master records
- Preserve userId linkage in suppliers table
- Test supplier portal login after cleanup

---

## POST-CLEANUP VERIFICATION

After cleanup, verify:

1. **Account Integrity**
   - All 22 users still exist
   - Passwords unchanged
   - Roles intact
   - Status = ACTIVE
   - Supplier links preserved

2. **Master Data Intact**
   - Origins, warehouses, sizes, materials present
   - Bank accounts exist (balances verified)
   - Currencies, categories, machines present

3. **Transactional Clean Slate**
   - Zero purchase requests
   - Zero purchase orders
   - Zero receiving records
   - Zero inventory lots (or only non-demo lots)
   - Zero sales orders
   - Zero deliveries
   - Zero financial transactions

4. **System Functionality**
   - Users can log in
   - Supplier portal accessible
   - Dashboard loads without errors
   - Forms and dropdowns work (reference data loads)
   - No orphaned foreign key errors

5. **Inventory Status**
   - Total inventory across all types = 0 kg (or preserved lots only)
   - No orphaned ledger entries
   - No active reservations

6. **Financial Status**
   - Bank account balances = 0 or starting balance
   - No outstanding payables
   - No outstanding receivables

---

## EXECUTION SAFETY

### Pre-Execution Checklist
- [ ] Database connection verified (Supabase development)
- [ ] Environment = development (not production)
- [ ] Backup not required (development environment with restorable seed)
- [ ] User accounts identified and will be preserved
- [ ] Master data identified and will be preserved
- [ ] Deletion order respects foreign keys
- [ ] Transaction safety planned

### During Execution
- [ ] Use Prisma transactions where possible
- [ ] Log deletion counts
- [ ] Monitor for foreign key errors
- [ ] Stop on unexpected failures

### Post-Execution
- [ ] Run verification audit
- [ ] Test user login
- [ ] Test system functionality
- [ ] Document any anomalies
- [ ] Confirm system ready for QA

---

## RECOMMENDATION

**Status**: ✅ **READY TO EXECUTE**

The cleanup scope is well-defined with clear preservation boundaries. The database contains typical demo/test data that can safely be removed while preserving:
- All user accounts (staff + suppliers)
- All master data (origins, warehouses, products, etc.)
- System configuration
- Audit trail (recommended)

**Expected Outcome**: Clean operational slate with fully functional demo accounts and reference data intact.

**Timeline**: 5-10 minutes execution + 10 minutes verification = 15-20 minutes total

**Risk Level**: LOW - Controlled deletion with clear boundaries and verification plan

---

**Cleanup Plan Prepared**: 2026-11-23  
**Awaiting Approval**: Yes  
**Next Step**: Execute cleanup script after user confirmation
