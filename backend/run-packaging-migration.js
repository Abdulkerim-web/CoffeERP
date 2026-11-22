const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function runPackagingMigration() {
  console.log('🚀 Running Packaging & Finished Goods Workflow Migration on Supabase DB...\n');

  const statements = [
    // 1. Alter packing_jobs
    `ALTER TABLE "packing_jobs" ALTER COLUMN "roastingBatchId" DROP NOT NULL`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "productForm" TEXT NOT NULL DEFAULT 'WHOLE_BEAN'`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "originId" TEXT`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "roastLevel" "RoastLevel"`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "materialId" TEXT`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "plannedQuantity" INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "actualQuantity" INTEGER`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "damagedPackages" INTEGER DEFAULT 0`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "actualCoffeeConsumedKg" DOUBLE PRECISION`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "actualPackagedWeightKg" DOUBLE PRECISION`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "coffeeLossKg" DOUBLE PRECISION`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "yieldPercent" DOUBLE PRECISION`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "lossPercent" DOUBLE PRECISION`,
    `ALTER TABLE "packing_jobs" ADD COLUMN IF NOT EXISTS "outputLotId" TEXT`,

    // Unique index on outputLotId
    `CREATE UNIQUE INDEX IF NOT EXISTS "packing_jobs_outputLotId_key" ON "packing_jobs"("outputLotId")`,

    // FK originId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'packing_jobs_originId_fkey') THEN
        ALTER TABLE "packing_jobs" ADD CONSTRAINT "packing_jobs_originId_fkey" FOREIGN KEY ("originId") REFERENCES "coffee_origins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // FK materialId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'packing_jobs_materialId_fkey') THEN
        ALTER TABLE "packing_jobs" ADD CONSTRAINT "packing_jobs_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "packing_materials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // FK outputLotId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'packing_jobs_outputLotId_fkey') THEN
        ALTER TABLE "packing_jobs" ADD CONSTRAINT "packing_jobs_outputLotId_fkey" FOREIGN KEY ("outputLotId") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // 2. packing_job_lots table
    `CREATE TABLE IF NOT EXISTS "packing_job_lots" (
      "id" TEXT NOT NULL,
      "packingJobId" TEXT NOT NULL,
      "inventoryLotId" TEXT NOT NULL,
      "allocatedKg" DOUBLE PRECISION NOT NULL,
      "consumedKg" DOUBLE PRECISION,
      "sequence" INTEGER NOT NULL DEFAULT 1,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "packing_job_lots_pkey" PRIMARY KEY ("id")
    )`,

    `CREATE UNIQUE INDEX IF NOT EXISTS "packing_job_lots_job_lot_key" ON "packing_job_lots"("packingJobId", "inventoryLotId")`,

    // FK packingJobId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'packing_job_lots_packingJobId_fkey') THEN
        ALTER TABLE "packing_job_lots" ADD CONSTRAINT "packing_job_lots_packingJobId_fkey" FOREIGN KEY ("packingJobId") REFERENCES "packing_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // FK inventoryLotId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'packing_job_lots_inventoryLotId_fkey') THEN
        ALTER TABLE "packing_job_lots" ADD CONSTRAINT "packing_job_lots_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // 3. inventory_lots additions
    `ALTER TABLE "inventory_lots" ADD COLUMN IF NOT EXISTS "productForm" TEXT`,
    `ALTER TABLE "inventory_lots" ADD COLUMN IF NOT EXISTS "packageSizeId" TEXT`,
    `ALTER TABLE "inventory_lots" ADD COLUMN IF NOT EXISTS "packagingMaterialId" TEXT`,
    `ALTER TABLE "inventory_lots" ADD COLUMN IF NOT EXISTS "packageCount" INTEGER`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_lots_packageSizeId_fkey') THEN
        ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_packageSizeId_fkey" FOREIGN KEY ("packageSizeId") REFERENCES "package_sizes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_lots_packagingMaterialId_fkey') THEN
        ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_packagingMaterialId_fkey" FOREIGN KEY ("packagingMaterialId") REFERENCES "packing_materials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // 4. Warehouse WH-FINISHED
    `INSERT INTO "warehouses" ("id", "code", "name", "type", "address", "isActive", "createdAt", "updatedAt")
     VALUES (gen_random_uuid()::text, 'WH-FINISHED', 'Finished Goods Store', 'FINISHED_GOODS', 'Main Facility - Bay 4', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT ("code") DO NOTHING`,

    // 5. Seed Established Packaging Materials
    `INSERT INTO "packing_materials" ("id", "name", "unit", "stockQty", "reorderLevel", "unitCost", "isActive", "createdAt", "updatedAt")
     VALUES 
       (gen_random_uuid()::text, 'Transparent plastic packaging', 'bags', 5000, 500, 15.0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       (gen_random_uuid()::text, 'Standard packaging', 'bags', 5000, 500, 25.0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT DO NOTHING`
  ];

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    console.log(`Executing statement [${i + 1}/${statements.length}]...`);
    await prisma.$executeRawUnsafe(stmt);
  }

  console.log('\n✅ Packaging & Finished Goods database migration successfully executed on Supabase DB!');

  // Verification queries
  const wh = await prisma.$queryRaw`SELECT code, name, type FROM "warehouses" WHERE code = 'WH-FINISHED'`;
  const mats = await prisma.$queryRaw`SELECT name, unit, "stockQty", "unitCost" FROM "packing_materials"`;
  console.log('Verification:');
  console.log(' - WH-FINISHED warehouse:', wh);
  console.log(' - Packaging materials seeded:', mats);
}

runPackagingMigration()
  .catch((err) => {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

