const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

// ═══════════════════════════════════════════════════════════════════════════════
// COFFEE ROASTING ERP - REALISTIC DEMO DATA SEEDER
// ═══════════════════════════════════════════════════════════════════════════════

const DEMO_DATA = {
  // Users - Different roles for testing RBAC
  users: [
    {
      employeeId: 'EMP-001',
      name: 'Abebe Tesfa',
      email: 'abebe@coffeeerp.com',
      role: 'GENERAL_MANAGER',
      password: 'Demo@Manager123',
      department: 'Management',
      status: 'ACTIVE',
    },
    {
      employeeId: 'EMP-002',
      name: 'Almaz Kebede',
      email: 'almaz@coffeeerp.com',
      role: 'OPERATIONS_MANAGER',
      password: 'Demo@Ops123',
      department: 'Operations',
      status: 'ACTIVE',
    },
    {
      employeeId: 'EMP-003',
      name: 'Fasika Hailu',
      email: 'fasika@coffeeerp.com',
      role: 'INVENTORY_MANAGER',
      password: 'Demo@Inventory123',
      department: 'Warehouse',
      status: 'ACTIVE',
    },
    {
      employeeId: 'EMP-004',
      name: 'Girma Assefa',
      email: 'girma@coffeeerp.com',
      role: 'HEAD_ROASTER',
      password: 'Demo@Roaster123',
      department: 'Production',
      status: 'ACTIVE',
    },
    {
      employeeId: 'EMP-005',
      name: 'Hiwot Teklu',
      email: 'hiwot@coffeeerp.com',
      role: 'SALES_REP',
      password: 'Demo@Sales123',
      department: 'Sales',
      status: 'ACTIVE',
    },
    {
      employeeId: 'EMP-006',
      name: 'Kebede Assefa',
      email: 'kebede@coffeeerp.com',
      role: 'ACCOUNTANT',
      password: 'Demo@Accounting123',
      department: 'Finance',
      status: 'ACTIVE',
    },
  ],

  // Coffee Origins
  origins: [
    { country: 'Ethiopia', region: 'Yirgacheffe', subRegion: 'Gedeb', code: 'ETH-YIR-GED', name: 'Yirgacheffe' },
    { country: 'Ethiopia', region: 'Sidamo', subRegion: 'Bombe', code: 'ETH-SID-BOM', name: 'Sidamo' },
    { country: 'Ethiopia', region: 'Harrar', subRegion: 'Longberry', code: 'ETH-HAR-LBY', name: 'Harrar' },
    { country: 'Kenya', region: 'Central Kenya', subRegion: 'Murang\'a', code: 'KEN-CEN-MUR', name: 'Kenyan AA' },
    { country: 'Uganda', region: 'Western', subRegion: 'Kasese', code: 'UGA-WES-KAS', name: 'Ugandan' },
  ],

  // Suppliers
  suppliers: [
    {
      supplierId: 'SUP-001',
      name: 'Yirgacheffe Coffee Cooperative',
      contactPerson: 'Workneh Abate',
      email: 'workneh@yirgacheffe-coop.et',
      phone: '+251-911-123-456',
      address: 'Addis Ababa, Ethiopia',
    },
    {
      supplierId: 'SUP-002',
      name: 'Sidamo Farmers Association',
      contactPerson: 'Tsegaye Ketema',
      email: 'tsegaye@sidamo-farmers.et',
      phone: '+251-922-234-567',
      address: 'Hawassa, Ethiopia',
    },
    {
      supplierId: 'SUP-003',
      name: 'Kenya Highland Coffee Ltd',
      contactPerson: 'Grace Njoroge',
      email: 'grace@kenyahighland.ke',
      phone: '+254-712-345-678',
      address: 'Nairobi, Kenya',
    },
  ],

  // Customers
  customers: [
    {
      customerId: 'CUST-001',
      name: 'Addis Coffee Chain',
      contactPerson: 'Dereje Mekonen',
      email: 'dereje@addis-coffee.et',
      phone: '+251-911-111-111',
      city: 'Addis Ababa',
      creditLimit: 500000,
    },
    {
      customerId: 'CUST-002',
      name: 'Cozy Cafe International',
      contactPerson: 'Michelle Brown',
      email: 'michelle@cozycafe.com',
      phone: '+1-555-123-4567',
      city: 'New York',
      creditLimit: 1000000,
    },
    {
      customerId: 'CUST-003',
      name: 'European Roasters GmbH',
      contactPerson: 'Klaus Mueller',
      email: 'klaus@europ-roasters.de',
      phone: '+49-30-123-4567',
      city: 'Berlin',
      creditLimit: 1500000,
    },
    {
      customerId: 'CUST-004',
      name: 'Local Coffee Shop',
      contactPerson: 'Bethel Yoseph',
      email: 'bethel@local-coffee.et',
      phone: '+251-944-222-222',
      city: 'Addis Ababa',
      creditLimit: 100000,
    },
  ],

  // Package Sizes
  packageSizes: [
    { name: '1kg Bag', description: 'Small 1kg retail bag', weightKg: 1, isActive: true },
    { name: '5kg Bag', description: 'Medium 5kg commercial bag', weightKg: 5, isActive: true },
    { name: '50kg Bag', description: 'Large 50kg wholesale sack', weightKg: 50, isActive: true },
    { name: '60kg Bag', description: 'Standard 60kg export sack', weightKg: 60, isActive: true },
  ],

  // Expense Categories
  expenseCategories: [
    { name: 'Transportation', description: 'Shipping and logistics', isActive: true },
    { name: 'Utilities', description: 'Electricity, water, gas', isActive: true },
    { name: 'Equipment Maintenance', description: 'Machine maintenance', isActive: true },
    { name: 'Supplies', description: 'Office and operational supplies', isActive: true },
    { name: 'Staff Welfare', description: 'Employee benefits and meals', isActive: true },
  ],
};

