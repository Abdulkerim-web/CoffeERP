-- Migration: Link SalesRepresentative to User account (user_id)
ALTER TABLE "sales_representatives" ADD COLUMN IF NOT EXISTS "user_id" TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_representatives_user_id_key') THEN
        ALTER TABLE "sales_representatives" ADD CONSTRAINT "sales_representatives_user_id_key" UNIQUE ("user_id");
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_representatives_user_id_fkey') THEN
        ALTER TABLE "sales_representatives"
            ADD CONSTRAINT "sales_representatives_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
