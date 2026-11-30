-- ============================================================================
-- Migration: Sales Representative Management & Commission System
-- Idempotent, non-destructive extension of Flavor Coffee ERP
-- ============================================================================

-- 1. Create CommissionStatus enum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CommissionStatus') THEN
        CREATE TYPE "CommissionStatus" AS ENUM ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'REVERSED');
    END IF;
END $$;

-- 2. Create sales_representatives table
CREATE TABLE IF NOT EXISTS "sales_representatives" (
    "id"                TEXT NOT NULL,
    "repCode"           TEXT NOT NULL,
    "fullName"          TEXT NOT NULL,
    "phone"             TEXT NOT NULL,
    "additionalContact" TEXT,
    "address"           TEXT,
    "notes"             TEXT,
    "idDocumentPath"    TEXT,
    "idDocumentName"    TEXT,
    "idDocumentMime"    TEXT,
    "status"            "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "registeredAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById"       TEXT,
    "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_representatives_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sales_representatives_repCode_key" UNIQUE ("repCode")
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_representatives_createdById_fkey') THEN
        ALTER TABLE "sales_representatives"
            ADD CONSTRAINT "sales_representatives_createdById_fkey"
            FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "sales_representatives_status_idx" ON "sales_representatives"("status");
CREATE INDEX IF NOT EXISTS "sales_representatives_fullName_idx" ON "sales_representatives"("fullName");

-- 3. Add nullable sales_representative_id to customers (existing customers remain NULL = Direct/Legacy)
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "sales_representative_id" TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customers_sales_representative_id_fkey') THEN
        ALTER TABLE "customers"
            ADD CONSTRAINT "customers_sales_representative_id_fkey"
            FOREIGN KEY ("sales_representative_id") REFERENCES "sales_representatives"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "customers_sales_representative_id_idx" ON "customers"("sales_representative_id");

-- 4. Add nullable sales_representative_id and salesRepCodeEntered to customer_registration_applications
ALTER TABLE "customer_registration_applications" ADD COLUMN IF NOT EXISTS "sales_representative_id" TEXT;
ALTER TABLE "customer_registration_applications" ADD COLUMN IF NOT EXISTS "salesRepCodeEntered" TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customer_registration_applications_sales_representative_id_fkey') THEN
        ALTER TABLE "customer_registration_applications"
            ADD CONSTRAINT "customer_registration_applications_sales_representative_id_fkey"
            FOREIGN KEY ("sales_representative_id") REFERENCES "sales_representatives"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "customer_registration_applications_sales_representative_id_idx" ON "customer_registration_applications"("sales_representative_id");

-- 5. Create customer_attribution_audits table
CREATE TABLE IF NOT EXISTS "customer_attribution_audits" (
    "id"                 TEXT NOT NULL,
    "customerId"         TEXT NOT NULL,
    "previousSalesRepId" TEXT,
    "newSalesRepId"      TEXT,
    "reason"             TEXT NOT NULL,
    "correctedById"      TEXT NOT NULL,
    "correctedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_attribution_audits_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customer_attribution_audits_customerId_fkey') THEN
        ALTER TABLE "customer_attribution_audits"
            ADD CONSTRAINT "customer_attribution_audits_customerId_fkey"
            FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customer_attribution_audits_previousSalesRepId_fkey') THEN
        ALTER TABLE "customer_attribution_audits"
            ADD CONSTRAINT "customer_attribution_audits_previousSalesRepId_fkey"
            FOREIGN KEY ("previousSalesRepId") REFERENCES "sales_representatives"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customer_attribution_audits_newSalesRepId_fkey') THEN
        ALTER TABLE "customer_attribution_audits"
            ADD CONSTRAINT "customer_attribution_audits_newSalesRepId_fkey"
            FOREIGN KEY ("newSalesRepId") REFERENCES "sales_representatives"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customer_attribution_audits_correctedById_fkey') THEN
        ALTER TABLE "customer_attribution_audits"
            ADD CONSTRAINT "customer_attribution_audits_correctedById_fkey"
            FOREIGN KEY ("correctedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "customer_attribution_audits_customerId_idx" ON "customer_attribution_audits"("customerId");

-- 6. Create sales_commissions table
CREATE TABLE IF NOT EXISTS "sales_commissions" (
    "id"                    TEXT NOT NULL,
    "commissionNo"          TEXT NOT NULL,
    "salesRepresentativeId" TEXT NOT NULL,
    "customerId"            TEXT NOT NULL,
    "paymentTransactionId"  TEXT NOT NULL,
    "receivableId"          TEXT NOT NULL,
    "paymentDate"           TIMESTAMP(3) NOT NULL,
    "paymentAmount"         DECIMAL(14,2) NOT NULL,
    "commissionRate"        DECIMAL(5,4) NOT NULL,
    "commissionAmount"      DECIMAL(14,2) NOT NULL,
    "paidAmount"            DECIMAL(14,2) NOT NULL DEFAULT 0,
    "outstandingAmount"     DECIMAL(14,2) NOT NULL,
    "status"                "CommissionStatus" NOT NULL DEFAULT 'UNPAID',
    "reversedAt"            TIMESTAMP(3),
    "reversalReason"        TEXT,
    "reversedById"          TEXT,
    "createdAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_commissions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sales_commissions_commissionNo_key" UNIQUE ("commissionNo"),
    CONSTRAINT "sales_commissions_paymentTransactionId_key" UNIQUE ("paymentTransactionId")
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_commissions_salesRepresentativeId_fkey') THEN
        ALTER TABLE "sales_commissions"
            ADD CONSTRAINT "sales_commissions_salesRepresentativeId_fkey"
            FOREIGN KEY ("salesRepresentativeId") REFERENCES "sales_representatives"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_commissions_customerId_fkey') THEN
        ALTER TABLE "sales_commissions"
            ADD CONSTRAINT "sales_commissions_customerId_fkey"
            FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_commissions_paymentTransactionId_fkey') THEN
        ALTER TABLE "sales_commissions"
            ADD CONSTRAINT "sales_commissions_paymentTransactionId_fkey"
            FOREIGN KEY ("paymentTransactionId") REFERENCES "payment_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_commissions_receivableId_fkey') THEN
        ALTER TABLE "sales_commissions"
            ADD CONSTRAINT "sales_commissions_receivableId_fkey"
            FOREIGN KEY ("receivableId") REFERENCES "customer_receivables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_commissions_reversedById_fkey') THEN
        ALTER TABLE "sales_commissions"
            ADD CONSTRAINT "sales_commissions_reversedById_fkey"
            FOREIGN KEY ("reversedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "sales_commissions_salesRepresentativeId_status_idx" ON "sales_commissions"("salesRepresentativeId", "status");
CREATE INDEX IF NOT EXISTS "sales_commissions_customerId_idx" ON "sales_commissions"("customerId");
CREATE INDEX IF NOT EXISTS "sales_commissions_paymentDate_idx" ON "sales_commissions"("paymentDate");

-- 7. Create sales_commission_payments table
CREATE TABLE IF NOT EXISTS "sales_commission_payments" (
    "id"                    TEXT NOT NULL,
    "settlementNo"          TEXT NOT NULL,
    "salesRepresentativeId" TEXT NOT NULL,
    "totalAmount"           DECIMAL(14,2) NOT NULL,
    "paymentMethod"         TEXT NOT NULL,
    "reference"             TEXT,
    "notes"                 TEXT,
    "paymentDate"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedById"          TEXT NOT NULL,
    "createdAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_commission_payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sales_commission_payments_settlementNo_key" UNIQUE ("settlementNo")
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_commission_payments_salesRepresentativeId_fkey') THEN
        ALTER TABLE "sales_commission_payments"
            ADD CONSTRAINT "sales_commission_payments_salesRepresentativeId_fkey"
            FOREIGN KEY ("salesRepresentativeId") REFERENCES "sales_representatives"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_commission_payments_recordedById_fkey') THEN
        ALTER TABLE "sales_commission_payments"
            ADD CONSTRAINT "sales_commission_payments_recordedById_fkey"
            FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "sales_commission_payments_salesRepresentativeId_idx" ON "sales_commission_payments"("salesRepresentativeId");
CREATE INDEX IF NOT EXISTS "sales_commission_payments_paymentDate_idx" ON "sales_commission_payments"("paymentDate");

-- 8. Create commission_payment_allocations table
CREATE TABLE IF NOT EXISTS "commission_payment_allocations" (
    "id"                  TEXT NOT NULL,
    "commissionPaymentId" TEXT NOT NULL,
    "salesCommissionId"   TEXT NOT NULL,
    "allocatedAmount"     DECIMAL(14,2) NOT NULL,
    "createdAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commission_payment_allocations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "commission_payment_allocations_commissionPaymentId_salesCommissionId_key" UNIQUE ("commissionPaymentId", "salesCommissionId")
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'commission_payment_allocations_commissionPaymentId_fkey') THEN
        ALTER TABLE "commission_payment_allocations"
            ADD CONSTRAINT "commission_payment_allocations_commissionPaymentId_fkey"
            FOREIGN KEY ("commissionPaymentId") REFERENCES "sales_commission_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'commission_payment_allocations_salesCommissionId_fkey') THEN
        ALTER TABLE "commission_payment_allocations"
            ADD CONSTRAINT "commission_payment_allocations_salesCommissionId_fkey"
            FOREIGN KEY ("salesCommissionId") REFERENCES "sales_commissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "commission_payment_allocations_salesCommissionId_idx" ON "commission_payment_allocations"("salesCommissionId");
