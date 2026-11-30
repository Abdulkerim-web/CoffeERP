-- Migration: End-to-End Order Fulfillment, Warehouse Handover, Delivery, Customer Acceptance & Payment Verification

DO $$ BEGIN
  CREATE TYPE "FulfillmentPathType" AS ENUM ('GREEN_DIRECT', 'ROASTED_PRODUCTION');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "FulfillmentStatus" AS ENUM (
    'AWAITING_PRODUCTION',
    'AWAITING_PREPARATION',
    'PREPARATION_IN_PROGRESS',
    'SUBMITTED_FOR_REVIEW',
    'RETURNED_FOR_CORRECTION',
    'PREPARATION_APPROVED',
    'DRIVER_ASSIGNED',
    'HANDOVER_DISPUTED',
    'HANDOVER_CONFIRMED',
    'IN_TRANSIT',
    'POD_SUBMITTED',
    'CUSTOMER_ACCEPTED',
    'CUSTOMER_DISPUTED',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "HandoverStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DISPUTED', 'RESOLVED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "DiscrepancyStatus" AS ENUM ('OPEN', 'RESOLVED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CustomerAcceptanceStatus" AS ENUM ('PENDING', 'ACCEPTED', 'PROBLEM_REPORTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentSubmissionStatus" AS ENUM (
    'PENDING_MANAGER_REVIEW',
    'RETURNED_FOR_CORRECTION',
    'REJECTED',
    'APPROVED_FOR_FINANCE',
    'POSTED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "order_fulfillments" (
  "id" TEXT NOT NULL,
  "fulfillmentNo" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "pathType" "FulfillmentPathType" NOT NULL,
  "status" "FulfillmentStatus" NOT NULL DEFAULT 'AWAITING_PREPARATION',
  "orderedQtyKg" DOUBLE PRECISION NOT NULL,
  "preparedQtyKg" DOUBLE PRECISION,
  "grossWeightKg" DOUBLE PRECISION,
  "tareWeightKg" DOUBLE PRECISION,
  "netWeightKg" DOUBLE PRECISION,
  "bagCount" INTEGER,
  "bagDetails" TEXT,
  "lotAllocations" JSONB,
  "prepNotes" TEXT,
  "prepPhotos" JSONB,
  "storekeeperId" TEXT,
  "preparedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "returnReason" TEXT,
  "approvedAt" TIMESTAMP(3),
  "revisionCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "order_fulfillments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "order_fulfillments_fulfillmentNo_key" ON "order_fulfillments"("fulfillmentNo");
CREATE UNIQUE INDEX IF NOT EXISTS "order_fulfillments_orderId_key" ON "order_fulfillments"("orderId");
CREATE INDEX IF NOT EXISTS "order_fulfillments_status_idx" ON "order_fulfillments"("status");
CREATE INDEX IF NOT EXISTS "order_fulfillments_pathType_idx" ON "order_fulfillments"("pathType");

ALTER TABLE "order_fulfillments" DROP CONSTRAINT IF EXISTS "order_fulfillments_orderId_fkey";
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "order_fulfillments" DROP CONSTRAINT IF EXISTS "order_fulfillments_storekeeperId_fkey";
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_storekeeperId_fkey" FOREIGN KEY ("storekeeperId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "order_fulfillments" DROP CONSTRAINT IF EXISTS "order_fulfillments_reviewedById_fkey";
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "fulfillment_revisions" (
  "id" TEXT NOT NULL,
  "fulfillmentId" TEXT NOT NULL,
  "revisionNumber" INTEGER NOT NULL,
  "action" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "preparedQtyKg" DOUBLE PRECISION,
  "grossWeightKg" DOUBLE PRECISION,
  "tareWeightKg" DOUBLE PRECISION,
  "netWeightKg" DOUBLE PRECISION,
  "bagCount" INTEGER,
  "bagDetails" TEXT,
  "lotAllocations" JSONB,
  "notes" TEXT,
  "photos" JSONB,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fulfillment_revisions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "fulfillment_revisions_fulfillmentId_idx" ON "fulfillment_revisions"("fulfillmentId");
ALTER TABLE "fulfillment_revisions" DROP CONSTRAINT IF EXISTS "fulfillment_revisions_fulfillmentId_fkey";
ALTER TABLE "fulfillment_revisions" ADD CONSTRAINT "fulfillment_revisions_fulfillmentId_fkey" FOREIGN KEY ("fulfillmentId") REFERENCES "order_fulfillments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "fulfillment_revisions" DROP CONSTRAINT IF EXISTS "fulfillment_revisions_actorId_fkey";
ALTER TABLE "fulfillment_revisions" ADD CONSTRAINT "fulfillment_revisions_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "fulfillmentId" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "declaredWeightKg" DOUBLE PRECISION;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "driverReceivedWeightKg" DOUBLE PRECISION;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "handoverStatus" "HandoverStatus" DEFAULT 'PENDING';
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "handoverConfirmedAt" TIMESTAMP(3);
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "handoverNotes" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "handoverPhotoUrl" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "podSignatureData" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "podDocumentUrl" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "podNotes" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "deliveredQtyKg" DOUBLE PRECISION;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "podSubmittedAt" TIMESTAMP(3);
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerAcceptanceStatus" "CustomerAcceptanceStatus" DEFAULT 'PENDING';
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerAcceptedAt" TIMESTAMP(3);
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerAcceptedById" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerAcceptedQtyKg" DOUBLE PRECISION;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerAcceptanceNotes" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerProblemCategory" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerProblemDetails" TEXT;
ALTER TABLE "delivery_records" ADD COLUMN IF NOT EXISTS "customerProblemPhotoUrl" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "delivery_records_fulfillmentId_key" ON "delivery_records"("fulfillmentId");
ALTER TABLE "delivery_records" DROP CONSTRAINT IF EXISTS "delivery_records_fulfillmentId_fkey";
ALTER TABLE "delivery_records" ADD CONSTRAINT "delivery_records_fulfillmentId_fkey" FOREIGN KEY ("fulfillmentId") REFERENCES "order_fulfillments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "delivery_records" DROP CONSTRAINT IF EXISTS "delivery_records_customerAcceptedById_fkey";
ALTER TABLE "delivery_records" ADD CONSTRAINT "delivery_records_customerAcceptedById_fkey" FOREIGN KEY ("customerAcceptedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "handover_discrepancies" (
  "id" TEXT NOT NULL,
  "discrepancyNo" TEXT NOT NULL,
  "deliveryId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "fulfillmentId" TEXT NOT NULL,
  "declaredWeightKg" DOUBLE PRECISION NOT NULL,
  "receivedWeightKg" DOUBLE PRECISION NOT NULL,
  "differenceKg" DOUBLE PRECISION NOT NULL,
  "reportedById" TEXT NOT NULL,
  "reportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "explanation" TEXT,
  "evidenceUrl" TEXT,
  "status" "DiscrepancyStatus" NOT NULL DEFAULT 'OPEN',
  "resolvedById" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "resolutionOutcome" TEXT,
  "authorizedQtyKg" DOUBLE PRECISION,
  "resolutionReason" TEXT,
  "resolutionNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "handover_discrepancies_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "handover_discrepancies_discrepancyNo_key" ON "handover_discrepancies"("discrepancyNo");
CREATE INDEX IF NOT EXISTS "handover_discrepancies_status_idx" ON "handover_discrepancies"("status");
CREATE INDEX IF NOT EXISTS "handover_discrepancies_deliveryId_idx" ON "handover_discrepancies"("deliveryId");
ALTER TABLE "handover_discrepancies" DROP CONSTRAINT IF EXISTS "handover_discrepancies_deliveryId_fkey";
ALTER TABLE "handover_discrepancies" ADD CONSTRAINT "handover_discrepancies_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "delivery_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "handover_discrepancies" DROP CONSTRAINT IF EXISTS "handover_discrepancies_fulfillmentId_fkey";
ALTER TABLE "handover_discrepancies" ADD CONSTRAINT "handover_discrepancies_fulfillmentId_fkey" FOREIGN KEY ("fulfillmentId") REFERENCES "order_fulfillments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "handover_discrepancies" DROP CONSTRAINT IF EXISTS "handover_discrepancies_reportedById_fkey";
ALTER TABLE "handover_discrepancies" ADD CONSTRAINT "handover_discrepancies_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "handover_discrepancies" DROP CONSTRAINT IF EXISTS "handover_discrepancies_resolvedById_fkey";
ALTER TABLE "handover_discrepancies" ADD CONSTRAINT "handover_discrepancies_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "customer_payment_submissions" (
  "id" TEXT NOT NULL,
  "submissionNo" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "receivableId" TEXT,
  "submittedAmount" DOUBLE PRECISION NOT NULL,
  "paymentMethod" TEXT NOT NULL,
  "paymentDate" TIMESTAMP(3) NOT NULL,
  "bankReference" TEXT,
  "notes" TEXT,
  "receiptUrl" TEXT NOT NULL,
  "receiptName" TEXT,
  "status" "PaymentSubmissionStatus" NOT NULL DEFAULT 'PENDING_MANAGER_REVIEW',
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNotes" TEXT,
  "rejectionReason" TEXT,
  "postedById" TEXT,
  "postedAt" TIMESTAMP(3),
  "bankAccountId" TEXT,
  "paymentTransactionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "customer_payment_submissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "customer_payment_submissions_submissionNo_key" ON "customer_payment_submissions"("submissionNo");
CREATE UNIQUE INDEX IF NOT EXISTS "customer_payment_submissions_paymentTransactionId_key" ON "customer_payment_submissions"("paymentTransactionId");
CREATE INDEX IF NOT EXISTS "customer_payment_submissions_status_idx" ON "customer_payment_submissions"("status");
CREATE INDEX IF NOT EXISTS "customer_payment_submissions_customerId_idx" ON "customer_payment_submissions"("customerId");
CREATE INDEX IF NOT EXISTS "customer_payment_submissions_orderId_idx" ON "customer_payment_submissions"("orderId");

ALTER TABLE "customer_payment_submissions" DROP CONSTRAINT IF EXISTS "customer_payment_submissions_customerId_fkey";
ALTER TABLE "customer_payment_submissions" ADD CONSTRAINT "customer_payment_submissions_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_payment_submissions" DROP CONSTRAINT IF EXISTS "customer_payment_submissions_orderId_fkey";
ALTER TABLE "customer_payment_submissions" ADD CONSTRAINT "customer_payment_submissions_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_payment_submissions" DROP CONSTRAINT IF EXISTS "customer_payment_submissions_receivableId_fkey";
ALTER TABLE "customer_payment_submissions" ADD CONSTRAINT "customer_payment_submissions_receivableId_fkey" FOREIGN KEY ("receivableId") REFERENCES "customer_receivables"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "customer_payment_submissions" DROP CONSTRAINT IF EXISTS "customer_payment_submissions_reviewedById_fkey";
ALTER TABLE "customer_payment_submissions" ADD CONSTRAINT "customer_payment_submissions_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "customer_payment_submissions" DROP CONSTRAINT IF EXISTS "customer_payment_submissions_postedById_fkey";
ALTER TABLE "customer_payment_submissions" ADD CONSTRAINT "customer_payment_submissions_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "customer_payment_submissions" DROP CONSTRAINT IF EXISTS "customer_payment_submissions_bankAccountId_fkey";
ALTER TABLE "customer_payment_submissions" ADD CONSTRAINT "customer_payment_submissions_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "customer_payment_submissions" DROP CONSTRAINT IF EXISTS "customer_payment_submissions_paymentTransactionId_fkey";
ALTER TABLE "customer_payment_submissions" ADD CONSTRAINT "customer_payment_submissions_paymentTransactionId_fkey" FOREIGN KEY ("paymentTransactionId") REFERENCES "payment_transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
