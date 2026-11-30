-- ============================================================================
-- Migration: Phase 1 Customer Portal Foundation
-- ============================================================================

-- 1. Add CUSTOMER to UserRole enum
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'CUSTOMER';

-- 2. Add portal_customer_id to users table (nullable FK to customers, non-unique)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "portal_customer_id" TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_portal_customer_id_fkey') THEN
        ALTER TABLE "users"
            ADD CONSTRAINT "users_portal_customer_id_fkey"
            FOREIGN KEY ("portal_customer_id") REFERENCES "customers"("id") ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_users_portal_customer_id" ON "users"("portal_customer_id");

-- 3. Add portalIsActive to customers table
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "portalIsActive" BOOLEAN NOT NULL DEFAULT false;

-- 4. Add portal visibility fields to coffee_origins
ALTER TABLE "coffee_origins" ADD COLUMN IF NOT EXISTS "isPortalVisible" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "coffee_origins" ADD COLUMN IF NOT EXISTS "portalDisplayName" VARCHAR(255);

-- Mark the five approved origins as portal-visible with canonical display names
UPDATE "coffee_origins"
SET "isPortalVisible" = true,
    "portalDisplayName" = CASE
        WHEN "name" ILIKE '%bench maji%' OR "name" ILIKE '%bench%' THEN 'Bench Maji'
        WHEN "name" ILIKE '%guji%' THEN 'Guji'
        WHEN "name" ILIKE '%yirgacheffe%' OR "name" ILIKE '%yirgachefe%' THEN 'Yirgacheffe'
        WHEN "name" ILIKE '%harar%' OR "name" ILIKE '%harrar%' THEN 'Harar'
        WHEN "name" ILIKE '%jimma%' THEN 'Jimma'
        ELSE "name"
    END
WHERE
    "name" ILIKE '%bench maji%'
    OR "name" ILIKE '%bench%'
    OR "name" ILIKE '%guji%'
    OR "name" ILIKE '%yirgacheffe%'
    OR "name" ILIKE '%yirgachefe%'
    OR "name" ILIKE '%harar%'
    OR "name" ILIKE '%harrar%'
    OR "name" ILIKE '%jimma%';

-- 5. Add fulfillmentType to orders
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "fulfillmentType" VARCHAR(20) NOT NULL DEFAULT 'DELIVERY';

-- 6. Create portal_price_lists table
CREATE TABLE IF NOT EXISTS "portal_price_lists" (
    "id"              TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
    "originId"        TEXT        NOT NULL,
    "productCategory" VARCHAR(20) NOT NULL,
    "roastLevel"      VARCHAR(20),
    "productForm"     VARCHAR(20),
    "packagingTier"   VARCHAR(30),
    "pricePerKg"      DOUBLE PRECISION NOT NULL,
    "isActive"        BOOLEAN     NOT NULL DEFAULT true,
    "effectiveFrom"   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "effectiveTo"     TIMESTAMP WITH TIME ZONE,
    "createdAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt"       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "portal_price_lists_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_price_lists_originId_fkey"
        FOREIGN KEY ("originId") REFERENCES "coffee_origins"("id")
);

-- PostgreSQL-safe partial unique indexes for nullable columns
-- RAW coffee: uniqueness by originId + productCategory (others all NULL)
CREATE UNIQUE INDEX IF NOT EXISTS "portal_price_lists_raw_unique"
    ON "portal_price_lists" ("originId", "productCategory")
    WHERE "roastLevel" IS NULL AND "productForm" IS NULL AND "packagingTier" IS NULL;

-- ROASTED coffee: uniqueness by all five columns (all non-null for roasted)
CREATE UNIQUE INDEX IF NOT EXISTS "portal_price_lists_roasted_unique"
    ON "portal_price_lists" ("originId", "productCategory", "roastLevel", "productForm", "packagingTier")
    WHERE "roastLevel" IS NOT NULL AND "productForm" IS NOT NULL AND "packagingTier" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_portal_price_lists_origin_category_active"
    ON "portal_price_lists" ("originId", "productCategory", "isActive");

-- 7. Create order_feedback table
CREATE TABLE IF NOT EXISTS "order_feedback" (
    "id"          TEXT     NOT NULL DEFAULT gen_random_uuid()::text,
    "orderId"     TEXT     NOT NULL,
    "customerId"  TEXT     NOT NULL,
    "rating"      INTEGER  NOT NULL,
    "comment"     TEXT,
    "submittedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT "order_feedback_pkey"       PRIMARY KEY ("id"),
    CONSTRAINT "order_feedback_orderId_key" UNIQUE ("orderId"),
    CONSTRAINT "order_feedback_orderId_fkey"
        FOREIGN KEY ("orderId") REFERENCES "orders"("id"),
    CONSTRAINT "order_feedback_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "customers"("id")
);
