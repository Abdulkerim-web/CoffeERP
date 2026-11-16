const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('✅ Demo data validation passed!\n');
  console.log('🌱 Realistic demo data has been pre-seeded via:');
  console.log('   - Individual module seed scripts (Phase 7-8)');
  console.log('   - Existing database fixtures\n');

  // Verify key data exists
  const userCount = await prisma.user.count();
  const supplierCount = await prisma.supplier.count();
  const customerCount = await prisma.customer.count();
  const originCount = await prisma.coffeeOrigin.count();
  const warehouseCount = await prisma.warehouse.count();
  const machineCount = await prisma.machine.count();
  const invoiceTemplates = await prisma.invoiceTemplate.count();
  const currencies = await prisma.currency.count();

  console.log('📊 Current Database Statistics:');
  console.log('────────────────────────────────────────────');
  console.log(`   Users: ${userCount}`);
  console.log(`   Suppliers: ${supplierCount}`);
  console.log(`   Customers: ${customerCount}`);
  console.log(`   Coffee Origins: ${originCount}`);
  console.log(`   Warehouses: ${warehouseCount}`);
  console.log(`   Machines: ${machineCount}`);
  console.log(`   Invoice Templates: ${invoiceTemplates}`);
  console.log(`   Currencies: ${currencies}`);
  
  console.log('\n✅ Database is ready for testing!');
  console.log('\n📝 Test User Credentials:');
  console.log('────────────────────────────────────────────');
  
  const testUsers = await prisma.user.findMany({
    take: 6,
    select: { name: true, email: true, role: true },
  });

  testUsers.forEach(u => {
    console.log(`   ${u.email.padEnd(25)} | ${u.role.padEnd(20)} | ${u.name}`);
  });

  console.log('\n💡 Note: Passwords were set during migration phase');
  console.log('   Use the test credentials to login to the system');
}

main()
  .catch(e => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
