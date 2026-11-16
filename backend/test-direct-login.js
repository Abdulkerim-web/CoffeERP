const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function testDirectLogin() {
  console.log('🔐 Testing direct login for admin@coffeeerp.com...\n');
  
  try {
    // Find user
    const user = await prisma.users.findUnique({
      where: { email: 'admin@coffeeerp.com' }
    });
    
    if (!user) {
      console.log('❌ User not found');
      return;
    }
    
    console.log('✅ User found:');
    console.log(`   Email: ${user.email}`);
    console.log(`   Name: ${user.name}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Status: ${user.status}\n`);
    
    // Test password
    const testPassword = 'Admin@123456';
    console.log(`🔑 Testing password: ${testPassword}`);
    
    const isValid = await bcrypt.compare(testPassword, user.passwordHash);
    
    if (isValid) {
      console.log('✅ Password is CORRECT!');
      console.log('\n📋 Login credentials:');
      console.log(`   Email: admin@coffeeerp.com`);
      console.log(`   Password: Admin@123456`);
    } else {
      console.log('❌ Password is INCORRECT');
      
      // Try to find what password might work
      const commonPasswords = [
        'Admin@123456',
        'admin@123456',
        'Admin123456',
        'Password@123',
        'password'
      ];
      
      console.log('\n🔍 Trying common passwords...');
      for (const pwd of commonPasswords) {
        const valid = await bcrypt.compare(pwd, user.passwordHash);
        if (valid) {
          console.log(`✅ Found working password: ${pwd}`);
          break;
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testDirectLogin();