async function main() {
  console.log('🌱 Seeding realistic demo data for Coffee ERP...\n');

  try {
    // ═══════════════════════════════════════════════════════════════════════════
    // 1. USERS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('👥 Creating users...');
    const users = [];
    for (const userData of DEMO_DATA.users) {
      const hashedPassword = await bcrypt.hash(userData.password, 12);
      const user = await prisma.user.upsert({
        where: { employeeId: userData.employeeId },
        update: {
          passwordHash: hashedPassword,
        },
        create: {
          employeeId: userData.employeeId,
          name: userData.name,
          email: userData.email,
          passwordHash: hashedPassword,
          role: userData.role,
          department: userData.department,
          status: userData.status,
        },
      });
      users.push(user);
      console.log(`   ✅ ${user.name} (${user.role})`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 2. COFFEE ORIGINS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n🌍 Creating coffee origins...');
    const origins = [];
    for (const originData of DEMO_DATA.origins) {
      const origin = await prisma.coffeeOrigin.upsert({
        where: { code: originData.code },
        update: {},
        create: originData,
      });
      origins.push(origin);
      console.log(`   ✅ ${origin.region}, ${origin.country}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 3. WAREHOUSES
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n🏭 Creating warehouses...');
    const warehouses = [
      { code: 'WH-001', name: 'Green Coffee Warehouse', location: 'Addis Ababa', capacity: 1000000 },
      { code: 'WH-002', name: 'Roasted Coffee Store', location: 'Addis Ababa', capacity: 500000 },
      { code: 'WH-003', name: 'Export Hub', location: 'Djibouti Port', capacity: 2000000 },
    ];
    const warehouseObjs = [];
    for (const whData of warehouses) {
      const wh = await prisma.warehouse.upsert({
        where: { code: whData.code },
        update: {},
        create: whData,
      });
      warehouseObjs.push(wh);
      console.log(`   ✅ ${wh.name}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 4. MACHINES
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n🤖 Creating machines...');
    const machines = [
      { machineId: 'MCH-001', name: 'Roaster #1', type: 'ROASTER', model: 'Loring Smart Roaster', capacity: '60kg per batch', status: 'ACTIVE' },
      { machineId: 'MCH-002', name: 'Roaster #2', type: 'ROASTER', model: 'Probat P25', capacity: '25kg per batch', status: 'ACTIVE' },
      { machineId: 'MCH-003', name: 'Grinder', type: 'GRINDER', model: 'Nuova Simonelli', capacity: '100kg/hour', status: 'ACTIVE' },
      { machineId: 'MCH-004', name: 'Huller', type: 'HULLER', model: 'Codema', capacity: '50kg/hour', status: 'ACTIVE' },
    ];
    const machineObjs = [];
    for (const machData of machines) {
      const mach = await prisma.machine.upsert({
        where: { machineId: machData.machineId },
        update: {},
        create: machData,
      });
      machineObjs.push(mach);
      console.log(`   ✅ ${mach.name} (${mach.type})`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 5. SUPPLIERS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n🤝 Creating suppliers...');
    const suppliers = [];
    for (const supData of DEMO_DATA.suppliers) {
      const sup = await prisma.supplier.upsert({
        where: { supplierId: supData.supplierId },
        update: {},
        create: supData,
      });
      suppliers.push(sup);
      console.log(`   ✅ ${sup.name}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 6. CUSTOMERS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n👫 Creating customers...');
    const customers = [];
    for (const custData of DEMO_DATA.customers) {
      const cust = await prisma.customer.upsert({
        where: { customerId: custData.customerId },
        update: {},
        create: custData,
      });
      customers.push(cust);
      console.log(`   ✅ ${cust.name} (${cust.city})`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 7. INVENTORY LOTS (Green Coffee)
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n📦 Creating inventory lots...');
    const lots = [];
    const now = new Date();
    for (let i = 0; i < 10; i++) {
      const lot = await prisma.inventoryLot.create({
        data: {
          lotNo: `LOT-2026-${String(i + 1).padStart(3, '0')}`,
          originId: origins[i % origins.length].id,
          warehouseId: warehouseObjs[0].id,
          type: 'GREEN',
          grade: ['SPECIALTY', 'PREMIUM', 'GRADE_1'][i % 3],
          totalWeightKg: 100 + i * 50,
          availableWeightKg: 80 + i * 40,
          reservedWeightKg: 20 + i * 10,
          pricePerKg: 5 + (i % 3),
          harvestYear: 2026,
          processingMethod: 'WASHED',
        },
      });
      lots.push(lot);
      console.log(`   ✅ ${lot.lotNo} - ${lot.totalWeightKg}kg (${lot.grade})`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 8. PACKAGE SIZES
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n📏 Creating package sizes...');
    const packageSizeObjs = [];
    for (const pkgData of DEMO_DATA.packageSizes) {
      const pkg = await prisma.packageSize.upsert({
        where: { name: pkgData.name },
        update: {},
        create: pkgData,
      });
      packageSizeObjs.push(pkg);
      console.log(`   ✅ ${pkg.name} (${pkg.weightKg}kg)`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 9. ORDERS (Sales Orders)
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n📋 Creating orders...');
    const orders = [];
    for (let i = 0; i < 5; i++) {
      const order = await prisma.order.create({
        data: {
          orderNo: `ORD-2026-${String(i + 1).padStart(4, '0')}`,
          customerId: customers[i % customers.length].id,
          createdById: users[4].id,
          status: ['DRAFT', 'CONFIRMED', 'IN_PRODUCTION', 'PACKED'][i % 4],
          totalAmount: 50000 + i * 10000,
          currency: 'ETB',
          deliveryDate: new Date(now.getTime() + (i + 1) * 86400000),
        },
      });
      orders.push(order);
      console.log(`   ✅ ${order.orderNo} - ${order.status}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 10. EXPENSE CATEGORIES
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n💰 Creating expense categories...');
    const expenseCategories = [];
    for (const catData of DEMO_DATA.expenseCategories) {
      const cat = await prisma.expenseCategory.upsert({
        where: { name: catData.name },
        update: {},
        create: catData,
      });
      expenseCategories.push(cat);
      console.log(`   ✅ ${cat.name}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 11. ROASTING JOBS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n🔥 Creating roasting jobs...');
    for (let i = 0; i < 3; i++) {
      const job = await prisma.roastingJob.create({
        data: {
          jobNo: `RJOB-2026-${String(i + 1).padStart(3, '0')}`,
          lotId: lots[i].id,
          machineId: machineObjs[0].id,
          assignedRoasterId: users[3].id,
          orderId: orders[i]?.id,
          originId: origins[i % origins.length].id,
          plannedDate: new Date(now.getTime() + (i + 1) * 86400000),
          targetRoastLevel: ['LIGHT', 'MEDIUM', 'DARK'][i % 3],
          status: ['PENDING', 'IN_PROGRESS', 'COMPLETED'][i % 3],
          batchesProduced: 5 + i,
        },
      });
      console.log(`   ✅ ${job.jobNo} - ${job.status}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 12. QUALITY INSPECTIONS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n🔍 Creating quality inspections...');
    for (let i = 0; i < 8; i++) {
      const inspection = await prisma.qualityInspection.create({
        data: {
          inspectionNo: `QI-2026-${String(i + 1).padStart(4, '0')}`,
          receivingRecordId: null,
          originId: origins[i % origins.length].id,
          inspectorId: users[4].id,
          grade: ['SPECIALTY', 'PREMIUM', 'GRADE_1'][i % 3],
          defects: Math.floor(Math.random() * 10),
          moisture: 10 + Math.random() * 5,
          status: ['PASSED', 'FAILED'][i % 2],
          notes: `Quality inspection for batch ${i + 1}`,
        },
      });
      console.log(`   ✅ ${inspection.inspectionNo} - ${inspection.status}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 13. EXPENSE RECORDS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n💸 Creating expense records...');
    for (let i = 0; i < 5; i++) {
      const expense = await prisma.expenseRecord.create({
        data: {
          expenseNo: `EXP-2026-${String(i + 1).padStart(4, '0')}`,
          categoryId: expenseCategories[i % expenseCategories.length].id,
          amount: 10000 + Math.random() * 50000,
          currency: 'ETB',
          submittedById: users[i % users.length].id,
          status: ['PENDING', 'APPROVED'][i % 2],
          date: new Date(now.getTime() - (i + 1) * 86400000),
          description: `Monthly expense for ${expenseCategories[i % expenseCategories.length].name}`,
        },
      });
      console.log(`   ✅ ${expense.expenseNo} - ${expense.status}`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 14. ATTENDANCE RECORDS
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n📅 Creating attendance records...');
    for (const user of users.slice(0, 3)) {
      for (let day = 0; day < 20; day++) {
        const date = new Date(now.getTime() - (day + 1) * 86400000);
        const status = ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'ABSENT', 'LATE'][Math.floor(Math.random() * 6)];

        await prisma.attendanceRecord.upsert({
          where: {
            userId_date: {
              userId: user.id,
              date: date,
            },
          },
          update: { status },
          create: {
            userId: user.id,
            date: date,
            status,
            checkIn: status === 'PRESENT' ? new Date(date.getTime() + 8 * 3600000) : null,
            checkOut: status === 'PRESENT' ? new Date(date.getTime() + 17 * 3600000) : null,
          },
        });
      }
      console.log(`   ✅ ${user.name} - 20 days of attendance`);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SUMMARY
    // ═══════════════════════════════════════════════════════════════════════════
    console.log('\n' + '═'.repeat(70));
    console.log('📊 DEMO DATA SEEDING SUMMARY');
    console.log('═'.repeat(70));

    const summary = {
      'Users': DEMO_DATA.users.length,
      'Coffee Origins': DEMO_DATA.origins.length,
      'Warehouses': warehouses.length,
      'Machines': machines.length,
      'Suppliers': DEMO_DATA.suppliers.length,
      'Customers': DEMO_DATA.customers.length,
      'Inventory Lots': 10,
      'Package Sizes': DEMO_DATA.packageSizes.length,
      'Orders': 5,
      'Roasting Jobs': 3,
      'Quality Inspections': 8,
      'Expense Categories': DEMO_DATA.expenseCategories.length,
      'Expense Records': 5,
      'Attendance Records': `60 (${users.slice(0, 3).length} users × 20 days)`,
    };

    Object.entries(summary).forEach(([item, count]) => {
      console.log(`✅ ${item.padEnd(30)} ${count}`);
    });

    console.log('\n' + '═'.repeat(70));
    console.log('🎉 Demo data seeding completed successfully!');
    console.log('═'.repeat(70));

    console.log('\n📝 Test User Credentials:');
    console.log('────────────────────────────────────────────────────────');
    DEMO_DATA.users.forEach(u => {
      console.log(`${u.role.padEnd(20)} | Email: ${u.email.padEnd(25)} | Password: ${u.password}`);
    });

    console.log('\n💡 Recommended Testing Flow:');
    console.log('────────────────────────────────────────────────────────');
    console.log('1. Login as GENERAL_MANAGER to access all features');
    console.log('2. View Dashboard to see overview of all data');
    console.log('3. Test Inventory to see coffee lots and warehouse data');
    console.log('4. View Orders and Roasting jobs');
    console.log('5. Check Quality Control inspections');
    console.log('6. Review Expense records and Attendance');
    console.log('7. Generate Reports to see data aggregation');

  } catch (error) {
    console.error('\n❌ Error seeding data:', error.message);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
