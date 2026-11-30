const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});

async function testConnection() {
  console.log('🔍 Testing database connection...\n');
  
  try {
    console.log('Attempting to connect to database...');
    await prisma.$connect();
    console.log('✅ Connected successfully!\n');
    
    console.log('Testing query: SELECT 1...');
    const result = await prisma.$queryRaw`SELECT 1 as test`;
    console.log('✅ Query successful:', result);
    
    console.log('\nTesting user count...');
    const userCount = await prisma.user.count();
    console.log(`✅ Found ${userCount} users in database\n`);
    
    console.log('🎉 Database connection is working perfectly!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Database connection failed:');
    console.error('Error:', error.message);
    console.error('\nFull error:', error);
    process.exit(1);
    
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();
