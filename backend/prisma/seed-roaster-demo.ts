import { PrismaClient, UserRole, RoastLevel } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🔥 Seeding isolated Roaster Demo environment...');

  // 1. Dedicated Roaster Demo Account
  const passwordHash = await bcrypt.hash('Roaster@123', 10);
  const roasterUser = await prisma.user.upsert({
    where: { email: 'roaster.demo@flavorerp.com' },
    update: {
      name: 'Demo Head Roaster',
      role: UserRole.HEAD_ROASTER,
      status: 'ACTIVE',
      passwordHash,
    },
    create: {
      employeeId: 'EMP-ROAST-DEMO',
      name: 'Demo Head Roaster',
      email: 'roaster.demo@flavorerp.com',
      passwordHash,
      role: UserRole.HEAD_ROASTER,
      status: 'ACTIVE',
      phone: '+251911009900',
    },
  });
  console.log('✅ Demo Roaster User:', roasterUser.email, `(${roasterUser.role})`);

  // 2. Roast Yield Standards (all 4 roast levels)
  const standards = [
    { roastLevel: RoastLevel.LIGHT, expectedYieldPct: 87.0, minYieldPct: 84.0, description: 'Light / Cinnamon-City roast (12-14% moisture loss)' },
    { roastLevel: RoastLevel.MEDIUM, expectedYieldPct: 85.0, minYieldPct: 82.0, description: 'Medium / City+ roast (14-16% moisture loss)' },
    { roastLevel: RoastLevel.MEDIUM_DARK, expectedYieldPct: 83.0, minYieldPct: 80.0, description: 'Medium-Dark / Full City roast (16-18% moisture loss)' },
    { roastLevel: RoastLevel.DARK, expectedYieldPct: 80.0, minYieldPct: 77.0, description: 'Dark / French roast (18-21% moisture loss)' },
  ];
  for (const s of standards) {
    await prisma.roastYieldStandard.upsert({
      where: { roastLevel: s.roastLevel },
      update: { expectedYieldPct: s.expectedYieldPct, minYieldPct: s.minYieldPct, description: s.description, isActive: true },
      create: { ...s, isActive: true },
    });
  }
  console.log('✅ Roast Yield Standards: 4');

  // 3. Lookup Origins, Warehouses, Machines, PackageSize, PackingMaterial, Supplier, Admin
  const [benchMaji, guji, yirgacheffe, harrar, jimma] = await Promise.all([
    prisma.coffeeOrigin.findFirst({ where: { name: { contains: 'Bench Maji', mode: 'insensitive' } } }),
    prisma.coffeeOrigin.findFirst({ where: { name: { contains: 'Guji', mode: 'insensitive' } } }),
    prisma.coffeeOrigin.findFirst({ where: { name: { equals: 'Yirgacheffe', mode: 'insensitive' } } }),
    prisma.coffeeOrigin.findFirst({ where: { name: { contains: 'Harrar', mode: 'insensitive' } } }),
    prisma.coffeeOrigin.findFirst({ where: { name: { contains: 'Jimma', mode: 'insensitive' } } }),
  ]);

  if (!benchMaji || !guji || !yirgacheffe || !harrar || !jimma) {
    throw new Error('Required Ethiopian coffee origins not found in DB.');
  }

  const greenWh = await prisma.warehouse.findFirst({ where: { code: 'WH-GREEN' } })
    ?? await prisma.warehouse.findFirst({ where: { type: 'GREEN_COFFEE' } });
  const roastedWh = await prisma.warehouse.findFirst({ where: { code: 'WH-ROASTED' } })
    ?? await prisma.warehouse.findFirst({ where: { type: 'ROASTED_COFFEE' } });
  const roaster1 = await prisma.machine.findFirst({ where: { machineId: 'MCH-001' } })
    ?? await prisma.machine.findFirst({ where: { type: 'ROASTER' } });
  const roaster2 = await prisma.machine.findFirst({ where: { machineId: 'MCH-002' } }) ?? roaster1;
  const pkgSize = await prisma.packageSize.findFirst({ where: { isActive: true }, orderBy: { weightKg: 'asc' } });
  const packMat = await prisma.packingMaterial.findFirst({ where: { isActive: true } });
  const supplier = await prisma.supplier.findFirst();
  const admin = await prisma.user.findFirst({ where: { role: UserRole.GENERAL_MANAGER } });

  if (!greenWh || !roastedWh || !pkgSize || !supplier || !admin) {
    throw new Error('Missing warehouse, packageSize, supplier, or admin.');
  }

  // 4. Demo Green Coffee Lots (Jimma accepted lot + 1 unaccepted HOLDING lot for negative RBAC/QC test)
  const jimmaLot = await prisma.inventoryLot.upsert({
    where: { lotNo: 'DEMO-LOT-JIM-01' },
    update: {},
    create: {
      lotNo: 'DEMO-LOT-JIM-01',
      originId: jimma.id,
      warehouseId: greenWh.id,
      type: 'GREEN',
      grade: 'GRADE_1',
      processingMethod: 'WASHED',
      harvestYear: 2026,
      totalWeightKg: 2500,
      availableWeightKg: 2440,
      reservedWeightKg: 60,
      pricePerKg: 115,
      isActive: true,
      notes: '[DEMO] QC-approved Jimma green coffee lot for Roaster demonstration',
    },
  });

  // Unaccepted HOLDING lot (must NEVER be eligible for roasting)
  const holdGrn = await prisma.receivingRecord.upsert({
    where: { grnNo: 'DEMO-GRN-HOLD-01' },
    update: {},
    create: {
      grnNo: 'DEMO-GRN-HOLD-01',
      supplierId: supplier.id,
      originId: yirgacheffe.id,
      numberOfBags: 10,
      grossWeightKg: 610,
      tare: 10,
      moisturePercent: 11.5,
      netWeightKg: 600,
      status: 'HOLDING',
      notes: '[DEMO] Temporary receiving awaiting QC — ineligible for roasting',
    },
  });

  await prisma.inventoryLot.upsert({
    where: { lotNo: 'DEMO-LOT-HOLD-01' },
    update: {},
    create: {
      lotNo: 'DEMO-LOT-HOLD-01',
      originId: yirgacheffe.id,
      warehouseId: greenWh.id,
      receivingRecordId: holdGrn.id,
      type: 'GREEN',
      grade: 'GRADE_1',
      processingMethod: 'WASHED',
      harvestYear: 2026,
      totalWeightKg: 600,
      availableWeightKg: 600,
      reservedWeightKg: 0,
      isActive: true,
      notes: '[DEMO] Holding lot awaiting QC — must be blocked from roasting',
    },
  });
  console.log('✅ Demo Green Lots: DEMO-LOT-JIM-01 (ACCEPTED) & DEMO-LOT-HOLD-01 (HOLDING)');

  // 5. Isolated Demo Customer & Approved Orders Awaiting Roasting
  const demoCustomer = await prisma.customer.upsert({
    where: { customerId: 'CUS-DEMO-ROAST' },
    update: {},
    create: {
      customerId: 'CUS-DEMO-ROAST',
      name: 'Demo Roastery Cafe Group',
      businessType: 'RETAILER',
      phone: '+251911223344',
      email: 'demo.cafe@flavorcoffee.et',
      address: 'Bole Medhanialem, Addis Ababa',
      creditLimit: 500000,
      paymentTermsDays: 30,
      isActive: true,
    },
  });

  const existingOrd1 = await prisma.order.findUnique({ where: { orderNo: 'DEMO-ORD-2026-01' } });
  if (!existingOrd1) {
    await prisma.order.create({
      data: {
        orderNo: 'DEMO-ORD-2026-01',
        customerId: demoCustomer.id,
        createdById: admin.id,
        status: 'APPROVED',
        approvedAt: new Date(Date.now() - 3600 * 1000 * 6),
        totalAmount: 42500,
        deliveryAddress: demoCustomer.address,
        notes: '[DEMO] Approved customer order awaiting roasting',
        order_line_items: {
          create: [
            {
              originId: yirgacheffe.id,
              roastLevel: RoastLevel.MEDIUM,
              packageSizeId: pkgSize.id,
              productForm: 'WHOLE_BEAN',
              packagingMaterialId: packMat?.id || null,
              quantity: 85,
              weightKg: 85,
              unitPrice: 500,
              lineTotal: 42500,
            },
          ],
        },
      },
    });
  }

  const existingOrd2 = await prisma.order.findUnique({ where: { orderNo: 'DEMO-ORD-2026-02' } });
  if (!existingOrd2) {
    await prisma.order.create({
      data: {
        orderNo: 'DEMO-ORD-2026-02',
        customerId: demoCustomer.id,
        createdById: admin.id,
        status: 'APPROVED',
        approvedAt: new Date(Date.now() - 3600 * 1000 * 3),
        totalAmount: 36400,
        deliveryAddress: demoCustomer.address,
        notes: '[DEMO] Approved customer order awaiting light roast',
        order_line_items: {
          create: [
            {
              originId: guji.id,
              roastLevel: RoastLevel.LIGHT,
              packageSizeId: pkgSize.id,
              productForm: 'WHOLE_BEAN',
              packagingMaterialId: packMat?.id || null,
              quantity: 70,
              weightKg: 70,
              unitPrice: 520,
              lineTotal: 36400,
            },
          ],
        },
      },
    });
  }
  console.log('✅ Demo Approved Orders: DEMO-ORD-2026-01, DEMO-ORD-2026-02');

  // 6. Demo Scheduled Jobs (ready to start), 1 In-Progress Batch, and 2 Completed Batches
  const benLot = await prisma.inventoryLot.findFirst({ where: { originId: benchMaji.id, type: 'GREEN', isActive: true, availableWeightKg: { gt: 100 } } });
  const harLot = await prisma.inventoryLot.findFirst({ where: { originId: harrar.id, type: 'GREEN', isActive: true, availableWeightKg: { gt: 100 } } });
  const yirLot = await prisma.inventoryLot.findFirst({ where: { originId: yirgacheffe.id, type: 'GREEN', receivingRecordId: null, isActive: true } });
  const gujLot = await prisma.inventoryLot.findFirst({ where: { originId: guji.id, type: 'GREEN', receivingRecordId: null, isActive: true } });

  // Scheduled Job 1: Bench Maji Medium-Dark 60kg
  if (benLot && !(await prisma.roastingJob.findUnique({ where: { jobNo: 'DEMO-RJ-2026-01' } }))) {
    await prisma.$transaction(async (tx) => {
      await tx.inventoryLot.update({
        where: { id: benLot.id },
        data: { availableWeightKg: { decrement: 60 }, reservedWeightKg: { increment: 60 } },
      });
      const j = await tx.roastingJob.create({
        data: {
          jobNo: 'DEMO-RJ-2026-01',
          originId: benchMaji.id,
          lotId: benLot.id,
          machineId: roaster1?.id || null,
          assignedRoasterId: roasterUser.id,
          roastLevel: RoastLevel.MEDIUM_DARK,
          targetWeightKg: 60,
          scheduledAt: new Date(),
          status: 'SCHEDULED',
          notes: '[DEMO] Bench Maji Full City roast for espresso blend stock',
        },
      });
      await tx.roastingJobLot.create({
        data: { roastingJobId: j.id, inventoryLotId: benLot.id, quantityKg: 60, sequence: 1 },
      });
    });
  }

  // Scheduled Job 2: Harrar Dark 50kg
  if (harLot && !(await prisma.roastingJob.findUnique({ where: { jobNo: 'DEMO-RJ-2026-02' } }))) {
    await prisma.$transaction(async (tx) => {
      await tx.inventoryLot.update({
        where: { id: harLot.id },
        data: { availableWeightKg: { decrement: 50 }, reservedWeightKg: { increment: 50 } },
      });
      const j = await tx.roastingJob.create({
        data: {
          jobNo: 'DEMO-RJ-2026-02',
          originId: harrar.id,
          lotId: harLot.id,
          machineId: roaster2?.id || null,
          assignedRoasterId: roasterUser.id,
          roastLevel: RoastLevel.DARK,
          targetWeightKg: 50,
          scheduledAt: new Date(Date.now() + 3600 * 1000 * 2),
          status: 'SCHEDULED',
          notes: '[DEMO] Harrar Dark roast for traditional & bold filter orders',
        },
      });
      await tx.roastingJobLot.create({
        data: { roastingJobId: j.id, inventoryLotId: harLot.id, quantityKg: 50, sequence: 1 },
      });
    });
  }

  // In-Progress Batch 3: Jimma Medium 60kg (using reserved 60kg on jimmaLot)
  if (!(await prisma.roastingJob.findUnique({ where: { jobNo: 'DEMO-RJ-2026-03' } }))) {
    const j3 = await prisma.roastingJob.create({
      data: {
        jobNo: 'DEMO-RJ-2026-03',
        originId: jimma.id,
        lotId: jimmaLot.id,
        machineId: roaster1?.id || null,
        assignedRoasterId: roasterUser.id,
        roastLevel: RoastLevel.MEDIUM,
        targetWeightKg: 60,
        scheduledAt: new Date(Date.now() - 15 * 60000),
        status: 'IN_PROGRESS',
        notes: '[DEMO] Jimma Medium roast currently in drum',
      },
    });
    await prisma.roastingJobLot.create({
      data: { roastingJobId: j3.id, inventoryLotId: jimmaLot.id, quantityKg: 60, sequence: 1 },
    });
    await prisma.roastingBatch.create({
      data: {
        batchNo: 'DEMO-RB-2026-03',
        roastingJobId: j3.id,
        greenInputKg: 60,
        roastLevel: RoastLevel.MEDIUM,
        temperature: 208,
        durationMinutes: 14,
        startedAt: new Date(Date.now() - 9 * 60000),
        status: 'IN_PROGRESS',
        notes: '[DEMO] First crack expected at 9:30, target drop 212°C',
      },
    });
  }

  // Completed Batch 4: Yirgacheffe Light (50kg -> 43.5kg, 87% yield) -> DEMO-LOT-RST-01
  if (yirLot && !(await prisma.roastingJob.findUnique({ where: { jobNo: 'DEMO-RJ-2026-04' } }))) {
    await prisma.$transaction(async (tx) => {
      const updatedYir = await tx.inventoryLot.update({
        where: { id: yirLot.id },
        data: { totalWeightKg: { decrement: 50 }, availableWeightKg: { decrement: 50 } },
      });
      const j4 = await tx.roastingJob.create({
        data: {
          jobNo: 'DEMO-RJ-2026-04',
          originId: yirgacheffe.id,
          lotId: yirLot.id,
          machineId: roaster1?.id || null,
          assignedRoasterId: roasterUser.id,
          roastLevel: RoastLevel.LIGHT,
          targetWeightKg: 50,
          status: 'COMPLETED',
          notes: '[DEMO] Yirgacheffe Light specialty roast',
        },
      });
      await tx.roastingJobLot.create({
        data: { roastingJobId: j4.id, inventoryLotId: yirLot.id, quantityKg: 50, sequence: 1 },
      });
      const outLot1 = await tx.inventoryLot.create({
        data: {
          lotNo: 'DEMO-LOT-RST-01',
          originId: yirgacheffe.id,
          warehouseId: roastedWh.id,
          type: 'ROASTED',
          roastLevel: RoastLevel.LIGHT,
          grade: 'SPECIALTY',
          totalWeightKg: 43.5,
          availableWeightKg: 43.5,
          reservedWeightKg: 0,
          isActive: true,
          notes: '[DEMO] Roasted from DEMO-RB-2026-04 (50 kg -> 43.5 kg, 87% yield)',
        },
      });
      await tx.roastingBatch.create({
        data: {
          batchNo: 'DEMO-RB-2026-04',
          roastingJobId: j4.id,
          greenInputKg: 50,
          roastedOutputKg: 43.5,
          yieldPercent: 87.0,
          roastLevel: RoastLevel.LIGHT,
          temperature: 199,
          durationMinutes: 12,
          startedAt: new Date(Date.now() - 3600 * 1000 * 4),
          completedAt: new Date(Date.now() - 3600 * 1000 * 3.8),
          status: 'COMPLETED',
          outputLotId: outLot1.id,
          notes: '[DEMO] Clean floral aroma, drop at 199°C',
        },
      });
      await tx.inventoryLedger.createMany({
        data: [
          { lotId: yirLot.id, type: 'OUT', quantity: 50, balanceAfter: updatedYir.totalWeightKg, reference: 'Roasting Batch: DEMO-RB-2026-04', notes: '[DEMO] Green coffee consumed' },
          { lotId: outLot1.id, type: 'IN', quantity: 43.5, balanceAfter: 43.5, reference: 'Roasting Batch: DEMO-RB-2026-04', notes: '[DEMO] Roasted coffee produced (87% yield)' },
        ],
      });
    });
  }

  // Completed Batch 5: Guji Natural Medium (60kg -> 51.0kg, 85% yield) -> DEMO-LOT-RST-02
  if (gujLot && !(await prisma.roastingJob.findUnique({ where: { jobNo: 'DEMO-RJ-2026-05' } }))) {
    await prisma.$transaction(async (tx) => {
      const updatedGuj = await tx.inventoryLot.update({
        where: { id: gujLot.id },
        data: { totalWeightKg: { decrement: 60 }, availableWeightKg: { decrement: 60 } },
      });
      const j5 = await tx.roastingJob.create({
        data: {
          jobNo: 'DEMO-RJ-2026-05',
          originId: guji.id,
          lotId: gujLot.id,
          machineId: roaster2?.id || null,
          assignedRoasterId: roasterUser.id,
          roastLevel: RoastLevel.MEDIUM,
          targetWeightKg: 60,
          status: 'COMPLETED',
          notes: '[DEMO] Guji Natural Medium roast',
        },
      });
      await tx.roastingJobLot.create({
        data: { roastingJobId: j5.id, inventoryLotId: gujLot.id, quantityKg: 60, sequence: 1 },
      });
      const outLot2 = await tx.inventoryLot.create({
        data: {
          lotNo: 'DEMO-LOT-RST-02',
          originId: guji.id,
          warehouseId: roastedWh.id,
          type: 'ROASTED',
          roastLevel: RoastLevel.MEDIUM,
          grade: 'GRADE_1',
          totalWeightKg: 51.0,
          availableWeightKg: 51.0,
          reservedWeightKg: 0,
          isActive: true,
          notes: '[DEMO] Roasted from DEMO-RB-2026-05 (60 kg -> 51.0 kg, 85% yield)',
        },
      });
      await tx.roastingBatch.create({
        data: {
          batchNo: 'DEMO-RB-2026-05',
          roastingJobId: j5.id,
          greenInputKg: 60,
          roastedOutputKg: 51.0,
          yieldPercent: 85.0,
          roastLevel: RoastLevel.MEDIUM,
          temperature: 210,
          durationMinutes: 14,
          startedAt: new Date(Date.now() - 3600 * 1000 * 2),
          completedAt: new Date(Date.now() - 3600 * 1000 * 1.75),
          status: 'COMPLETED',
          outputLotId: outLot2.id,
          notes: '[DEMO] Balanced berry & caramel notes',
        },
      });
      await tx.inventoryLedger.createMany({
        data: [
          { lotId: gujLot.id, type: 'OUT', quantity: 60, balanceAfter: updatedGuj.totalWeightKg, reference: 'Roasting Batch: DEMO-RB-2026-05', notes: '[DEMO] Green coffee consumed' },
          { lotId: outLot2.id, type: 'IN', quantity: 51.0, balanceAfter: 51.0, reference: 'Roasting Batch: DEMO-RB-2026-05', notes: '[DEMO] Roasted coffee produced (85% yield)' },
        ],
      });
    });
  }

  // 7. Demo Notification for Roaster
  const existingNotif = await prisma.notification.findFirst({
    where: { userId: roasterUser.id, title: 'Roasting Queue Ready — DEMO-RJ-2026-01' },
  });
  if (!existingNotif) {
    await prisma.notification.create({
      data: {
        userId: roasterUser.id,
        type: 'ORDER',
        title: 'Roasting Queue Ready — DEMO-RJ-2026-01',
        message: 'Bench Maji (MEDIUM_DARK) · 60 kg green coffee reserved and ready for roasting.',
        entityType: 'ROASTING_JOB',
        entityId: 'demo-rj-01',
      },
    });
  }

  console.log('🎉 Roaster Demo environment seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
