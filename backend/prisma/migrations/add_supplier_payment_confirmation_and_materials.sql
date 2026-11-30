-- ============================================================================
-- Migration: Supplier Payment Confirmation & General Materials Procurement
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SupplierPaymentStatus') THEN
        CREATE TYPE "SupplierPaymentStatus" AS ENUM ('RECORDED', 'NOTIFICATION_SENT', 'SUPPLIER_CONFIRMED', 'DISPUTED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NotificationDeliveryStatus') THEN
        CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MaterialCategory') THEN
        CREATE TYPE "MaterialCategory" AS ENUM ('PACKAGING', 'PRODUCTION_SUPPLIES', 'CLEANING_SUPPLIES', 'MAINTENANCE', 'SPARE_PARTS', 'OFFICE_SUPPLIES', 'OTHER');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MaterialPurchaseStatus') THEN
        CREATE TYPE "MaterialPurchaseStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'RETURNED');
    END IF;
END $$;

-- Extend supplier_payments
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "status" "SupplierPaymentStatus" NOT NULL DEFAULT 'RECORDED';
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "notificationStatus" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "notificationSentAt" TIMESTAMP(3);
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "notificationError" TEXT;
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "supplierConfirmedAt" TIMESTAMP(3);
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "supplierDisputedAt" TIMESTAMP(3);
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "supplierNotes" TEXT;
ALTER TABLE "supplier_payments" ADD COLUMN IF NOT EXISTS "disputeReason" TEXT;
CREATE INDEX IF NOT EXISTS "supplier_payments_status_idx" ON "supplier_payments"("status");

-- Create general_materials
CREATE TABLE IF NOT EXISTS "general_materials" (
    "id"                TEXT NOT NULL,
    "sku"               TEXT NOT NULL,
    "name"              TEXT NOT NULL,
    "category"          "MaterialCategory" NOT NULL,
    "unitOfMeasure"     TEXT NOT NULL,
    "quantityReceived"  DECIMAL(14,2) NOT NULL DEFAULT 0,
    "quantityAvailable" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "quantityConsumed"  DECIMAL(14,2) NOT NULL DEFAULT 0,
    "reorderThreshold"  DECIMAL(14,2) NOT NULL DEFAULT 0,
    "averageUnitCost"   DECIMAL(14,2) NOT NULL DEFAULT 0,
    "storageLocation"   TEXT,
    "packingMaterialId" TEXT,
    "isActive"          BOOLEAN NOT NULL DEFAULT true,
    "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "general_materials_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "general_materials_sku_key" UNIQUE ("sku")
);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'general_materials_packingMaterialId_fkey') THEN
        ALTER TABLE "general_materials" ADD CONSTRAINT "general_materials_packingMaterialId_fkey"
            FOREIGN KEY ("packingMaterialId") REFERENCES "packing_materials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS "general_materials_category_idx" ON "general_materials"("category");

-- Create material_purchases
CREATE TABLE IF NOT EXISTS "material_purchases" (
    "id"              TEXT NOT NULL,
    "purchaseNo"      TEXT NOT NULL,
    "materialId"      TEXT NOT NULL,
    "supplierId"      TEXT,
    "supplierName"    TEXT,
    "quantity"        DECIMAL(14,2) NOT NULL,
    "unitOfMeasure"   TEXT NOT NULL,
    "unitCost"        DECIMAL(14,2) NOT NULL,
    "totalCost"       DECIMAL(14,2) NOT NULL,
    "purchaseDate"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invoiceNo"       TEXT,
    "paymentStatus"   TEXT NOT NULL DEFAULT 'UNPAID',
    "paymentMethod"   TEXT,
    "bankAccountId"   TEXT,
    "documentPath"    TEXT,
    "documentName"    TEXT,
    "notes"           TEXT,
    "status"          "MaterialPurchaseStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "submittedById"   TEXT NOT NULL,
    "approvedById"    TEXT,
    "approvedAt"      TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "material_purchases_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "material_purchases_purchaseNo_key" UNIQUE ("purchaseNo")
);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'material_purchases_materialId_fkey') THEN
        ALTER TABLE "material_purchases" ADD CONSTRAINT "material_purchases_materialId_fkey"
            FOREIGN KEY ("materialId") REFERENCES "general_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'material_purchases_supplierId_fkey') THEN
        ALTER TABLE "material_purchases" ADD CONSTRAINT "material_purchases_supplierId_fkey"
            FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'material_purchases_bankAccountId_fkey') THEN
        ALTER TABLE "material_purchases" ADD CONSTRAINT "material_purchases_bankAccountId_fkey"
            FOREIGN KEY ("bankAccountId") REFERENCES "bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'material_purchases_submittedById_fkey') THEN
        ALTER TABLE "material_purchases" ADD CONSTRAINT "material_purchases_submittedById_fkey"
            FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'material_purchases_approvedById_fkey') THEN
        ALTER TABLE "material_purchases" ADD CONSTRAINT "material_purchases_approvedById_fkey"
            FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS "material_purchases_status_idx" ON "material_purchases"("status");
CREATE INDEX IF NOT EXISTS "material_purchases_materialId_idx" ON "material_purchases"("materialId");

-- Create material_stock_movements
CREATE TABLE IF NOT EXISTS "material_stock_movements" (
    "id"           TEXT NOT NULL,
    "movementNo"   TEXT NOT NULL,
    "materialId"   TEXT NOT NULL,
    "type"         TEXT NOT NULL,
    "quantity"     DECIMAL(14,2) NOT NULL,
    "balanceAfter" DECIMAL(14,2) NOT NULL,
    "unitCost"     DECIMAL(14,2),
    "reference"    TEXT,
    "packingJobId" TEXT,
    "notes"        TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "material_stock_movements_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "material_stock_movements_movementNo_key" UNIQUE ("movementNo")
);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'material_stock_movements_materialId_fkey') THEN
        ALTER TABLE "material_stock_movements" ADD CONSTRAINT "material_stock_movements_materialId_fkey"
            FOREIGN KEY ("materialId") REFERENCES "general_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'material_stock_movements_recordedById_fkey') THEN
        ALTER TABLE "material_stock_movements" ADD CONSTRAINT "material_stock_movements_recordedById_fkey"
            FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS "material_stock_movements_materialId_idx" ON "material_stock_movements"("materialId");
CREATE INDEX IF NOT EXISTS "material_stock_movements_createdAt_idx" ON "material_stock_movements"("createdAt");
