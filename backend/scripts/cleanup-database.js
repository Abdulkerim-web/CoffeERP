"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function cleanupDatabase() {
    const stats = {
        deleted: {},
        preserved: {},
        errors: []
    };
    console.log('🧹 Starting Controlled Database Cleanup...\n');
    try {
        // ============================================================
        // PHASE 1: DELETE TRANSACTIONAL DATA (Foreign Key Safe Order)
        // ============================================================
        console.log('📋 PHASE 1: Deleting Transactional Data\n');
        // 1. Notifications (no dependencies)
        console.log('  → Deleting notifications...');
        const deletedNotifications = await prisma.notification.deleteMany({});
        stats.deleted['notifications'] = deletedNotifications.count;
        console.log(`    ✓ Deleted ${deletedNotifications.count} notifications\n`);
        // 2. Packing Material Usages
        console.log('  → Deleting packing material usages...');
        const deletedPackingMaterialUsages = await prisma.packingMaterialUsage.deleteMany({});
        stats.deleted['packing_material_usages'] = deletedPackingMaterialUsages.count;
        console.log(`    ✓ Deleted ${deletedPackingMaterialUsages.count} packing material usages\n`);
        // 3. Packing Job Lots
        console.log('  → Deleting packing job lots...');
        const deletedPackingJobLots = await prisma.packingJobLot.deleteMany({});
        stats.deleted['packing_job_lots'] = deletedPackingJobLots.count;
        console.log(`    ✓ Deleted ${deletedPackingJobLots.count} packing job lots\n`);
        // 4. Packing Jobs
        console.log('  → Deleting packing jobs...');
        const deletedPackingJobs = await prisma.packingJob.deleteMany({});
        stats.deleted['packing_jobs'] = deletedPackingJobs.count;
        console.log(`    ✓ Deleted ${deletedPackingJobs.count} packing jobs\n`);
        // 5. Delivery Records
        console.log('  → Deleting delivery records...');
        const deletedDeliveryRecords = await prisma.deliveryRecord.deleteMany({});
        stats.deleted['delivery_records'] = deletedDeliveryRecords.count;
        console.log(`    ✓ Deleted ${deletedDeliveryRecords.count} delivery records\n`);
        // 6. Grinding Job Lots
        console.log('  → Deleting grinding job lots...');
        const deletedGrindingJobLots = await prisma.grindingJobLot.deleteMany({});
        stats.deleted['grinding_job_lots'] = deletedGrindingJobLots.count;
        console.log(`    ✓ Deleted ${deletedGrindingJobLots.count} grinding job lots\n`);
        // 7. Grinding Jobs
        console.log('  → Deleting grinding jobs...');
        const deletedGrindingJobs = await prisma.grindingJob.deleteMany({});
        stats.deleted['grinding_jobs'] = deletedGrindingJobs.count;
        console.log(`    ✓ Deleted ${deletedGrindingJobs.count} grinding jobs\n`);
        // 8. Roasting Job Lots
        console.log('  → Deleting roasting job lots...');
        const deletedRoastingJobLots = await prisma.roastingJobLot.deleteMany({});
        stats.deleted['roasting_job_lots'] = deletedRoastingJobLots.count;
        console.log(`    ✓ Deleted ${deletedRoastingJobLots.count} roasting job lots\n`);
        // 9. Roasting Batches
        console.log('  → Deleting roasting batches...');
        const deletedRoastingBatches = await prisma.roastingBatch.deleteMany({});
        stats.deleted['roasting_batches'] = deletedRoastingBatches.count;
        console.log(`    ✓ Deleted ${deletedRoastingBatches.count} roasting batches\n`);
        // 10. Roasting Jobs
        console.log('  → Deleting roasting jobs...');
        const deletedRoastingJobs = await prisma.roastingJob.deleteMany({});
        stats.deleted['roasting_jobs'] = deletedRoastingJobs.count;
        console.log(`    ✓ Deleted ${deletedRoastingJobs.count} roasting jobs\n`);
        // 11. Order Line Items
        console.log('  → Deleting order line items...');
        const deletedOrderLineItems = await prisma.orderLineItem.deleteMany({});
        stats.deleted['order_line_items'] = deletedOrderLineItems.count;
        console.log(`    ✓ Deleted ${deletedOrderLineItems.count} order line items\n`);
        // 12. Customer Receivables (must be deleted BEFORE orders due to FK)
        console.log('  → Deleting customer receivables...');
        const deletedCustomerReceivables = await prisma.customerReceivable.deleteMany({});
        stats.deleted['customer_receivables'] = deletedCustomerReceivables.count;
        console.log(`    ✓ Deleted ${deletedCustomerReceivables.count} customer receivables\n`);
        // 13. Orders
        console.log('  → Deleting orders...');
        const deletedOrders = await prisma.order.deleteMany({});
        stats.deleted['orders'] = deletedOrders.count;
        console.log(`    ✓ Deleted ${deletedOrders.count} orders\n`);
        // 14. Inventory Reservations
        console.log('  → Deleting inventory reservations...');
        const deletedInventoryReservations = await prisma.inventoryReservation.deleteMany({});
        stats.deleted['inventory_reservations'] = deletedInventoryReservations.count;
        console.log(`    ✓ Deleted ${deletedInventoryReservations.count} inventory reservations\n`);
        // 15. Inventory Ledger
        console.log('  → Deleting inventory ledger entries...');
        const deletedInventoryLedger = await prisma.inventoryLedger.deleteMany({});
        stats.deleted['inventory_ledger'] = deletedInventoryLedger.count;
        console.log(`    ✓ Deleted ${deletedInventoryLedger.count} inventory ledger entries\n`);
        // 16. Inventory Lots (GREEN_BEAN, ROASTED_BEAN, GROUND_COFFEE, PACKAGED_PRODUCT)
        console.log('  → Deleting inventory lots...');
        const deletedInventoryLots = await prisma.inventoryLot.deleteMany({});
        stats.deleted['inventory_lots'] = deletedInventoryLots.count;
        console.log(`    ✓ Deleted ${deletedInventoryLots.count} inventory lots\n`);
        // 17. Supplier Payments
        console.log('  → Deleting supplier payments...');
        const deletedSupplierPayments = await prisma.supplierPayment.deleteMany({});
        stats.deleted['supplier_payments'] = deletedSupplierPayments.count;
        console.log(`    ✓ Deleted ${deletedSupplierPayments.count} supplier payments\n`);
        // 18. Supplier Payables
        console.log('  → Deleting supplier payables...');
        const deletedSupplierPayables = await prisma.supplierPayable.deleteMany({});
        stats.deleted['supplier_payables'] = deletedSupplierPayables.count;
        console.log(`    ✓ Deleted ${deletedSupplierPayables.count} supplier payables\n`);
        // 19. Payment Transactions
        console.log('  → Deleting payment transactions...');
        const deletedPaymentTransactions = await prisma.paymentTransaction.deleteMany({});
        stats.deleted['payment_transactions'] = deletedPaymentTransactions.count;
        console.log(`    ✓ Deleted ${deletedPaymentTransactions.count} payment transactions\n`);
        // 20. Bank Transactions
        console.log('  → Deleting bank transactions...');
        const deletedBankTransactions = await prisma.bankTransaction.deleteMany({});
        stats.deleted['bank_transactions'] = deletedBankTransactions.count;
        console.log(`    ✓ Deleted ${deletedBankTransactions.count} bank transactions\n`);
        // 21. Expense Records
        console.log('  → Deleting expense records...');
        const deletedExpenseRecords = await prisma.expenseRecord.deleteMany({});
        stats.deleted['expense_records'] = deletedExpenseRecords.count;
        console.log(`    ✓ Deleted ${deletedExpenseRecords.count} expense records\n`);
        // 22. Supplier Evaluations
        console.log('  → Deleting supplier evaluations...');
        const deletedSupplierEvaluations = await prisma.supplierEvaluation.deleteMany({});
        stats.deleted['supplier_evaluations'] = deletedSupplierEvaluations.count;
        console.log(`    ✓ Deleted ${deletedSupplierEvaluations.count} supplier evaluations\n`);
        // 23. Supplier Returns
        console.log('  → Deleting supplier returns...');
        const deletedSupplierReturns = await prisma.supplierReturn.deleteMany({});
        stats.deleted['supplier_returns'] = deletedSupplierReturns.count;
        console.log(`    ✓ Deleted ${deletedSupplierReturns.count} supplier returns\n`);
        // 24. Quality Inspections
        console.log('  → Deleting quality inspections...');
        const deletedQualityInspections = await prisma.qualityInspection.deleteMany({});
        stats.deleted['quality_inspections'] = deletedQualityInspections.count;
        console.log(`    ✓ Deleted ${deletedQualityInspections.count} quality inspections\n`);
        // 25. Receiving Records (GRNs)
        console.log('  → Deleting receiving records (GRNs)...');
        const deletedReceivingRecords = await prisma.receivingRecord.deleteMany({});
        stats.deleted['receiving_records'] = deletedReceivingRecords.count;
        console.log(`    ✓ Deleted ${deletedReceivingRecords.count} receiving records\n`);
        // 26. Purchase Orders
        console.log('  → Deleting purchase orders...');
        const deletedPurchaseOrders = await prisma.purchaseOrder.deleteMany({});
        stats.deleted['purchase_orders'] = deletedPurchaseOrders.count;
        console.log(`    ✓ Deleted ${deletedPurchaseOrders.count} purchase orders\n`);
        // 27. Purchase Requests
        console.log('  → Deleting purchase requests...');
        const deletedPurchaseRequests = await prisma.purchaseRequest.deleteMany({});
        stats.deleted['purchase_requests'] = deletedPurchaseRequests.count;
        console.log(`    ✓ Deleted ${deletedPurchaseRequests.count} purchase requests\n`);
        // 28. Approvals
        console.log('  → Deleting approvals...');
        const deletedApprovals = await prisma.approval.deleteMany({});
        stats.deleted['approvals'] = deletedApprovals.count;
        console.log(`    ✓ Deleted ${deletedApprovals.count} approvals\n`);
        // 29. Cupping Sessions
        console.log('  → Deleting cupping sessions...');
        const deletedCuppingSessions = await prisma.cuppingSession.deleteMany({});
        stats.deleted['cupping_sessions'] = deletedCuppingSessions.count;
        console.log(`    ✓ Deleted ${deletedCuppingSessions.count} cupping sessions\n`);
        // ============================================================
        // PHASE 2: VERIFY PRESERVED DATA
        // ============================================================
        console.log('\n📋 PHASE 2: Verifying Preserved Data\n');
        // Count users
        const userCount = await prisma.user.count();
        stats.preserved['users'] = userCount;
        console.log(`  ✓ Users: ${userCount}`);
        // Count suppliers
        const supplierCount = await prisma.supplier.count();
        stats.preserved['suppliers'] = supplierCount;
        console.log(`  ✓ Suppliers: ${supplierCount}`);
        // Count customers
        const customerCount = await prisma.customer.count();
        stats.preserved['customers'] = customerCount;
        console.log(`  ✓ Customers: ${customerCount}`);
        // Count coffee origins
        const originCount = await prisma.coffeeOrigin.count();
        stats.preserved['coffee_origins'] = originCount;
        console.log(`  ✓ Coffee Origins: ${originCount}`);
        // Count warehouses
        const warehouseCount = await prisma.warehouse.count();
        stats.preserved['warehouses'] = warehouseCount;
        console.log(`  ✓ Warehouses: ${warehouseCount}`);
        // Count packing materials
        const packingMaterialCount = await prisma.packingMaterial.count();
        stats.preserved['packing_materials'] = packingMaterialCount;
        console.log(`  ✓ Packing Materials: ${packingMaterialCount}`);
        // Count currencies
        const currencyCount = await prisma.currency.count();
        stats.preserved['currencies'] = currencyCount;
        console.log(`  ✓ Currencies: ${currencyCount}`);
        // Count machines
        const machineCount = await prisma.machine.count();
        stats.preserved['machines'] = machineCount;
        console.log(`  ✓ Machines: ${machineCount}`);
        // Count bank accounts
        const bankAccountCount = await prisma.bankAccount.count();
        stats.preserved['bank_accounts'] = bankAccountCount;
        console.log(`  ✓ Bank Accounts: ${bankAccountCount}`);
        // Count expense categories
        const expenseCategoryCount = await prisma.expenseCategory.count();
        stats.preserved['expense_categories'] = expenseCategoryCount;
        console.log(`  ✓ Expense Categories: ${expenseCategoryCount}`);
        // Count audit logs (preserved for accountability)
        const auditLogCount = await prisma.auditLog.count();
        stats.preserved['audit_logs'] = auditLogCount;
        console.log(`  ✓ Audit Logs (preserved): ${auditLogCount}`);
        // ============================================================
        // PHASE 3: VERIFY ZERO TRANSACTIONAL DATA
        // ============================================================
        console.log('\n📋 PHASE 3: Verifying Zero Transactional Data\n');
        const verifyZero = async (entity, countPromise) => {
            const count = await countPromise;
            if (count === 0) {
                console.log(`  ✓ ${entity}: 0 (clean)`);
            }
            else {
                const error = `  ✗ ${entity}: ${count} (EXPECTED 0!)`;
                console.error(error);
                stats.errors.push(error);
            }
        };
        await verifyZero('Purchase Requests', prisma.purchaseRequest.count());
        await verifyZero('Purchase Orders', prisma.purchaseOrder.count());
        await verifyZero('Receiving Records', prisma.receivingRecord.count());
        await verifyZero('Quality Inspections', prisma.qualityInspection.count());
        await verifyZero('Orders', prisma.order.count());
        await verifyZero('Delivery Records', prisma.deliveryRecord.count());
        await verifyZero('Inventory Lots', prisma.inventoryLot.count());
        await verifyZero('Inventory Ledger', prisma.inventoryLedger.count());
        await verifyZero('Inventory Reservations', prisma.inventoryReservation.count());
        await verifyZero('Roasting Jobs', prisma.roastingJob.count());
        await verifyZero('Roasting Batches', prisma.roastingBatch.count());
        await verifyZero('Grinding Jobs', prisma.grindingJob.count());
        await verifyZero('Packing Jobs', prisma.packingJob.count());
        await verifyZero('Supplier Payments', prisma.supplierPayment.count());
        await verifyZero('Supplier Payables', prisma.supplierPayable.count());
        await verifyZero('Customer Receivables', prisma.customerReceivable.count());
        await verifyZero('Payment Transactions', prisma.paymentTransaction.count());
        await verifyZero('Bank Transactions', prisma.bankTransaction.count());
        await verifyZero('Expense Records', prisma.expenseRecord.count());
        await verifyZero('Notifications', prisma.notification.count());
        console.log('\n✅ Database Cleanup Complete!\n');
        return stats;
    }
    catch (error) {
        console.error('❌ Error during cleanup:', error);
        stats.errors.push(error.message);
        throw error;
    }
    finally {
        await prisma.$disconnect();
    }
}
// Execute cleanup
cleanupDatabase()
    .then((stats) => {
    console.log('═══════════════════════════════════════════════════════');
    console.log('                   CLEANUP SUMMARY                      ');
    console.log('═══════════════════════════════════════════════════════\n');
    console.log('🗑️  DELETED:');
    Object.entries(stats.deleted)
        .sort((a, b) => b[1] - a[1])
        .forEach(([entity, count]) => {
        console.log(`   ${entity.padEnd(30)} ${count.toString().padStart(6)}`);
    });
    const totalDeleted = Object.values(stats.deleted).reduce((sum, count) => sum + count, 0);
    console.log(`   ${'TOTAL'.padEnd(30)} ${totalDeleted.toString().padStart(6)}\n`);
    console.log('✅ PRESERVED:');
    Object.entries(stats.preserved).forEach(([entity, count]) => {
        console.log(`   ${entity.padEnd(30)} ${count.toString().padStart(6)}`);
    });
    if (stats.errors.length > 0) {
        console.log('\n⚠️  ERRORS:');
        stats.errors.forEach(error => console.log(`   ${error}`));
    }
    else {
        console.log('\n✅ No errors detected');
    }
    console.log('\n═══════════════════════════════════════════════════════');
    console.log('Database is now ready for fresh QA walkthrough');
    console.log('═══════════════════════════════════════════════════════\n');
    process.exit(0);
})
    .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
