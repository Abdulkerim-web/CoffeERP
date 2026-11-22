-- ============================================================================
-- Migration: Add Sales Management, Customer Orders, Approval & Inventory Reservation
-- ============================================================================

-- 1. Extend OrderStatus Enum with approval, reservation, and fulfillment statuses
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PENDING_APPROVAL';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'REJECTED';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'RESERVED';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_FULFILLED';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'FULFILLED';

-- 2. Enhance orders table with approval, rejection, and payment terms
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "approvedById" UUID;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP WITH TIME ZONE;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "rejectedAt" TIMESTAMP WITH TIME ZONE;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "rejectedById" UUID;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "paymentTerms" VARCHAR(50) DEFAULT 'NET_30';
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "customerInstructions" TEXT;

-- Foreign keys on orders for approver and rejector
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_approvedById_fkey') THEN
        ALTER TABLE "orders" ADD CONSTRAINT "orders_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_rejectedById_fkey') THEN
        ALTER TABLE "orders" ADD CONSTRAINT "orders_rejectedById_fkey" FOREIGN KEY ("rejectedById") REFERENCES "users"("id") ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_orders_status" ON "orders"("status");
CREATE INDEX IF NOT EXISTS "idx_orders_customerId" ON "orders"("customerId");
CREATE INDEX IF NOT EXISTS "idx_orders_createdById" ON "orders"("createdById");

-- 3. Enhance order_line_items table with product form and packaging material
ALTER TABLE "order_line_items" ADD COLUMN IF NOT EXISTS "productForm" VARCHAR(20) DEFAULT 'WHOLE_BEAN';
ALTER TABLE "order_line_items" ADD COLUMN IF NOT EXISTS "packagingMaterialId" UUID;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_line_items_packagingMaterialId_fkey') THEN
        ALTER TABLE "order_line_items" ADD CONSTRAINT "order_line_items_packagingMaterialId_fkey" FOREIGN KEY ("packagingMaterialId") REFERENCES "packing_materials"("id") ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_order_line_items_orderId" ON "order_line_items"("orderId");
CREATE INDEX IF NOT EXISTS "idx_order_line_items_origin_roast" ON "order_line_items"("originId", "roastLevel");

-- 4. Enhance inventory_reservations with packageCount
ALTER TABLE "inventory_reservations" ADD COLUMN IF NOT EXISTS "packageCount" INT;
CREATE INDEX IF NOT EXISTS "idx_inventory_reservations_lotId" ON "inventory_reservations"("lotId");
CREATE INDEX IF NOT EXISTS "idx_inventory_reservations_orderId" ON "inventory_reservations"("orderId");

-- 5. Enhance customers table with contact person and credit status
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "contactPerson" VARCHAR(255);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "creditStatus" VARCHAR(50) DEFAULT 'GOOD_STANDING';
CREATE INDEX IF NOT EXISTS "idx_customers_name" ON "customers"("name");
CREATE INDEX IF NOT EXISTS "idx_customers_phone" ON "customers"("phone");

