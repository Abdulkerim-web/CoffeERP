// Test login functionality
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function testLogin() {
  console.log('🔍 Testing login functionality...\n');
  
  try {
    // Test 1: Check if user exists
    const user = await prisma.user.findUnique({
      where: { email: 'sales@coffeeerp.com' }
    });
    
    if (!user) {
      console.log('❌ User not found: sales@coffeeerp.com');
      return;
    }
    
    console.log('✅ User found:', user.email);
    console.log('   Name:', user.name);
    console.log('   Role:', user.role);
    console.log('   Status:', user.status);
    console.log('   Failed attempts:', user.failedLoginAttempts);
    console.log('   Locked until:', user.lockedUntil || 'Not locked');
    console.log('');
    
    // Test 2: Check password
    const testPassword = 'Pass@123456';
    const passwordValid = await bcrypt.compare(testPassword, user.passwordHash);
    
    if (passwordValid) {
      console.log(`✅ Password "${testPassword}" is CORRECT`);
    } else {
      console.log(`❌ Password "${testPassword}" is INCORRECT`);
      console.log('   Trying admin password...');
      
      const adminPassword = 'Admin@123456';
      const adminValid = await bcrypt.compare(adminPassword, user.passwordHash);
      
      if (adminValid) {
        console.log(`   ✅ Admin password "${adminPassword}" works`);
      } else {
        console.log(`   ❌ Admin password "${adminPassword}" doesn't work either`);
      }
    }
    
    // Test 3: Check lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      console.log(`\n⚠️  Account is LOCKED for ${minutesLeft} more minutes`);
    } else {
      console.log('\n✅ Account is NOT locked');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testLogin();
