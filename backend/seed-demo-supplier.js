const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding demo supplier account...');

  // Create supplier user account
  const hashedPassword = await bcrypt.hash('supplier123', 12);
  
  let supplierUser = await prisma.user.findUnique({
    where: { email: 'demo.supplier@flavorcoffee.et' },
  });

  if (!supplierUser) {
    supplierUser = await prisma.user.create({
      data: {
        employeeId: 'SUP-001',
        name: 'Bench Maji Coffee Cooperative',
        email: 'demo.supplier@flavorcoffee.et',
        phone: '+251911234567',
        passwordHash: hashedPassword,
        role: 'SUPPLIER',
        status: 'ACTIVE',
        department: 'Supplier',
      },
    });
    console.log('✅ Created supplier user:', supplierUser.email);
  } else {
    console.log('ℹ️ Supplier user already exists:', supplierUser.email);
  }

  // Create or update supplier profile
  let supplier = await prisma.supplier.findUnique({
    where: { supplierId: 'SUP-001' },
  });

  if (!supplier) {
    supplier = await prisma.supplier.create({
      data: {
        supplierId: 'SUP-001',
        name: 'Bench Maji Coffee Cooperative',
        contactPerson: 'Ato Girma Tadesse',
        email: 'demo.supplier@flavorcoffee.et',
        phone: '+251911234567',
        address: 'Mizan Teferi, Bench Maji Zone',
        region: 'SNNPR',
        taxId: 'TIN-001-2024',
        bankName: 'Commercial Bank of Ethiopia',
        bankAccountNo: '1000123456789',
        rating: 4.5,
        userId: supplierUser.id,
        businessType: 'Cooperative',
        registrationNo: 'REG-BM-2020-001',
        tinNumber: 'TIN-001-2024',
        origins: ['Bench Maji', 'Kaffa'],
        performanceScore: 85,
        onTimeDeliveryPct: 90,
        qualityPassPct: 95,
        totalDeliveries: 12,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date('2024-01-15'),
        notes: 'Reliable supplier with excellent quality green coffee from Bench Maji zone.',
      },
    });
    console.log('✅ Created supplier profile:', supplier.supplierId);
  } else {
    supplier = await prisma.supplier.update({
      where: { id: supplier.id },
      data: {
        userId: supplierUser.id,
        origins: ['Bench Maji', 'Kaffa'],
        performanceScore: 85,
        onTimeDeliveryPct: 90,
        qualityPassPct: 95,
        email: 'demo.supplier@flavorcoffee.et',
      },
    });
    console.log('✅ Updated supplier profile:', supplier.supplierId);
  }

  // Get or create origins
  let benchMaji = await prisma.coffeeOrigin.findUnique({
    where: { name: 'Bench Maji' },
  });

  if (!benchMaji) {
    benchMaji = await prisma.coffeeOrigin.create({
      data: {
        name: 'Bench Maji',
        code: 'BM',
        region: 'SNNPR',
        description: 'Coffee from Bench Maji zone with fruity notes',
      },
    });
    console.log('✅ Created origin: Bench Maji');
  }

  // Create purchase orders
  console.log('📦 Creating purchase orders...');
  
  const po1 = await prisma.purchaseOrder.upsert({
    where: { orderNo: 'PO-2026-001' },
    create: {
      orderNo: 'PO-2026-001',
      supplierId: supplier.id,
      quantityKg: 2000,
      agreedPricePerKg: 450,
      totalAmount: 900000,
      currency: 'ETB',
      deliveryDate: new Date('2026-12-01'),
      sentAt: new Date('2026-11-01'),
      status: 'SENT',
      notes: 'Grade 1 green coffee from Bench Maji',
    },
    update: {},
  });

  const po2 = await prisma.purchaseOrder.upsert({
    where: { orderNo: 'PO-2026-002' },
    create: {
      orderNo: 'PO-2026-002',
      supplierId: supplier.id,
      quantityKg: 1500,
      agreedPricePerKg: 420,
      totalAmount: 630000,
      currency: 'ETB',
      deliveryDate: new Date('2026-11-25'),
      sentAt: new Date('2026-10-20'),
      status: 'DELIVERED',
      notes: 'Grade 2 green coffee from Kaffa',
    },
    update: {},
  });

  console.log('✅ Created purchase orders');

  // Create receiving records
  console.log('📥 Creating receiving records...');
  
  const receiving1 = await prisma.receivingRecord.upsert({
    where: { grnNo: 'GRN-2026-001' },
    create: {
      grnNo: 'GRN-2026-001',
      supplierId: supplier.id,
      purchaseOrderId: po2.id,
      receivedDate: new Date('2026-11-24'),
      numberOfBags: 30,
      grossWeightKg: 1550,
      tare: 50,
      netWeightKg: 1500,
      moisturePercent: 11.5,
      truckNo: 'ET-3-12345',
      driverName: 'Ato Kebede',
      status: 'CONFIRMED',
      confirmedAt: new Date('2026-11-24'),
      notes: 'Excellent condition',
    },
    update: {},
  });

  console.log('✅ Created receiving records');

  // Create quality inspections
  console.log('🔬 Creating quality inspections...');
  
  const qualityUser = await prisma.user.findFirst({
    where: { role: 'QUALITY_INSPECTOR' },
  });

  if (qualityUser) {
    await prisma.qualityInspection.upsert({
      where: { inspectionNo: 'QI-2026-001' },
      create: {
        inspectionNo: 'QI-2026-001',
        receivingRecordId: receiving1.id,
        originId: benchMaji.id,
        inspectorId: qualityUser.id,
        inspectedAt: new Date('2026-11-24'),
        sampleWeightG: 300,
        primaryDefects: 2,
        secondaryDefects: 8,
        moisturePercent: 11.5,
        colorRating: 4,
        smellRating: 5,
        overallScore: 88,
        grade: 'GRADE_1',
        result: 'PASSED',
        notes: 'Excellent quality. Fruity aroma with good body.',
      },
      update: {},
    });
    console.log('✅ Created quality inspections');
  }

  console.log('\n🎉 Demo supplier account seeded successfully!');
  console.log('\n📋 Login Credentials:');
  console.log('   Email: demo.supplier@flavorcoffee.et');
  console.log('   Password: supplier123');
  console.log('   Role: SUPPLIER');
  console.log('\n   Use these credentials to test the Supplier Portal.\n');
}

main()
  .catch((e) => {
    console.error('Error seeding demo supplier:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
