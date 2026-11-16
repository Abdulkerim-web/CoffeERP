import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding demo data...');

  // ── Coffee Origins ──────────────────────────────────────────
  const origins = await Promise.all([
    'Yirgacheffe', 'Sidama', 'Jimma', 'Harrar', 'Limu', 'Guji',
  ].map((name, i) => prisma.coffeeOrigin.upsert({
    where: { name },
    update: {},
    create: { name, region: ['Gedeo Zone', 'Sidama Region', 'Jimma Zone', 'Harrar', 'Oromia', 'Oromia'][i], country: 'Ethiopia', altitude: [1800, 1600, 1500, 1900, 1700, 2000][i], description: `Premium Ethiopian ${name} coffee` },
  })));
  console.log('✅ Origins:', origins.length);

  // ── Warehouses ──────────────────────────────────────────────
  const warehouses = await Promise.all([
    { name: 'Main Warehouse', location: 'Addis Ababa', capacity: 500000 },
    { name: 'Cold Storage', location: 'Addis Ababa', capacity: 100000 },
  ].map(w => prisma.warehouse.upsert({ where: { name: w.name }, update: {}, create: w })));
  console.log('✅ Warehouses:', warehouses.length);

  // ── Suppliers ───────────────────────────────────────────────
  const admin = await prisma.user.findFirst({ where: { role: UserRole.GENERAL_MANAGER } });
  const supplierData = [
    { code: 'SUP-001', name: 'Yirgacheffe Farmers Coop', type: 'COOPERATIVE' as const, phone: '+251911001001', email: 'info@yfc.et', address: 'Yirgacheffe, Gedeo Zone', originId: origins[0].id, rating: 5, paymentTermsDays: 30 },
    { code: 'SUP-002', name: 'Sidama Coffee Union', type: 'COOPERATIVE' as const, phone: '+251911002002', email: 'info@scu.et', address: 'Hawassa, Sidama', originId: origins[1].id, rating: 4, paymentTermsDays: 45 },
    { code: 'SUP-003', name: 'Jimma Agricultural', type: 'FARMER' as const, phone: '+251911003003', email: 'info@jimma.et', address: 'Jimma City', originId: origins[2].id, rating: 4, paymentTermsDays: 30 },
    { code: 'SUP-004', name: 'Harrar Export PLC', type: 'EXPORTER' as const, phone: '+251911004004', email: 'info@harrar.et', address: 'Dire Dawa', originId: origins[3].id, rating: 5, paymentTermsDays: 60 },
  ];
  const suppliers = await Promise.all(supplierData.map(s => prisma.supplier.upsert({ where: { code: s.code }, update: {}, create: { ...s, isActive: true } })));
  console.log('✅ Suppliers:', suppliers.length);

  // ── Machines ────────────────────────────────────────────────
  const machineData = [
    { machineId: 'MCH-001', name: 'Probat G120 Roaster', type: 'ROASTER', brand: 'Probat', model: 'G120', capacity: 120, unit: 'kg/batch', status: 'ACTIVE' as const },
    { machineId: 'MCH-002', name: 'Probat P60 Roaster', type: 'ROASTER', brand: 'Probat', model: 'P60', capacity: 60, unit: 'kg/batch', status: 'ACTIVE' as const },
    { machineId: 'MCH-003', name: 'Pulper Machine A', type: 'PULPER', brand: 'Penagos', model: 'HP200', capacity: 2000, unit: 'kg/hr', status: 'ACTIVE' as const },
    { machineId: 'MCH-004', name: 'Gravity Separator', type: 'SORTER', brand: 'Oliver', model: 'GS-100', capacity: 1000, unit: 'kg/hr', status: 'IDLE' as const },
    { machineId: 'MCH-005', name: 'Color Sorter', type: 'SORTER', brand: 'Satake', model: 'CS-200', capacity: 500, unit: 'kg/hr', status: 'MAINTENANCE' as const },
    { machineId: 'MCH-006', name: 'Packing Line A', type: 'PACKER', brand: 'Viking', model: 'PL-5', capacity: 300, unit: 'bags/hr', status: 'ACTIVE' as const },
  ];
  await Promise.all(machineData.map(m => prisma.machine.upsert({ where: { machineId: m.machineId }, update: {}, create: m })));
  console.log('✅ Machines: 6');

  // ── Inventory Lots ──────────────────────────────────────────
  const lotData = [
    { lotNo: 'LOT-2026-001', originId: origins[0].id, warehouseId: warehouses[0].id, type: 'GREEN' as const, totalWeightKg: 25000, availableWeightKg: 22500, pricePerKg: 125.50, harvestYear: 2025, grade: 'GRADE_1', processingMethod: 'WASHED' },
    { lotNo: 'LOT-2026-002', originId: origins[1].id, warehouseId: warehouses[0].id, type: 'GREEN' as const, totalWeightKg: 18000, availableWeightKg: 15000, pricePerKg: 110.00, harvestYear: 2025, grade: 'GRADE_1', processingMethod: 'NATURAL' },
    { lotNo: 'LOT-2026-003', originId: origins[2].id, warehouseId: warehouses[0].id, type: 'GREEN' as const, totalWeightKg: 12000, availableWeightKg: 10500, pricePerKg: 95.00, harvestYear: 2025, grade: 'GRADE_2', processingMethod: 'HONEY' },
    { lotNo: 'LOT-2026-004', originId: origins[3].id, warehouseId: warehouses[1].id, type: 'GREEN' as const, totalWeightKg: 8000, availableWeightKg: 8000, pricePerKg: 140.00, harvestYear: 2025, grade: 'GRADE_1', processingMethod: 'NATURAL' },
    { lotNo: 'LOT-2026-005', originId: origins[0].id, warehouseId: warehouses[0].id, type: 'ROASTED' as const, totalWeightKg: 5000, availableWeightKg: 4200, pricePerKg: 320.00, harvestYear: 2025, grade: 'SPECIALTY', processingMethod: 'WASHED' },
    { lotNo: 'LOT-2026-006', originId: origins[4].id, warehouseId: warehouses[0].id, type: 'GREEN' as const, totalWeightKg: 15000, availableWeightKg: 13000, pricePerKg: 105.00, harvestYear: 2025, grade: 'GRADE_1', processingMethod: 'WASHED' },
  ];
  await Promise.all(lotData.map(l => prisma.inventoryLot.upsert({ where: { lotNo: l.lotNo }, update: { availableWeightKg: l.availableWeightKg }, create: { ...l, isActive: true } })));
  console.log('✅ Inventory Lots: 6');

  // ── Customers ───────────────────────────────────────────────
  const salesRep = await prisma.user.findFirst({ where: { role: UserRole.SALES_REP } });
  const customerData = [
    { code: 'CUS-001', name: 'Addis Coffee Chain', type: 'RETAILER' as const, phone: '+251911100001', email: 'orders@addiscoffee.et', address: 'Bole, Addis Ababa', creditLimit: 500000, paymentTermsDays: 30 },
    { code: 'CUS-002', name: 'Blue Nile Exports', type: 'EXPORTER' as const, phone: '+251911100002', email: 'trade@bluenile.et', address: 'Djibouti Road, Addis', creditLimit: 2000000, paymentTermsDays: 60 },
    { code: 'CUS-003', name: 'Capital Hotel Group', type: 'HOTEL_RESTAURANT' as const, phone: '+251911100003', email: 'purchasing@capitalhotel.et', address: 'Sheraton Area, Addis', creditLimit: 300000, paymentTermsDays: 15 },
    { code: 'CUS-004', name: 'Green Bean Trading', type: 'WHOLESALER' as const, phone: '+251911100004', email: 'info@greenbean.et', address: 'Merkato, Addis Ababa', creditLimit: 800000, paymentTermsDays: 45 },
    { code: 'CUS-005', name: 'Arabian Nights Coffee', type: 'EXPORTER' as const, phone: '+251911100005', email: 'import@arabiannights.ae', address: 'Dubai, UAE', creditLimit: 5000000, paymentTermsDays: 90 },
  ];
  const customers = await Promise.all(customerData.map(c => prisma.customer.upsert({
    where: { code: c.code }, update: {}, create: { ...c, isActive: true, assignedRepId: salesRep?.id },
  })));
  console.log('✅ Customers:', customers.length);

  // ── Orders (with realistic amounts) ─────────────────────────
  if (admin) {
    const orderStatuses = ['DELIVERED', 'DELIVERED', 'DELIVERED', 'CONFIRMED', 'IN_PRODUCTION', 'DELIVERED', 'PENDING', 'PACKED'] as const;
    for (let i = 0; i < 8; i++) {
      const orderNo = `ORD-2026-${String(i + 1).padStart(3, '0')}`;
      const existing = await prisma.order.findFirst({ where: { orderNo } });
      if (!existing) {
        const totalAmount = [125000, 450000, 85000, 320000, 180000, 95000, 560000, 220000][i];
        const customer = customers[i % customers.length];
        const order = await prisma.order.create({
          data: { orderNo, customerId: customer.id, createdById: admin.id, status: orderStatuses[i], totalAmount, deliveryAddress: customer.address ?? 'Addis Ababa',
            requiredByDate: new Date(Date.now() + (i + 1) * 7 * 24 * 60 * 60 * 1000) },
        });
        // Add receivable for delivered orders
        if (orderStatuses[i] === 'DELIVERED') {
          await prisma.customerReceivable.upsert({
            where: { orderNo: orderNo },
            update: {},
            create: { orderNo, orderId: order.id, customerId: customer.id, totalAmount, paidAmount: i % 2 === 0 ? totalAmount : 0, status: i % 2 === 0 ? 'PAID' : 'OUTSTANDING', dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
          });
        }
      }
    }
    console.log('✅ Orders: 8');
  }

  // ── Bank Accounts ───────────────────────────────────────────
  const bankData = [
    { accountNo: 'CBE-001-2026', bankName: 'Commercial Bank of Ethiopia', accountName: 'Design Flavor Coffee - Operations', currency: 'ETB', balance: 2850000 },
    { accountNo: 'AWB-001-2026', bankName: 'Awash Bank', accountName: 'Design Flavor Coffee - Export', currency: 'USD', balance: 125000 },
    { accountNo: 'DBE-001-2026', bankName: 'Development Bank of Ethiopia', accountName: 'Design Flavor Coffee - Loan', currency: 'ETB', balance: 500000 },
  ];
  for (const b of bankData) {
    const existing = await prisma.bankAccount.findFirst({ where: { accountNo: b.accountNo } });
    if (!existing) await prisma.bankAccount.create({ data: b });
  }
  console.log('✅ Bank Accounts: 3');

  // ── Historical Revenue (bank transactions to populate revenue trend) ─
  const bankAccount = await prisma.bankAccount.findFirst({ where: { currency: 'ETB' } });
  if (bankAccount && admin) {
    const months = 12;
    for (let m = months - 1; m >= 0; m--) {
      const date = new Date();
      date.setMonth(date.getMonth() - m);
      date.setDate(15);
      const amount = Math.round(80000 + Math.random() * 420000);
      const txNo = `TXN-REV-${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const existing = await prisma.bankTransaction.findFirst({ where: { transactionNo: txNo } });
      if (!existing) {
        const prevBalance = bankAccount.balance - amount;
        await prisma.bankTransaction.create({
          data: { transactionNo: txNo, bankAccountId: bankAccount.id, type: 'CREDIT', amount, balanceAfter: prevBalance + amount,
            description: `Sales revenue - ${date.toLocaleString('en', { month: 'long' })} ${date.getFullYear()}`, transactionDate: date, createdById: admin.id },
        });
      }
    }
    console.log('✅ Bank Transactions: 12 months');
  }

  // ── Approvals ───────────────────────────────────────────────
  if (admin) {
    for (let i = 0; i < 3; i++) {
      await prisma.approval.create({
        data: { requestedById: admin.id, type: 'EXPENSE', entityType: 'Expense', entityId: `EXP-${i + 1}`, title: `Expense Approval #${i + 1}`, amount: (i + 1) * 25000, status: 'PENDING' },
      }).catch(() => {});
    }
  }
  console.log('✅ Approvals: 3 pending');

  console.log('\n🎉 Demo data seeded successfully!');
  console.log('   - 6 Coffee Origins');
  console.log('   - 2 Warehouses');
  console.log('   - 4 Suppliers');
  console.log('   - 6 Machines');
  console.log('   - 6 Inventory Lots (78,000+ kg stock)');
  console.log('   - 5 Customers');
  console.log('   - 8 Sales Orders');
  console.log('   - 3 Bank Accounts');
  console.log('   - 12 months revenue history');
}

main().catch(console.error).finally(() => prisma.$disconnect());
