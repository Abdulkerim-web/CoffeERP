// Reset passwords for all test accounts
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function resetPasswords() {
  console.log('🔧 Resetting passwords for all test accounts...\n');
  
  try {
    // Hash passwords
    const adminHash = await bcrypt.hash('Admin@123456', 12);
    const employeeHash = await bcrypt.hash('Pass@123456', 12);
    
    // Reset admin
    await prisma.user.update({
      where: { email: 'admin@coffeeerp.com' },
      data: {
        passwordHash: adminHash,
        failedLoginAttempts: 0,
        lockedUntil: null
      }
    });
    console.log('✅ admin@coffeeerp.com → Admin@123456');
    
    // Reset all employees
    const employees = [
      'sales@coffeeerp.com',
      'accountant@coffeeerp.com',
      'roaster@coffeeerp.com',
      'quality@coffeeerp.com',
      'inventory@coffeeerp.com',
      'hr@coffeeerp.com',
      'driver@coffeeerp.com'
    ];
    
    for (const email of employees) {
      await prisma.user.update({
        where: { email },
        data: {
          passwordHash: employeeHash,
          failedLoginAttempts: 0,
          lockedUntil: null
        }
      });
      console.log(`✅ ${email} → Pass@123456`);
    }
    
    console.log('\n🎉 All passwords reset successfully!');
    console.log('\nYou can now login with:');
    console.log('  Admin: admin@coffeeerp.com / Admin@123456');
    console.log('  Sales: sales@coffeeerp.com / Pass@123456');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

resetPasswords();
