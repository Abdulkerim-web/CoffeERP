const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  try {
    const users = await prisma.user.findMany({ take: 3 });
    const suppliers = await prisma.supplier.findMany({ take: 3 });
    const origins = await prisma.coffeeOrigin.findMany({ take: 3 });
    
    console.log('\n=== DATABASE TEST ===');
    console.log('Users:', users.length);
    console.log('Suppliers:', suppliers.length);
    console.log('Origins:', origins.length);
    
    if (users.length > 0) {
      console.log('\nSample Users:');
      users.forEach(u => console.log(`  - ${u.email} (${u.role})`));
    }
    
    if (suppliers.length > 0) {
      console.log('\nSample Suppliers:');
      suppliers.forEach(s => console.log(`  - ${s.name} (ID: ${s.id})`));
    }
    
    if (origins.length > 0) {
      console.log('\nSample Origins:');
      origins.forEach(o => console.log(`  - ${o.name} (ID: ${o.id})`));
    }
    
    await prisma.$disconnect();
  } catch (error) {
    console.error('Error:', error.message);
    await prisma.$disconnect();
    process.exit(1);
  }
}

test();
