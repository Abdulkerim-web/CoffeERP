-- Add Global Uniqueness Constraints for Authentication and Business Identity Fields
-- This migration adds uniqueness constraints to prevent duplicate usernames, TINs, 
-- registration numbers, and phone numbers across the system.

-- TIN Number must be unique across suppliers (nullable, so only non-null values checked)
CREATE UNIQUE INDEX IF NOT EXISTS suppliers_tin_number_key ON suppliers("tinNumber") WHERE "tinNumber" IS NOT NULL;

-- Registration Number must be unique across suppliers (nullable, so only non-null values checked)
CREATE UNIQUE INDEX IF NOT EXISTS suppliers_registration_no_key ON suppliers("registrationNo") WHERE "registrationNo" IS NOT NULL;

-- Phone number must be unique across suppliers
CREATE UNIQUE INDEX IF NOT EXISTS suppliers_phone_key ON suppliers(phone) WHERE phone IS NOT NULL AND phone != '';

-- Customer TIN numbers must be unique
CREATE UNIQUE INDEX IF NOT EXISTS customers_tin_number_key ON customers("tinNumber") WHERE "tinNumber" IS NOT NULL;

-- Customer phone numbers must be unique
CREATE UNIQUE INDEX IF NOT EXISTS customers_phone_key ON customers(phone) WHERE phone IS NOT NULL AND phone != '';
