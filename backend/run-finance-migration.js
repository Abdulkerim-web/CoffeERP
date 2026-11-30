const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function runFinanceMigration() {
  console.log('🚀 Running Finance & Accounting Integration Migration on Supabase DB...\n');

  const statements = [
    // 1. Extend PaymentStatus enum
    `ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'DISPUTED'`,

    // 2. Create supplier_payables table
    `CREATE TABLE IF NOT EXISTS "supplier_payables" (
        "id" TEXT NOT NULL,
        "payableNo" TEXT NOT NULL,
        "supplierId" TEXT NOT NULL,
        "purchaseOrderId" TEXT,
        "receivingRecordId" TEXT,
        "invoiceNo" TEXT,
        "acceptedQuantityKg" DOUBLE PRECISION NOT NULL,
        "agreedPricePerKg" DOUBLE PRECISION NOT NULL,
        "totalAmount" DOUBLE PRECISION NOT NULL,
        "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
        "balance" DOUBLE PRECISION NOT NULL,
        "currency" TEXT NOT NULL DEFAULT 'ETB',
        "dueDate" TIMESTAMP(3) NOT NULL,
        "status" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "supplier_payables_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "supplier_payables_payableNo_key" UNIQUE ("payableNo"),
        CONSTRAINT "supplier_payables_receivingRecordId_key" UNIQUE ("receivingRecordId")
    )`,

    // FKs on supplier_payables
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payables_supplierId_fkey') THEN
        ALTER TABLE "supplier_payables" ADD CONSTRAINT "supplier_payables_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payables_purchaseOrderId_fkey') THEN
        ALTER TABLE "supplier_payables" ADD CONSTRAINT "supplier_payables_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payables_receivingRecordId_fkey') THEN
        ALTER TABLE "supplier_payables" ADD CONSTRAINT "supplier_payables_receivingRecordId_fkey" FOREIGN KEY ("receivingRecordId") REFERENCES "receiving_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `CREATE INDEX IF NOT EXISTS "idx_supplier_payables_supplierId_status" ON "supplier_payables"("supplierId", "status")`,
    `CREATE INDEX IF NOT EXISTS "idx_supplier_payables_dueDate" ON "supplier_payables"("dueDate")`,

    // 3. Create supplier_payments table
    `CREATE TABLE IF NOT EXISTS "supplier_payments" (
        "id" TEXT NOT NULL,
        "paymentNo" TEXT NOT NULL,
        "supplierId" TEXT NOT NULL,
        "payableId" TEXT NOT NULL,
        "amount" DOUBLE PRECISION NOT NULL,
        "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "method" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
        "bankAccountId" TEXT,
        "bankTxRef" TEXT,
        "reference" TEXT,
        "recordedById" TEXT NOT NULL,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "supplier_payments_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "supplier_payments_paymentNo_key" UNIQUE ("paymentNo")
    )`,

    // FKs on supplier_payments
    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_supplierId_fkey') THEN
        ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_payableId_fkey') THEN
        ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_payableId_fkey" FOREIGN KEY ("payableId") REFERENCES "supplier_payables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_bankAccountId_fkey') THEN
        ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_payments_recordedById_fkey') THEN
        ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
      END IF;
    END $$;`,

    `CREATE INDEX IF NOT EXISTS "idx_supplier_payments_supplierId" ON "supplier_payments"("supplierId")`,
    `CREATE INDEX IF NOT EXISTS "idx_supplier_payments_payableId" ON "supplier_payments"("payableId")`,
    `CREATE INDEX IF NOT EXISTS "idx_supplier_payments_paymentDate" ON "supplier_payments"("paymentDate")`,

    // 4. Enhance expense_records table
    `ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "bankAccountId" TEXT`,
    `ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT DEFAULT 'BANK_TRANSFER'`,
    `ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "bankTxRef" TEXT`,

    `DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expense_records_bankAccountId_fkey') THEN
        ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;`,

    // 5. Indexes on customer_receivables
    `CREATE INDEX IF NOT EXISTS "idx_customer_receivables_customerId_status" ON "customer_receivables"("customerId", "status")`,
    `CREATE INDEX IF NOT EXISTS "idx_customer_receivables_dueDate" ON "customer_receivables"("dueDate")`,
  ];

  let successCount = 0;
  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    try {
      await prisma.$executeRawUnsafe(stmt);
      successCount++;
      console.log(`  [${i + 1}/${statements.length}] Success: ${stmt.slice(0, 60).replace(/\n/g, ' ')}...`);
    } catch (err) {
      console.warn(`  [${i + 1}/${statements.length}] Notice: ${err.message}`);
    }
  }

  console.log(`\n✅ Finance migration completed! ${successCount}/${statements.length} statements executed successfully.`);
  await prisma.$disconnect();
}

runFinanceMigration().catch(console.error);

