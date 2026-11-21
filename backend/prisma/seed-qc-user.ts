// Seed script to create QC demo account
// Run with: npx ts-node prisma/seed-qc-user.ts

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const qcEmail = 'qc@coffeeerp.com';
  const qcExists = await prisma.user.findUnique({ where: { email: qcEmail } });

  if (!qcExists) {
    const passwordHash = await bcrypt.hash('QC@123456', 12);
    await prisma.user.create({
      data: {
        employeeId: 'EMP-QC-001',
        name: 'Fatima Yusuf',
        email: qcEmail,
        phone: '+251-911-555-001',
        passwordHash,
        role: 'QUALITY_INSPECTOR',
        status: 'ACTIVE',
        department: 'Quality Control',
        avatarColor: '#0d9488', // Teal — QC brand color
      },
    });
    console.log('✅ QC demo account created: qc@coffeeerp.com / QC@123456');
  } else {
    console.log('ℹ️  QC demo account already exists');
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
