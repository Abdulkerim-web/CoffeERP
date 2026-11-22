const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function runGrindingMigration() {
  console.log('🚀 Running Grinding Workflow Migration on Supabase DB...\n');

  const statements = [
    // 1. grinding_jobs table
    `CREATE TABLE IF NOT EXISTS "grinding_jobs" (
      "id" TEXT NOT NULL,
      "jobNo" TEXT NOT NULL,
      "originId" TEXT NOT NULL,
      "roastLevel" "RoastLevel" NOT NULL,
      "grindSize" TEXT,
      "machineId" TEXT,
      "assignedOperatorId" TEXT,
      "plannedInputKg" DOUBLE PRECISION NOT NULL,
      "actualInputKg" DOUBLE PRECISION,
      "actualOutputKg" DOUBLE PRECISION,
      "lossKg" DOUBLE PRECISION,
      "yieldPercent" DOUBLE PRECISION,
      "lossPercent" DOUBLE PRECISION,
      "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
      "scheduledAt" TIMESTAMP(3),
      "startedAt" TIMESTAMP(3),
      "completedAt" TIMESTAMP(3),
      "notes" TEXT,
      "outputLotId" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "grinding_jobs_pkey" PRIMARY KEY ("id")
    )`,

    // Indexes on grinding_jobs
    `CREATE UNIQUE INDEX IF NOT EXISTS "grinding_jobs_jobNo_key" ON "grinding_jobs"("jobNo")`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "grinding_jobs_outputLotId_key" ON "grinding_jobs"("outputLotId")`,

    // FK originId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grinding_jobs_originId_fkey') THEN
        ALTER TABLE "grinding_jobs" ADD CONSTRAINT "grinding_jobs_originId_fkey" FOREIGN KEY ("originId") REFERENCES "coffee_origins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // FK outputLotId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grinding_jobs_outputLotId_fkey') THEN
        ALTER TABLE "grinding_jobs" ADD CONSTRAINT "grinding_jobs_outputLotId_fkey" FOREIGN KEY ("outputLotId") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // FK machineId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grinding_jobs_machineId_fkey') THEN
        ALTER TABLE "grinding_jobs" ADD CONSTRAINT "grinding_jobs_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "machines"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // FK assignedOperatorId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grinding_jobs_assignedOperatorId_fkey') THEN
        ALTER TABLE "grinding_jobs" ADD CONSTRAINT "grinding_jobs_assignedOperatorId_fkey" FOREIGN KEY ("assignedOperatorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // 2. grinding_job_lots table
    `CREATE TABLE IF NOT EXISTS "grinding_job_lots" (
      "id" TEXT NOT NULL,
      "grindingJobId" TEXT NOT NULL,
      "inventoryLotId" TEXT NOT NULL,
      "allocatedKg" DOUBLE PRECISION NOT NULL,
      "consumedKg" DOUBLE PRECISION,
      "sequence" INTEGER NOT NULL DEFAULT 1,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "grinding_job_lots_pkey" PRIMARY KEY ("id")
    )`,

    `CREATE UNIQUE INDEX IF NOT EXISTS "grinding_job_lots_job_lot_key" ON "grinding_job_lots"("grindingJobId", "inventoryLotId")`,

    // FK grindingJobId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grinding_job_lots_grindingJobId_fkey') THEN
        ALTER TABLE "grinding_job_lots" ADD CONSTRAINT "grinding_job_lots_grindingJobId_fkey" FOREIGN KEY ("grindingJobId") REFERENCES "grinding_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // FK inventoryLotId
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grinding_job_lots_inventoryLotId_fkey') THEN
        ALTER TABLE "grinding_job_lots" ADD CONSTRAINT "grinding_job_lots_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // 3. Upsert WH-GROUND warehouse
    `INSERT INTO "warehouses" ("id", "code", "name", "type", "address", "isActive", "createdAt", "updatedAt")
     VALUES (gen_random_uuid()::text, 'WH-GROUND', 'Ground Coffee Store', 'GROUND_COFFEE', 'Main Facility - Block B2', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT ("code") DO NOTHING`
  ];

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    console.log(`Executing statement [${i + 1}/${statements.length}]...`);
    await prisma.$executeRawUnsafe(stmt);
  }

  console.log('\n✅ Grinding database migration successfully executed on Supabase DB!');

  // Verify created structures
  const grindingJobsCheck = await prisma.$queryRaw`SELECT count(*) FROM "grinding_jobs"`;
  const grindingJobLotsCheck = await prisma.$queryRaw`SELECT count(*) FROM "grinding_job_lots"`;
  const whGround = await prisma.$queryRaw`SELECT * FROM "warehouses" WHERE code = 'WH-GROUND'`;

  console.log('Verification:');
  console.log(' - grinding_jobs count:', grindingJobsCheck);
  console.log(' - grinding_job_lots count:', grindingJobLotsCheck);
  console.log(' - WH-GROUND warehouse:', whGround);
}

runGrindingMigration()
  .catch((err) => {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

