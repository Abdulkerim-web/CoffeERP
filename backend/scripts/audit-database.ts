import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function auditDatabase() {
  console.log('='.repeat(80));
  console.log('FLAVOR ERP - DATABASE CLEANUP AUDIT');
  console.log('='.repeat(80));
  console.log('\n📊 TRANSACTIONAL DATA (Candidates for Cleanup)\n');

  try {
    // === PROCUREMENT & RECEIVING ===
    const purchaseRequests = await prisma.purchaseRequest.count();
    const purchaseOrders = await prisma.purchaseOrder.count();
    const receivingRecords = await prisma.receivingRecord.count();
    const qualityInspections = await prisma.qualityInspection.count();
    const supplierReturns = await prisma.supplierReturn.count();
    const supplierPayables = await prisma.supplierPayable.count();
    const supplierPayments = await prisma.supplierPayment.count();
    const supplierEvaluations = await prisma.supplierEvaluation.count();

    console.log('PROCUREMENT & RECEIVING:');
    console.log(`  Purchase Requests: ${purchaseRequests}`);
    console.log(`  Purchase Orders: ${purchaseOrders}`);
    console.log(`  Receiving Records (GRNs): ${receivingRecords}`);
    console.log(`  Quality Inspections: ${qualityInspections}`);
    console.log(`  Supplier Returns: ${supplierReturns}`);
    console.log(`  Supplier Payables: ${supplierPayables}`);
    console.log(`  Supplier Payments: ${supplierPayments}`);
    console.log(`  Supplier Evaluations: ${supplierEvaluations}`);

    // === INVENTORY ===
    const inventoryLots = await prisma.inventoryLot.count();
    const inventoryLedger = await prisma.inventoryLedger.count();
    const inventoryReservations = await prisma.inventoryReservation.count();

    const lotsByType = await prisma.inventoryLot.groupBy({
      by: ['type'],
      _count: { id: true },
      _sum: { totalWeightKg: true, availableWeightKg: true, reservedWeightKg: true }
    });

    console.log('\nINVENTORY:');
    console.log(`  Total Inventory Lots: ${inventoryLots}`);
    console.log(`  Inventory Ledger Entries: ${inventoryLedger}`);
    console.log(`  Active Reservations: ${inventoryReservations}`);
    console.log('\n  Lots by Type:');
    for (const lot of lotsByType) {
      console.log(`    ${lot.type}: ${lot._count.id} lots, ${lot._sum.totalWeightKg?.toFixed(2) || 0} kg total`);
    }

    // === PRODUCTION ===
    const roastingJobs = await prisma.roastingJob.count();
    const roastingBatches = await prisma.roastingBatch.count();
    const roastingJobLots = await prisma.roastingJobLot.count();
    const grindingJobs = await prisma.grindingJob.count();
    const grindingJobLots = await prisma.grindingJobLot.count();
    const packingJobs = await prisma.packingJob.count();
    const packingJobLots = await prisma.packingJobLot.count();
    const packingMaterialUsages = await prisma.packingMaterialUsage.count();

    console.log('\nPRODUCTION:');
    console.log(`  Roasting Jobs: ${roastingJobs}`);
    console.log(`  Roasting Batches: ${roastingBatches}`);
    console.log(`  Roasting Job Lots (allocations): ${roastingJobLots}`);
    console.log(`  Grinding Jobs: ${grindingJobs}`);
    console.log(`  Grinding Job Lots: ${grindingJobLots}`);
    console.log(`  Packing Jobs: ${packingJobs}`);
    console.log(`  Packing Job Lots: ${packingJobLots}`);
    console.log(`  Packing Material Usages: ${packingMaterialUsages}`);

    // === SALES & DELIVERY ===
    const orders = await prisma.order.count();
    const orderLineItems = await prisma.orderLineItem.count();
    const deliveryRecords = await prisma.deliveryRecord.count();

    console.log('\nSALES & DELIVERY:');
    console.log(`  Sales Orders: ${orders}`);
    console.log(`  Order Line Items: ${orderLineItems}`);
    console.log(`  Delivery Records: ${deliveryRecords}`);

    // === FINANCE ===
    const customerReceivables = await prisma.customerReceivable.count();
    const paymentTransactions = await prisma.paymentTransaction.count();
    const bankTransactions = await prisma.bankTransaction.count();
    const expenseRecords = await prisma.expenseRecord.count();

    console.log('\nFINANCE:');
    console.log(`  Customer Receivables: ${customerReceivables}`);
    console.log(`  Payment Transactions: ${paymentTransactions}`);
    console.log(`  Bank Transactions: ${bankTransactions}`);
    console.log(`  Expense Records: ${expenseRecords}`);

    // === OTHER TRANSACTIONAL ===
    const notifications = await prisma.notification.count();
    const auditLogs = await prisma.auditLog.count();
    const approvals = await prisma.approval.count();
    const cuppingSessions = await prisma.cuppingSession.count();

    console.log('\nOTHER TRANSACTIONAL:');
    console.log(`  Notifications: ${notifications}`);
    console.log(`  Audit Logs: ${auditLogs}`);
    console.log(`  Approvals: ${approvals}`);
    console.log(`  Cupping Sessions: ${cuppingSessions}`);

    // === MASTER DATA & CONFIGURATION ===
    console.log('\n' + '='.repeat(80));
    console.log('👤 ACCOUNTS (MUST BE PRESERVED)\n');

    const users = await prisma.user.findMany({
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true
      },
      orderBy: { createdAt: 'asc' }
    });

    console.log(`Total Users: ${users.length}\n`);
    for (const user of users) {
      console.log(`  ${user.employeeId} | ${user.name.padEnd(25)} | ${user.role.padEnd(20)} | ${user.status} | ${user.email}`);
    }

    // === SUPPLIERS ===
    const suppliers = await prisma.supplier.findMany({
      select: {
        id: true,
        supplierId: true,
        name: true,
        userId: true,
        isActive: true,
        rating: true,
        totalDeliveries: true,
        user: {
          select: { employeeId: true, email: true }
        }
      }
    });

    console.log(`\nTotal Suppliers: ${suppliers.length}\n`);
    for (const supplier of suppliers) {
      const userInfo = supplier.user ? `Linked to: ${supplier.user.employeeId}` : 'No user link';
      console.log(`  ${supplier.supplierId} | ${supplier.name.padEnd(30)} | ${userInfo} | Active: ${supplier.isActive}`);
    }

    // === CUSTOMERS ===
    const customers = await prisma.customer.count();
    const customerBranches = await prisma.customerBranch.count();

    console.log(`\nTotal Customers: ${customers}`);
    console.log(`Customer Branches: ${customerBranches}`);

    // === MASTER DATA ===
    console.log('\n' + '='.repeat(80));
    console.log('⚙️  MASTER DATA & CONFIGURATION (MUST BE PRESERVED)\n');

    const coffeeOrigins = await prisma.coffeeOrigin.count();
    const warehouses = await prisma.warehouse.count();
    const packageSizes = await prisma.packageSize.count();
    const packingMaterials = await prisma.packingMaterial.count();
    const machines = await prisma.machine.count();
    const currencies = await prisma.currency.count();
    const expenseCategories = await prisma.expenseCategory.count();
    const bankAccounts = await prisma.bankAccount.count();

    console.log('REFERENCE DATA:');
    console.log(`  Coffee Origins: ${coffeeOrigins}`);
    console.log(`  Warehouses: ${warehouses}`);
    console.log(`  Package Sizes: ${packageSizes}`);
    console.log(`  Packing Materials: ${packingMaterials}`);
    console.log(`  Machines: ${machines}`);
    console.log(`  Currencies: ${currencies}`);
    console.log(`  Expense Categories: ${expenseCategories}`);
    console.log(`  Bank Accounts: ${bankAccounts}`);

    // === SUMMARY ===
    console.log('\n' + '='.repeat(80));
    console.log('📋 CLEANUP SCOPE SUMMARY\n');

    const transactionalTotal = 
      purchaseRequests + purchaseOrders + receivingRecords + qualityInspections +
      supplierReturns + supplierPayables + supplierPayments + supplierEvaluations +
      inventoryLots + inventoryLedger + inventoryReservations +
      roastingJobs + roastingBatches + roastingJobLots +
      grindingJobs + grindingJobLots + packingJobs + packingJobLots + packingMaterialUsages +
      orders + orderLineItems + deliveryRecords +
      customerReceivables + paymentTransactions + bankTransactions + expenseRecords +
      notifications + auditLogs + approvals + cuppingSessions;

    console.log(`Total Transactional Records: ${transactionalTotal}`);
    console.log(`Total User Accounts: ${users.length} (PRESERVE)`);
    console.log(`Total Suppliers: ${suppliers.length} (PRESERVE if linked to users)`);
    console.log(`Total Customers: ${customers} (PRESERVE if needed)`);

    console.log('\n' + '='.repeat(80));
    console.log('✅ AUDIT COMPLETE - Ready for cleanup plan\n');

  } catch (error) {
    console.error('Error during audit:', error);
  } finally {
    await prisma.$disconnect();
  }
}

auditDatabase();
