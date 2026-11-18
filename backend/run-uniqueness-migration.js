const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const prisma = new PrismaClient();

async function runMigration() {
  try {
    console.log('🔍 Checking for duplicate values before applying constraints...\n');
    
    // Check for duplicate TIN numbers in suppliers
    const dupSupplierTins = await prisma.$queryRaw`
      SELECT "tinNumber", COUNT(*) as count 
      FROM suppliers 
      WHERE "tinNumber" IS NOT NULL 
      GROUP BY "tinNumber" 
      HAVING COUNT(*) > 1
    `;
    if (dupSupplierTins.length > 0) {
      console.warn('⚠️  Duplicate Supplier TIN Numbers found:', dupSupplierTins);
    }

    // Check for duplicate registration numbers in suppliers
    const dupSupplierRegs = await prisma.$queryRaw`
      SELECT "registrationNo", COUNT(*) as count 
      FROM suppliers 
      WHERE "registrationNo" IS NOT NULL 
      GROUP BY "registrationNo" 
      HAVING COUNT(*) > 1
    `;
    if (dupSupplierRegs.length > 0) {
      console.warn('⚠️  Duplicate Supplier Registration Numbers found:', dupSupplierRegs);
    }

    // Check for duplicate phone numbers in suppliers
    const dupSupplierPhones = await prisma.$queryRaw`
      SELECT phone, COUNT(*) as count 
      FROM suppliers 
      WHERE phone IS NOT NULL AND phone != ''
      GROUP BY phone 
      HAVING COUNT(*) > 1
    `;
    if (dupSupplierPhones.length > 0) {
      console.warn('⚠️  Duplicate Supplier Phone Numbers found:', dupSupplierPhones);
    }

    // Check for duplicate TIN numbers in customers
    const dupCustomerTins = await prisma.$queryRaw`
      SELECT "tinNumber", COUNT(*) as count 
      FROM customers 
      WHERE "tinNumber" IS NOT NULL 
      GROUP BY "tinNumber" 
      HAVING COUNT(*) > 1
    `;
    if (dupCustomerTins.length > 0) {
      console.warn('⚠️  Duplicate Customer TIN Numbers found:', dupCustomerTins);
    }

    // Check for duplicate phone numbers in customers
    const dupCustomerPhones = await prisma.$queryRaw`
      SELECT phone, COUNT(*) as count 
      FROM customers 
      WHERE phone IS NOT NULL AND phone != ''
      GROUP BY phone 
      HAVING COUNT(*) > 1
    `;
    if (dupCustomerPhones.length > 0) {
      console.warn('⚠️  Duplicate Customer Phone Numbers found:', dupCustomerPhones);
    }

    const totalDuplicates = dupSupplierTins.length + dupSupplierRegs.length + 
                          dupSupplierPhones.length + dupCustomerTins.length + 
                          dupCustomerPhones.length;

    if (totalDuplicates > 0) {
      console.error('\n❌ Cannot apply uniqueness constraints: duplicate values exist.');
      console.error('Please resolve duplicates manually before running this migration.\n');
      process.exit(1);
    }

    console.log('✅ No duplicates found. Proceeding with migration...\n');

    // Execute each index creation
    const indexStatements = [
      'CREATE UNIQUE INDEX IF NOT EXISTS suppliers_tin_number_key ON suppliers("tinNumber") WHERE "tinNumber" IS NOT NULL',
      'CREATE UNIQUE INDEX IF NOT EXISTS suppliers_registration_no_key ON suppliers("registrationNo") WHERE "registrationNo" IS NOT NULL',
      'CREATE UNIQUE INDEX IF NOT EXISTS suppliers_phone_key ON suppliers(phone) WHERE phone IS NOT NULL AND phone != \'\'',
      'CREATE UNIQUE INDEX IF NOT EXISTS customers_tin_number_key ON customers("tinNumber") WHERE "tinNumber" IS NOT NULL',
      'CREATE UNIQUE INDEX IF NOT EXISTS customers_phone_key ON customers(phone) WHERE phone IS NOT NULL AND phone != \'\'',
    ];

    console.log(`📝 Creating ${indexStatements.length} unique indexes...\n`);

    for (const statement of indexStatements) {
      console.log(`Executing: ${statement.substring(0, 70)}...`);
      await prisma.$executeRawUnsafe(statement);
    }

    console.log('\n✅ Migration completed successfully!');
    console.log('\nUniqueness constraints applied:');
    console.log('  - suppliers.tin_number (unique, nullable)');
    console.log('  - suppliers.registration_no (unique, nullable)');
    console.log('  - suppliers.phone (unique, non-empty)');
    console.log('  - customers.tin_number (unique, nullable)');
    console.log('  - customers.phone (unique, non-empty)');
    console.log('  - users.employeeId (already unique - username)');
    console.log('  - users.email (already unique)');

  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runMigration();
