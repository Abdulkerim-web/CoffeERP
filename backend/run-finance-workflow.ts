import { PrismaClient, PaymentStatus, UserRole } from '@prisma/client';
import { PaymentsService } from './src/modules/payments/payments.service';
import { ReceivingService } from './src/modules/receiving/receiving.service';
import { DeliveryService } from './src/modules/delivery/delivery.service';
import { ExpensesService } from './src/modules/expenses/expenses.service';
import * as dotenv from 'dotenv';

dotenv.config();

async function main() {
  console.log('--- Starting Live Supabase Finance Integration Verification ---');
  const prisma = new PrismaClient();
  const paymentsService = new PaymentsService(prisma as any);
  const receivingService = new ReceivingService(prisma as any);
  const deliveryService = new DeliveryService(prisma as any);
  const expensesService = new ExpensesService(prisma as any);

  let testSupplierId: string | null = null;
  let testPoId: string | null = null;
  let testReceivingId: string | null = null;
  let testPayableId: string | null = null;
  let testSupplierPaymentId: string | null = null;

  let testCustomerId: string | null = null;
  let testOrderId: string | null = null;
  let testDeliveryId: string | null = null;
  let testReceivableId: string | null = null;
  let testCustomerPaymentId: string | null = null;

  let testBankAccountId: string | null = null;
  let initialBankBalance: number;
  let testExpenseId: string | null = null;
  let testExpenseCategoryId: string | null = null;
  let testUserId: string;

  try {
    const rand = Math.floor(Math.random() * 9000 + 1000);

    // 1. User
    let user = await prisma.user.findFirst({
      where: { role: UserRole.GENERAL_MANAGER, status: 'ACTIVE' },
    });
    if (!user) user = await prisma.user.findFirst({ where: { status: 'ACTIVE' } });
    if (!user) throw new Error('No active user found');
    testUserId = user.id;
    console.log(`✓ Resolved active user: ${user.name} (${user.role})`);

    // 2. Bank Account
    initialBankBalance = 500000.0;
    const bankAccount = await prisma.bankAccount.create({
      data: {
        accountName: `Flavor Treasury Test Account ${rand}`,
        bankName: 'Commercial Bank of Ethiopia',
        accountNumber: `CBE-TEST-${rand}-${Date.now()}`,
        currency: 'ETB',
        balance: initialBankBalance,
        isActive: true,
        notes: 'Live integration test treasury account',
      },
    });
    testBankAccountId = bankAccount.id;
    console.log(`✓ Created test bank account: ${bankAccount.accountNumber} with balance ${bankAccount.balance} ETB`);

    // 3. Supplier
    const supplier = await prisma.supplier.create({
      data: {
        supplierId: `SUP-FIN-${rand}`,
        name: `Oromia Coffee Farmers Union ${rand}`,
        phone: `+251911${rand}01`,
        email: `union${rand}@oromia.et`,
        address: 'Bole Road, Addis Ababa',
        isActive: true,
      },
    });
    testSupplierId = supplier.id;
    console.log(`✓ Created test supplier: ${supplier.name}`);

    // 4. Coffee Origin
    let origin = await prisma.coffeeOrigin.findFirst({ where: { code: 'GUJI-TEST' } });
    if (!origin) {
      origin = await prisma.coffeeOrigin.create({
        data: { code: 'GUJI-TEST', name: 'Guji Highlands Test', region: 'Oromia' },
      });
    }
    console.log(`✓ Resolved coffee origin: ${origin.name}`);

    // 5. Purchase Order (100 kg @ 250 ETB/kg = 25,000 ETB)
    const po = await prisma.purchaseOrder.create({
      data: {
        orderNo: `PO-FIN-${rand}`,
        supplierId: testSupplierId,
        quantityKg: 100.0,
        agreedPricePerKg: 250.0,
        totalAmount: 25000.0,
        currency: 'ETB',
        status: 'SENT',
      },
    });
    testPoId = po.id;
    console.log(`✓ Created PO ${po.orderNo} for 100 kg @ 250 ETB = 25,000 ETB`);

    // 6. Customer
    const customer = await prisma.customer.create({
      data: {
        customerId: `CUST-FIN-${rand}`,
        name: `Bole Luxury Hotel & Spa ${rand}`,
        phone: `+251911${rand}02`,
        contactPerson: 'Solomon Tesfaye',
        businessType: 'HOTEL',
        paymentTermsDays: 30,
        creditLimit: 200000.0,
        creditStatus: 'ACTIVE',
      },
    });
    testCustomerId = customer.id;
    console.log(`✓ Created test customer: ${customer.name}`);

    // 7. Package Size
    let packageSize = await prisma.packageSize.findFirst({ where: { isActive: true } });
    if (!packageSize) {
      packageSize = await prisma.packageSize.create({ data: { name: '1kg Bag', weightKg: 1.0 } });
    }

    // 8. Sales Order (100,000 ETB + 15,000 VAT = 115,000 ETB)
    const order = await prisma.order.create({
      data: {
        orderNo: `ORD-FIN-${rand}`,
        customerId: testCustomerId,
        createdById: testUserId,
        status: 'CONFIRMED',
        subtotal: 100000.0,
        taxAmount: 15000.0,
        totalAmount: 115000.0,
        paymentTerms: 'NET_30',
        order_line_items: {
          create: [
            {
              productForm: 'WHOLE_BEAN',
              originId: origin.id,
              roastLevel: 'MEDIUM',
              packageSizeId: packageSize.id,
              quantity: 100,
              weightKg: 100.0,
              unitPrice: 1000.0,
              lineTotal: 100000.0,
            },
          ],
        },
      },
    });
    testOrderId = order.id;
    console.log(`✓ Created Sales Order ${order.orderNo}: Total 115,000 ETB (VAT: 15,000 ETB)`);

    // 9. Warehouse WH-GREEN
    let whGreen = await prisma.warehouse.findFirst({ where: { OR: [{ code: 'WH-GREEN' }, { type: 'GREEN' }] } });
    if (!whGreen) {
      whGreen = await prisma.warehouse.create({ data: { code: 'WH-GREEN', name: 'Raw Green Store', type: 'GREEN' } });
    }

    // 10. Receiving Record (GRN) with QC Inspection (100 kg received and passed)
    const grn = await prisma.receivingRecord.create({
      data: {
        grnNo: `GRN-FIN-${rand}`,
        supplierId: testSupplierId,
        purchaseOrderId: testPoId,
        originId: origin.id,
        numberOfBags: 2,
        grossWeightKg: 102.0,
        tare: 2.0,
        netWeightKg: 100.0,
        moisturePercent: 11.2,
        status: 'AWAITING_ACCEPTANCE',
      },
    });
    testReceivingId = grn.id;

    await prisma.qualityInspection.create({
      data: {
        inspectionNo: `QC-FIN-${rand}`,
        receivingRecordId: testReceivingId,
        originId: origin.id,
        inspectorId: testUserId,
        moisturePercent: 11.2,
        primaryDefects: 1,
        secondaryDefects: 2,
        grade: 'GRADE_1',
        result: 'PASSED',
        acceptedQuantityKg: 100.0,
        rejectedQuantityKg: 0.0,
      },
    });
    console.log(`✓ Created GRN ${grn.grnNo} with passed QC inspection`);

    // 11. Expense Category
    let expCategory = await prisma.expenseCategory.findFirst({ where: { isActive: true } });
    if (!expCategory) {
      expCategory = await prisma.expenseCategory.create({ data: { name: 'Roaster Facility Maintenance' } });
    }
    testExpenseCategoryId = expCategory.id;

    // ═══════════════════════════════════════════════════════════
    //  STEP 1: STOREKEEPER ACCEPTANCE -> SUPPLIER PAYABLE
    // ═══════════════════════════════════════════════════════════
    console.log('\n--- Scenario 1: Procurement to Pay ---');
    await receivingService.confirm(testReceivingId, whGreen.id);
    const updatedGrn = await prisma.receivingRecord.findUnique({ where: { id: testReceivingId } });
    if (updatedGrn?.status !== 'ACCEPTED') throw new Error(`GRN status expected ACCEPTED, got ${updatedGrn?.status}`);
    console.log(`✓ Storekeeper accepted GRN ${updatedGrn.grnNo}`);

    const payable = await prisma.supplierPayable.findUnique({ where: { receivingRecordId: testReceivingId } });
    if (!payable) throw new Error('SupplierPayable obligation was not established!');
    testPayableId = payable.id;
    if (payable.totalAmount !== 25000.0 || payable.balance !== 25000.0 || payable.status !== PaymentStatus.UNPAID) {
      throw new Error(`Payable details incorrect: total=${payable.totalAmount}, balance=${payable.balance}, status=${payable.status}`);
    }
    console.log(`✓ SupplierPayable established automatically: ${payable.payableNo}, Total: ${payable.totalAmount} ETB, Status: ${payable.status}`);

    // ═══════════════════════════════════════════════════════════
    //  STEP 2: PARTIAL SUPPLIER PAYMENT VIA TREASURY BANK ACCOUNT
    // ═══════════════════════════════════════════════════════════
    const paymentAmount = 15000.0;
    const supPayment = await paymentsService.recordSupplierPayment(
      testPayableId,
      paymentAmount,
      'BANK_TRANSFER',
      'TX-CBE-SUP-001',
      testBankAccountId,
      testUserId,
      'Partial advance settlement for Guji Grade 1 green coffee',
    );
    testSupplierPaymentId = supPayment.id;
    console.log(`✓ Recorded supplier payment: ${supPayment.paymentNo}, Amount: ${supPayment.amount} ETB`);

    const freshPayable = await prisma.supplierPayable.findUnique({ where: { id: testPayableId } });
    if (freshPayable?.paidAmount !== 15000.0 || freshPayable?.balance !== 10000.0 || freshPayable?.status !== PaymentStatus.PARTIAL) {
      throw new Error(`Payable not properly updated: paid=${freshPayable?.paidAmount}, balance=${freshPayable?.balance}, status=${freshPayable?.status}`);
    }
    console.log(`✓ Payable updated: Paid: ${freshPayable.paidAmount} ETB, Balance: ${freshPayable.balance} ETB, Status: ${freshPayable.status}`);

    const freshBank = await prisma.bankAccount.findUnique({ where: { id: testBankAccountId } });
    const expectedBankBalance = initialBankBalance - 15000.0;
    if (freshBank?.balance !== expectedBankBalance) {
      throw new Error(`Bank balance mismatch: expected ${expectedBankBalance}, got ${freshBank?.balance}`);
    }
    console.log(`✓ Treasury bank account debited: new balance = ${freshBank.balance} ETB`);

    const bankWithdrawalTx = await prisma.bankTransaction.findFirst({
      where: { bankAccountId: testBankAccountId, type: 'WITHDRAWAL', amount: 15000.0 },
    });
    if (!bankWithdrawalTx) throw new Error('Bank transaction WITHDRAWAL not logged!');
    console.log(`✓ Bank transaction logged: ${bankWithdrawalTx.transactionNo}, type: ${bankWithdrawalTx.type}, balanceAfter: ${bankWithdrawalTx.balanceAfter}`);

    // ═══════════════════════════════════════════════════════════
    //  STEP 3: OVERPAYMENT GUARD
    // ═══════════════════════════════════════════════════════════
    let overpaymentBlocked = false;
    try {
      await paymentsService.recordSupplierPayment(
        testPayableId,
        12000.0, // Remaining balance is 10,000
        'BANK_TRANSFER',
        undefined,
        testBankAccountId,
        testUserId,
      );
    } catch (err: any) {
      overpaymentBlocked = true;
      console.log(`✓ Overpayment correctly rejected: "${err.message}"`);
    }
    if (!overpaymentBlocked) throw new Error('Overpayment was NOT rejected!');

    // ═══════════════════════════════════════════════════════════
    //  STEP 4: DELIVERY COMPLETION -> CUSTOMER RECEIVABLE
    // ═══════════════════════════════════════════════════════════
    console.log('\n--- Scenario 2: Order to Cash ---');
    const delivery = await deliveryService.create({
      orderId: testOrderId,
      deliveryAddress: 'Kazanchis, Addis Ababa',
      driverId: testUserId,
    });
    testDeliveryId = delivery.id;

    await deliveryService.complete(testDeliveryId, 'Delivered and verified by hotel procurement officer.');
    const freshOrder = await prisma.order.findUnique({ where: { id: testOrderId } });
    if (freshOrder?.status !== 'DELIVERED') throw new Error(`Order status expected DELIVERED, got ${freshOrder?.status}`);
    console.log(`✓ Delivery completed for Order ${freshOrder.orderNo}`);

    const receivable = await prisma.customerReceivable.findUnique({ where: { orderId: testOrderId } });
    if (!receivable) throw new Error('CustomerReceivable obligation was not established!');
    testReceivableId = receivable.id;
    if (receivable.totalAmount !== 115000.0 || receivable.balance !== 115000.0 || receivable.status !== PaymentStatus.UNPAID) {
      throw new Error(`Receivable mismatch: total=${receivable.totalAmount}, balance=${receivable.balance}, status=${receivable.status}`);
    }
    console.log(`✓ CustomerReceivable established: ${receivable.invoiceNo}, Total: ${receivable.totalAmount} ETB (including 15% VAT), Status: ${receivable.status}`);

    // ═══════════════════════════════════════════════════════════
    //  STEP 5: CUSTOMER PAYMENT DEPOSIT
    // ═══════════════════════════════════════════════════════════
    const custPayment = await paymentsService.recordPayment(
      testReceivableId,
      115000.0,
      'BANK_TRANSFER',
      'CUST-TX-HOTEL-888',
      testBankAccountId,
      testUserId,
    );
    testCustomerPaymentId = custPayment.id;
    console.log(`✓ Recorded customer payment: ${custPayment.id}, Amount: ${custPayment.amount} ETB`);

    const freshRec = await prisma.customerReceivable.findUnique({ where: { id: testReceivableId } });
    if (freshRec?.paidAmount !== 115000.0 || freshRec?.balance !== 0.0 || freshRec?.status !== PaymentStatus.PAID) {
      throw new Error(`Receivable status mismatch: paid=${freshRec?.paidAmount}, balance=${freshRec?.balance}, status=${freshRec?.status}`);
    }
    console.log(`✓ CustomerReceivable fully settled: Paid: ${freshRec.paidAmount} ETB, Balance: ${freshRec.balance} ETB, Status: ${freshRec.status}`);

    const bankAfterDeposit = await prisma.bankAccount.findUnique({ where: { id: testBankAccountId } });
    const expectedAfterDeposit = expectedBankBalance + 115000.0;
    if (bankAfterDeposit?.balance !== expectedAfterDeposit) {
      throw new Error(`Bank balance mismatch after deposit: expected ${expectedAfterDeposit}, got ${bankAfterDeposit?.balance}`);
    }
    console.log(`✓ Treasury bank account credited: new balance = ${bankAfterDeposit.balance} ETB`);

    const depositTx = await prisma.bankTransaction.findFirst({
      where: { bankAccountId: testBankAccountId, type: 'DEPOSIT', amount: 115000.0 },
    });
    if (!depositTx) throw new Error('Bank transaction DEPOSIT not logged!');
    console.log(`✓ Bank transaction logged: ${depositTx.transactionNo}, type: ${depositTx.type}, balanceAfter: ${depositTx.balanceAfter}`);

    // ═══════════════════════════════════════════════════════════
    //  STEP 6: EXPENSE WORKFLOW
    // ═══════════════════════════════════════════════════════════
    console.log('\n--- Scenario 3: Expense Management ---');
    const expense = await expensesService.create(
      {
        categoryId: testExpenseCategoryId,
        description: 'Replacement roasting burner thermocouple and gaskets',
        amount: 5500.0,
        expenseDate: new Date().toISOString(),
      },
      testUserId,
    );
    testExpenseId = expense.id;
    console.log(`✓ Expense claim submitted: ${expense.expenseNo}, Amount: ${expense.amount} ETB, Status: ${expense.status}`);

    const approvedExp = await expensesService.approve(testExpenseId, testUserId);
    console.log(`✓ Expense approved: ${approvedExp.expenseNo}, Status: ${approvedExp.status}`);

    const paidExp = await expensesService.markPaid(
      testExpenseId,
      {
        bankAccountId: testBankAccountId,
        paymentMethod: 'BANK_TRANSFER',
        reference: 'EXP-TX-PARTS-009',
      },
      testUserId,
    );
    console.log(`✓ Expense disbursed from treasury: ${paidExp.expenseNo}, PaidAt: ${paidExp.paidAt}`);

    const bankAfterExp = await prisma.bankAccount.findUnique({ where: { id: testBankAccountId } });
    const expectedAfterExp = expectedAfterDeposit - 5500.0;
    if (bankAfterExp?.balance !== expectedAfterExp) {
      throw new Error(`Bank balance mismatch after expense: expected ${expectedAfterExp}, got ${bankAfterExp?.balance}`);
    }
    console.log(`✓ Treasury balance after expense payout: ${bankAfterExp.balance} ETB`);

    const expTx = await prisma.bankTransaction.findFirst({
      where: { bankAccountId: testBankAccountId, type: 'WITHDRAWAL', amount: 5500.0 },
    });
    if (!expTx) throw new Error('Bank transaction for expense payout not logged!');
    console.log(`✓ Bank transaction logged: ${expTx.transactionNo}, type: ${expTx.type}`);

    // ═══════════════════════════════════════════════════════════
    //  STEP 7: FINANCE DASHBOARD & VAT BREAKDOWN
    // ═══════════════════════════════════════════════════════════
    console.log('\n--- Scenario 4: Authoritative Finance Dashboard & VAT ---');
    const dashboard = await paymentsService.getFinanceDashboard();
    console.log(`✓ Total Delivered Revenue: ${dashboard.commercial.deliveredRevenue} ETB`);
    console.log(`✓ Total VAT Collected: ${dashboard.commercial.totalVatCollected} ETB`);
    console.log(`✓ Total Net Revenue: ${dashboard.commercial.netDeliveredRevenue} ETB`);
    console.log(`✓ AR Outstanding Balance: ${dashboard.receivables.outstanding} ETB`);
    console.log(`✓ AP Outstanding Balance: ${dashboard.payables.outstanding} ETB`);
    console.log(`✓ Total Treasury Cash: ${dashboard.treasury.totalCashBalance} ETB across ${dashboard.treasury.accounts.length} accounts`);

    const arAging = await paymentsService.getAgingReport();
    console.log(`✓ AR Aging buckets calculated: Current: ${arAging.buckets.current}, 1-30: ${arAging.buckets.days30}, 31-60: ${arAging.buckets.days60}, 61-90: ${arAging.buckets.days90}, >90: ${arAging.buckets.over90}`);
    const apAging = await paymentsService.getSupplierAgingReport();
    console.log(`✓ AP Aging buckets calculated: Current: ${apAging.buckets.current}, 1-30: ${apAging.buckets.days30}, 31-60: ${apAging.buckets.days60}, 61-90: ${apAging.buckets.days90}, >90: ${apAging.buckets.over90}`);

    console.log('\n===============================================================');
    console.log('✅ ALL FINANCE & ACCOUNTING INTEGRATION TESTS PASSED 100%!');
    console.log('===============================================================');
  } catch (err: any) {
    console.error('❌ Execution failed with error:', err.message);
    console.error(err.stack);
    throw err;
  } finally {
    console.log('\n--- Cleaning up test records ---');
    if (testSupplierPaymentId) await prisma.supplierPayment.delete({ where: { id: testSupplierPaymentId } }).catch(() => {});
    if (testPayableId) await prisma.supplierPayable.delete({ where: { id: testPayableId } }).catch(() => {});
    if (testCustomerPaymentId) await prisma.paymentTransaction.delete({ where: { id: testCustomerPaymentId } }).catch(() => {});
    if (testReceivableId) await prisma.customerReceivable.delete({ where: { id: testReceivableId } }).catch(() => {});
    if (testExpenseId) await prisma.expenseRecord.delete({ where: { id: testExpenseId } }).catch(() => {});
    if (testBankAccountId) {
      await prisma.bankTransaction.deleteMany({ where: { bankAccountId: testBankAccountId } }).catch(() => {});
      await prisma.bankAccount.delete({ where: { id: testBankAccountId } }).catch(() => {});
    }
    if (testDeliveryId) await prisma.deliveryRecord.delete({ where: { id: testDeliveryId } }).catch(() => {});
    if (testOrderId) {
      await prisma.orderLineItem.deleteMany({ where: { orderId: testOrderId } }).catch(() => {});
      await prisma.order.delete({ where: { id: testOrderId } }).catch(() => {});
    }
    if (testCustomerId) await prisma.customer.delete({ where: { id: testCustomerId } }).catch(() => {});
    if (testReceivingId) {
      const lot = await prisma.inventoryLot.findFirst({ where: { receivingRecordId: testReceivingId } });
      if (lot) {
        await prisma.inventoryLedger.deleteMany({ where: { lotId: lot.id } }).catch(() => {});
        await prisma.inventoryLot.delete({ where: { id: lot.id } }).catch(() => {});
      }
      await prisma.qualityInspection.deleteMany({ where: { receivingRecordId: testReceivingId } }).catch(() => {});
      await prisma.receivingRecord.delete({ where: { id: testReceivingId } }).catch(() => {});
    }
    if (testPoId) await prisma.purchaseOrder.delete({ where: { id: testPoId } }).catch(() => {});
    if (testSupplierId) await prisma.supplier.delete({ where: { id: testSupplierId } }).catch(() => {});

    await prisma.$disconnect();
    console.log('✓ Teardown complete and database disconnected cleanly.');
  }
}

main().catch((e) => {
  console.error('❌ Integration Test Failed:', e);
  process.exit(1);
});
