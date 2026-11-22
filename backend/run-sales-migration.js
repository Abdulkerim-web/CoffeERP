const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function runSalesMigration() {
  console.log('🚀 Running Sales & Customer Order Workflow Migration on Supabase DB...\n');

  const statements = [
    // 1. OrderStatus enum additions
    `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PENDING_APPROVAL'`,
    `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'APPROVED'`,
    `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'REJECTED'`,
    `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'RESERVED'`,
    `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_FULFILLED'`,
    `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'FULFILLED'`,

    // 2. Enhance orders table
    `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "approvedById" TEXT`,
    `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3)`,
    `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT`,
    `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "rejectedAt" TIMESTAMP(3)`,
    `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "rejectedById" TEXT`,
    `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "paymentTerms" TEXT DEFAULT 'NET_30'`,
    `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "customerInstructions" TEXT`,

    // FKs on orders
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_approvedById_fkey') THEN
        ALTER TABLE "orders" ADD CONSTRAINT "orders_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_rejectedById_fkey') THEN
        ALTER TABLE "orders" ADD CONSTRAINT "orders_rejectedById_fkey" FOREIGN KEY ("rejectedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `CREATE INDEX IF NOT EXISTS "idx_orders_status" ON "orders"("status")`,
    `CREATE INDEX IF NOT EXISTS "idx_orders_customerId" ON "orders"("customerId")`,
    `CREATE INDEX IF NOT EXISTS "idx_orders_createdById" ON "orders"("createdById")`,

    // 3. Enhance order_line_items
    `ALTER TABLE "order_line_items" ADD COLUMN IF NOT EXISTS "productForm" TEXT DEFAULT 'WHOLE_BEAN'`,
    `ALTER TABLE "order_line_items" ADD COLUMN IF NOT EXISTS "packagingMaterialId" TEXT`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_line_items_packagingMaterialId_fkey') THEN
        ALTER TABLE "order_line_items" ADD CONSTRAINT "order_line_items_packagingMaterialId_fkey" FOREIGN KEY ("packagingMaterialId") REFERENCES "packing_materials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `CREATE INDEX IF NOT EXISTS "idx_order_line_items_orderId" ON "order_line_items"("orderId")`,

    // 4. Enhance inventory_reservations with packageCount
    `ALTER TABLE "inventory_reservations" ADD COLUMN IF NOT EXISTS "packageCount" INTEGER`,
    `CREATE INDEX IF NOT EXISTS "idx_inventory_reservations_lotId" ON "inventory_reservations"("lotId")`,
    `CREATE INDEX IF NOT EXISTS "idx_inventory_reservations_orderId" ON "inventory_reservations"("orderId")`,

    // 5. Enhance customers table with contactPerson and creditStatus
    `ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "contactPerson" TEXT`,
    `ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "creditStatus" TEXT DEFAULT 'GOOD_STANDING'`,
    `CREATE INDEX IF NOT EXISTS "idx_customers_name" ON "customers"("name")`,
    `CREATE INDEX IF NOT EXISTS "idx_customers_phone" ON "customers"("phone")`
  ];

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    try {
      await prisma.$executeRawUnsafe(stmt);
      console.log(`[${i + 1}/${statements.length}] SUCCESS: ${stmt.slice(0, 70)}...`);
    } catch (err) {
      if (err.message && (err.message.includes('already exists') || err.message.includes('duplicate'))) {
        console.log(`[${i + 1}/${statements.length}] NOTICE (already exists): ${stmt.slice(0, 60)}...`);
      } else {
        console.error(`[${i + 1}/${statements.length}] ERROR on: ${stmt}\n`, err.message);
        throw err;
      }
    }
  }

  console.log('\n✨ Sales Workflow migration executed cleanly on Supabase PostgreSQL!');
  await prisma.$disconnect();
}

runSalesMigration().catch((e) => {
  console.error('Fatal error during migration:', e);
  process.exit(1);
});
