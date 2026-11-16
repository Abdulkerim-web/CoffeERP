// Quick script to unlock all locked user accounts
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function unlockAccounts() {
  console.log('🔓 Unlocking all locked accounts...');
  
  const result = await prisma.user.updateMany({
    where: {
      OR: [
        { lockedUntil: { not: null } },
        { failedLoginAttempts: { gt: 0 } }
      ]
    },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null
    }
  });
  
  console.log(`✅ Unlocked ${result.count} account(s)`);
  console.log('All accounts are now ready for login!');
  
  await prisma.$disconnect();
}

unlockAccounts()
  .catch((err) => {
    console.error('Error:', err);
    process.exit(1);
  });
