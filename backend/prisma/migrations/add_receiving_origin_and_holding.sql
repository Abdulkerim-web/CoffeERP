-- Link each physical delivery to the coffee origin on its purchase order.
ALTER TABLE "receiving_records" ADD COLUMN IF NOT EXISTS "originId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'receiving_records_originId_fkey'
  ) THEN
    ALTER TABLE "receiving_records"
      ADD CONSTRAINT "receiving_records_originId_fkey"
      FOREIGN KEY ("originId") REFERENCES "coffee_origins"("id");
  END IF;
END $$;

UPDATE "receiving_records" AS r
SET "originId" = pr."originId"
FROM "purchase_orders" AS po
JOIN "purchase_requests" AS pr ON pr."id" = po."purchaseRequestId"
WHERE r."purchaseOrderId" = po."id"
  AND r."originId" IS NULL
  AND pr."originId" IS NOT NULL;

-- New deliveries start in temporary holding. Leave historical rows unchanged.
ALTER TABLE "receiving_records" ALTER COLUMN "status" SET DEFAULT 'HOLDING';
