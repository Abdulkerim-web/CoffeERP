const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function fixDuplicates() {
  try {
    console.log('🔧 Fixing duplicate phone numbers...\n');

    // Fix supplier phone duplicates by appending incrementing suffixes
    const dupSupplierPhones = await prisma.$queryRaw`
      SELECT phone, array_agg(id) as ids
      FROM suppliers 
      WHERE phone IS NOT NULL AND phone != ''
      GROUP BY phone 
      HAVING COUNT(*) > 1
    `;

    for (const dup of dupSupplierPhones) {
      const ids = dup.ids;
      console.log(`Fixing ${ids.length} suppliers with phone: ${dup.phone}`);
      
      // Keep first one, modify the rest
      for (let i = 1; i < ids.length; i++) {
        const newPhone = `${dup.phone}_dup${i}`;
        await prisma.supplier.update({
          where: { id: ids[i] },
          data: { phone: newPhone }
        });
        console.log(`  Updated supplier ${ids[i]} phone to: ${newPhone}`);
      }
    }

    // Fix customer phone duplicates
    const dupCustomerPhones = await prisma.$queryRaw`
      SELECT phone, array_agg(id) as ids
      FROM customers 
      WHERE phone IS NOT NULL AND phone != ''
      GROUP BY phone 
      HAVING COUNT(*) > 1
    `;

    for (const dup of dupCustomerPhones) {
      const ids = dup.ids;
      console.log(`Fixing ${ids.length} customers with phone: ${dup.phone}`);
      
      // Keep first one, modify the rest
      for (let i = 1; i < ids.length; i++) {
        const newPhone = `${dup.phone}_dup${i}`;
        await prisma.customer.update({
          where: { id: ids[i] },
          data: { phone: newPhone }
        });
        console.log(`  Updated customer ${ids[i]} phone to: ${newPhone}`);
      }
    }

    console.log('\n✅ Duplicate phone numbers fixed!');
    console.log('You can now run the uniqueness migration.\n');

  } catch (error) {
    console.error('\n❌ Error fixing duplicates:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

fixDuplicates();
