-- Create Chapa online payment tracking table
CREATE TABLE IF NOT EXISTS "chapa_transactions" (
  "id" TEXT NOT NULL,
  "txRef" TEXT NOT NULL,
  "chapaRef" TEXT,
  "customerId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "receivableId" TEXT,
  "paymentTransactionId" TEXT,
  "initiatedByUserId" TEXT,
  "amount" DOUBLE PRECISION NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'ETB',
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "checkoutUrl" TEXT,
  "paymentMethod" TEXT,
  "environment" TEXT NOT NULL DEFAULT 'SANDBOX',
  "rawInitResponse" JSONB,
  "rawVerifyResponse" JSONB,
  "verifiedAt" TIMESTAMP(3),
  "settledAt" TIMESTAMP(3),
  "failureReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "chapa_transactions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "chapa_transactions_txRef_key" ON "chapa_transactions"("txRef");
CREATE UNIQUE INDEX IF NOT EXISTS "chapa_transactions_paymentTransactionId_key" ON "chapa_transactions"("paymentTransactionId");
CREATE INDEX IF NOT EXISTS "chapa_transactions_orderId_idx" ON "chapa_transactions"("orderId");
CREATE INDEX IF NOT EXISTS "chapa_transactions_customerId_idx" ON "chapa_transactions"("customerId");
CREATE INDEX IF NOT EXISTS "chapa_transactions_status_idx" ON "chapa_transactions"("status");
CREATE INDEX IF NOT EXISTS "chapa_transactions_createdAt_idx" ON "chapa_transactions"("createdAt");

DO $$ BEGIN
  ALTER TABLE "chapa_transactions"
    ADD CONSTRAINT "chapa_transactions_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "chapa_transactions"
    ADD CONSTRAINT "chapa_transactions_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "chapa_transactions"
    ADD CONSTRAINT "chapa_transactions_receivableId_fkey"
    FOREIGN KEY ("receivableId") REFERENCES "customer_receivables"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "chapa_transactions"
    ADD CONSTRAINT "chapa_transactions_paymentTransactionId_fkey"
    FOREIGN KEY ("paymentTransactionId") REFERENCES "payment_transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "chapa_transactions"
    ADD CONSTRAINT "chapa_transactions_initiatedByUserId_fkey"
    FOREIGN KEY ("initiatedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

