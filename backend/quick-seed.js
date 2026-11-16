const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Quick seeding admin user...');
  
  const adminEmail = 'admin@coffeeerp.com';
  const passwordHash = await bcrypt.hash('Admin@123456', 12);
  
  // Check if admin exists using snake_case
  const adminExists = await prisma.users.findUnique({ 
    where: { email: adminEmail } 
  });
  
  if (adminExists) {
    console.log('✅ Admin user already exists');
    console.log('📧 Email:', adminEmail);
    console.log('🔑 Password: Admin@123456');
    process.exit(0);
  }
  
  // Create admin user
  const admin = await prisma.users.create({
    data: {
      id: '00000000-0000-0000-0000-000000000001',
      firstName: 'System',
      lastName: 'Administrator',
      email: adminEmail,
      passwordHash,
      role: 'GENERAL_MANAGER',
      phone: '+251911000000',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });
  
  console.log('✅ Admin user created successfully!');
  console.log('📧 Email:', admin.email);
  console.log('🔑 Password: Admin@123456');
  console.log('👤 Role:', admin.role);
}

main()
  .catch((e) => {
    console.error('❌ Error:', e.message);
    console.error('Full error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
