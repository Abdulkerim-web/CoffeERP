import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('🌱 Starting database seed...');

  // ── Coffee Origins ─────────────────────────────────────────
  const origins = [
    { name: 'Guji Natural', code: 'GUJ', region: 'Oromia' },
    { name: 'Yirgacheffe', code: 'YIR', region: 'SNNPR' },
    { name: 'Harrar', code: 'HAR', region: 'Oromia' },
    { name: 'Bench Maji', code: 'BEN', region: 'SNNPR' },
    { name: 'Limu', code: 'LIM', region: 'Oromia' },
    { name: 'Sidama', code: 'SID', region: 'Sidama' },
    { name: 'Kaffa', code: 'KAF', region: 'SNNPR' },
  ];

  for (const origin of origins) {
    await prisma.coffeeOrigin.upsert({
      where: { code: origin.code },
      update: {},
      create: { ...origin, description: `${origin.name} region coffee` },
    });
  }
  console.log('✅ Coffee origins seeded');

  // ── Package Sizes ──────────────────────────────────────────
  const sizes = [
    { name: '250g', weightKg: 0.25, sortOrder: 1 },
    { name: '500g', weightKg: 0.5, sortOrder: 2 },
    { name: '1kg', weightKg: 1, sortOrder: 3 },
    { name: '2kg', weightKg: 2, sortOrder: 4 },
    { name: '5kg', weightKg: 5, sortOrder: 5 },
    { name: '10kg', weightKg: 10, sortOrder: 6 },
    { name: '20kg', weightKg: 20, sortOrder: 7 },
    { name: '60kg', weightKg: 60, sortOrder: 8 },
  ];

  for (const size of sizes) {
    await prisma.packageSize.upsert({
      where: { name: size.name },
      update: {},
      create: size,
    });
  }
  console.log('✅ Package sizes seeded');

  // ── Expense Categories ──────────────────────────────────────
  const categories = [
    'Transport & Fuel', 'Utilities', 'Office Supplies',
    'Maintenance & Repairs', 'Marketing', 'Miscellaneous',
    'Staff Welfare', 'Packaging Materials',
  ];

  for (const name of categories) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  console.log('✅ Expense categories seeded');

  // ── Warehouses ──────────────────────────────────────────────
  const warehouses = [
    { code: 'WH-GREEN', name: 'Green Coffee Warehouse', type: 'GREEN_COFFEE', address: 'Main Facility - Block A' },
    { code: 'WH-ROASTED', name: 'Roasted Coffee Store', type: 'ROASTED_COFFEE', address: 'Main Facility - Block B' },
    { code: 'WH-PACKING', name: 'Packing Area', type: 'PACKAGING_MATERIAL', address: 'Main Facility - Block C' },
    { code: 'WH-EXPORT', name: 'Export Warehouse', type: 'EXPORT', address: 'Djibouti Transit' },
  ];

  for (const wh of warehouses) {
    await prisma.warehouse.upsert({
      where: { code: wh.code },
      update: {},
      create: wh,
    });
  }
  console.log('✅ Warehouses seeded');

  // ── Admin User ──────────────────────────────────────────────
  const adminEmail = 'admin@coffeeerp.com';
  const adminExists = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!adminExists) {
    const passwordHash = await bcrypt.hash('Admin@123456', 12);
    await prisma.user.create({
      data: {
        employeeId: 'EMP-001',
        name: 'General Manager',
        email: adminEmail,
        passwordHash,
        role: UserRole.GENERAL_MANAGER,
        department: 'Management',
        avatarColor: '#7c3aed',
      },
    });
    console.log('✅ Admin user created: admin@coffeeerp.com / Admin@123456');
  } else {
    console.log('ℹ️  Admin user already exists');
  }

  // ── Sample Employees ────────────────────────────────────────
  const employees = [
    { employeeId: 'EMP-002', name: 'Abebe Kebede', email: 'accountant@coffeeerp.com', role: UserRole.ACCOUNTANT, department: 'Finance' },
    { employeeId: 'EMP-003', name: 'Tigist Alemu', email: 'sales@coffeeerp.com', role: UserRole.SALES_REP, department: 'Sales' },
    { employeeId: 'EMP-004', name: 'Dawit Tesfaye', email: 'roaster@coffeeerp.com', role: UserRole.HEAD_ROASTER, department: 'Production' },
    { employeeId: 'EMP-005', name: 'Meron Haile', email: 'quality@coffeeerp.com', role: UserRole.QUALITY_INSPECTOR, department: 'Quality' },
    { employeeId: 'EMP-006', name: 'Solomon Girma', email: 'inventory@coffeeerp.com', role: UserRole.INVENTORY_MANAGER, department: 'Inventory' },
    { employeeId: 'EMP-007', name: 'Hana Bekele', email: 'hr@coffeeerp.com', role: UserRole.HR_MANAGER, department: 'HR' },
    { employeeId: 'EMP-008', name: 'Yonas Tadesse', email: 'driver@coffeeerp.com', role: UserRole.DELIVERY_DRIVER, department: 'Logistics' },
    { employeeId: 'EMP-009', name: 'Bekele Worku', email: 'storekeeper@coffeeerp.com', role: UserRole.STORE_KEEPER, department: 'Warehouse' },
  ];

  const defaultPassword = await bcrypt.hash('Pass@123456', 12);
  const storekeeperPassword = await bcrypt.hash('Store@123456', 12);
  for (const emp of employees) {
    const exists = await prisma.user.findUnique({ where: { email: emp.email } });
    if (!exists) {
      const passwordHash = emp.role === UserRole.STORE_KEEPER ? storekeeperPassword : defaultPassword;
      await prisma.user.create({ data: { ...emp, passwordHash } });
    }
  }
  console.log('✅ Sample employees seeded (password: Pass@123456, storekeeper: Store@123456)');

  // ── Sample Machines ─────────────────────────────────────────
  const machines = [
    { machineId: 'MCH-001', name: 'Roaster #1', type: 'ROASTER', brand: 'Probat', model: 'P60', capacity: '60kg per batch', status: 'ACTIVE' as const },
    { machineId: 'MCH-002', name: 'Roaster #2', type: 'ROASTER', brand: 'Diedrich', model: 'IR-70', capacity: '70kg per batch', status: 'IDLE' as const },
    { machineId: 'MCH-003', name: 'Huller #1', type: 'HULLER', brand: 'Pinhalense', model: 'PHL-150', capacity: '150kg/hr', status: 'ACTIVE' as const },
    { machineId: 'MCH-004', name: 'Color Sorter', type: 'SORTER', brand: 'Satake', model: 'FMS-9', capacity: '200kg/hr', status: 'ACTIVE' as const },
    { machineId: 'MCH-005', name: 'Grinder #1', type: 'GRINDER', brand: 'Mahlkonig', model: 'EK43', capacity: '1kg/min', status: 'ACTIVE' as const },
  ];

  for (const machine of machines) {
    const exists = await prisma.machine.findUnique({ where: { machineId: machine.machineId } });
    if (!exists) {
      await prisma.machine.create({ data: machine });
    }
  }
  console.log('✅ Machines seeded');

  // ── Sample Suppliers ────────────────────────────────────────
  const suppliers = [
    { supplierId: 'SUP-001', name: 'Yirgacheffe Farmers Coop', phone: '+251911001001', region: 'SNNPR', rating: 4.5 },
    { supplierId: 'SUP-002', name: 'Guji Export PLC', phone: '+251911002002', region: 'Oromia', rating: 4.2 },
    { supplierId: 'SUP-003', name: 'Harrar Coffee Traders', phone: '+251911003003', region: 'Oromia', rating: 3.8 },
  ];

  for (const supplier of suppliers) {
    const exists = await prisma.supplier.findUnique({ where: { supplierId: supplier.supplierId } });
    if (!exists) {
      await prisma.supplier.create({ data: supplier });
    }
  }
  console.log('✅ Suppliers seeded');

  console.log('\n🎉 Database seeded successfully!');
  console.log('─────────────────────────────────────────');
  console.log('  Admin login: admin@coffeeerp.com');
  console.log('  Admin password: Admin@123456');
  console.log('─────────────────────────────────────────\n');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
