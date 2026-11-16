/**
 * Alert Testing Script
 * 
 * This script creates test data and triggers alerts to verify the alerting system.
 * Run with: node test-alerts.js
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🧪 Starting Alert System Test...\n');

  try {
    // 1. Create test alert rules
    console.log('📋 Step 1: Creating test alert rules...');
    
    const lowStockRule = await prisma.alertRule.upsert({
      where: { id: 'test-low-stock-rule' },
      update: {},
      create: {
        id: 'test-low-stock-rule',
        name: 'Test Low Stock Alert',
        alertType: 'LOW_STOCK',
        description: 'Test rule for low stock monitoring',
        isEnabled: true,
        threshold: 500, // Alert when stock below 500kg
        checkIntervalMinutes: 10,
        notifyViaEmail: true,
        notifyViaTelegram: true,
        notifyInApp: true,
        recipientRoles: ['GENERAL_MANAGER', 'INVENTORY_MANAGER'],
        recipientEmails: ['manager@designflavor.coffee'],
      },
    });
    console.log('✅ Created low stock alert rule');

    const overdueInvoiceRule = await prisma.alertRule.upsert({
      where: { id: 'test-overdue-invoice-rule' },
      update: {},
      create: {
        id: 'test-overdue-invoice-rule',
        name: 'Test Overdue Invoice Alert',
        alertType: 'OVERDUE_INVOICE',
        description: 'Test rule for overdue invoice monitoring',
        isEnabled: true,
        threshold: 30, // Alert for invoices overdue by 30+ days
        checkIntervalMinutes: 60,
        notifyViaEmail: true,
        notifyViaTelegram: false,
        notifyInApp: true,
        recipientRoles: ['GENERAL_MANAGER', 'ACCOUNTANT'],
        recipientEmails: ['accountant@designflavor.coffee'],
      },
    });
    console.log('✅ Created overdue invoice alert rule');

    const maintenanceRule = await prisma.alertRule.upsert({
      where: { id: 'test-maintenance-rule' },
      update: {},
      create: {
        id: 'test-maintenance-rule',
        name: 'Test Maintenance Due Alert',
        alertType: 'MAINTENANCE_DUE',
        description: 'Test rule for maintenance monitoring',
        isEnabled: true,
        threshold: 7, // Alert for maintenance due within 7 days
        checkIntervalMinutes: 1440, // Daily
        notifyViaEmail: true,
        notifyViaTelegram: true,
        notifyInApp: true,
        recipientRoles: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'],
        recipientEmails: ['operations@designflavor.coffee'],
      },
    });
    console.log('✅ Created maintenance due alert rule\n');

    // 2. Create test data that should trigger alerts
    console.log('📦 Step 2: Creating test data...');

    // Get existing warehouse or create one
    let warehouse = await prisma.warehouse.findFirst();
    if (!warehouse) {
      warehouse = await prisma.warehouse.create({
        data: {
          name: 'Test Warehouse',
          location: 'Test Location',
          capacity: 10000,
          isActive: true,
        },
      });
      console.log('✅ Created test warehouse');
    } else {
      console.log('✅ Using existing warehouse:', warehouse.name);
    }

    // Get or create a coffee origin
    let coffeeOrigin = await prisma.coffeeOrigin.findFirst();
    if (!coffeeOrigin) {
      coffeeOrigin = await prisma.coffeeOrigin.create({
        data: {
          country: 'Ethiopia',
          region: 'Yirgacheffe',
          subRegion: 'Gedeb',
          isActive: true,
        },
      });
      console.log('✅ Created test coffee origin');
    } else {
      console.log('✅ Using existing coffee origin:', coffeeOrigin.country);
    }

    // Create low stock lot (below threshold)
    const lowStockLot = await prisma.inventoryLot.upsert({
      where: { lotNo: 'LOW-STOCK-TEST-001' },
      update: {
        availableWeightKg: 250, // Below threshold of 500kg
        totalWeightKg: 250,
      },
      create: {
        lotNo: 'LOW-STOCK-TEST-001',
        type: 'GREEN',
        grade: 'PREMIUM',
        originId: coffeeOrigin.id,
        processingMethod: 'WASHED',
        harvestYear: new Date().getFullYear(),
        totalWeightKg: 250,
        availableWeightKg: 250, // Low stock!
        reservedWeightKg: 0,
        pricePerKg: 50,
        warehouseId: warehouse.id,
      },
    });
    console.log('✅ Created low stock inventory lot:', lowStockLot.lotNo);

    // Get or create a customer
    let customer = await prisma.customer.findFirst();
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          name: 'Test Customer',
          contactPerson: 'John Doe',
          email: 'test@customer.com',
          phone: '+251912345678',
          isActive: true,
        },
      });
      console.log('✅ Created test customer');
    } else {
      console.log('✅ Using existing customer:', customer.name);
    }

    // Create overdue receivable
    const overdueDate = new Date();
    overdueDate.setDate(overdueDate.getDate() - 45); // 45 days ago (overdue)

    const overdueReceivable = await prisma.customerReceivable.findFirst({
      where: {
        dueDate: { lt: new Date() },
        status: 'UNPAID',
      },
    });

    if (!overdueReceivable) {
      // Create an order first
      const testUser = await prisma.user.findFirst();
      const newOrder = await prisma.order.create({
        data: {
          orderNo: `TEST-ORD-${Date.now()}`,
          customerId: customer.id,
          createdById: testUser.id,
          status: 'CONFIRMED',
          totalAmount: 50000,
        },
      });
      
      // Create receivable with overdue date
      const newReceivable = await prisma.customerReceivable.create({
        data: {
          customerId: customer.id,
          orderId: newOrder.id,
          invoiceNo: `TEST-INV-${Date.now()}`,
          invoiceDate: overdueDate,
          dueDate: overdueDate,
          totalAmount: 50000,
          paidAmount: 0,
          balance: 50000,
          status: 'OVERDUE',
        },
      });
      console.log('✅ Created overdue receivable:', newReceivable.invoiceNo);
    } else {
      console.log('✅ Using existing overdue receivable:', overdueReceivable.invoiceNo);
    }

    // Get or create a machine for maintenance
    let machine = await prisma.machine.findFirst();
    if (!machine) {
      machine = await prisma.machine.create({
        data: {
          machineId: 'MCH-TEST-001',
          name: 'Test Roaster',
          type: 'ROASTER',
          model: 'Test Model',
          serialNumber: 'TEST-SN-001',
          capacity: '60kg per batch',
          status: 'ACTIVE',
        },
      });
      console.log('✅ Created test machine');
    } else {
      console.log('✅ Using existing machine:', machine.name);
    }

    // Create overdue maintenance schedule
    const maintenanceDueDate = new Date();
    maintenanceDueDate.setDate(maintenanceDueDate.getDate() - 2); // 2 days overdue

    const maintenanceSchedule = await prisma.maintenanceSchedule.upsert({
      where: { id: 'test-overdue-maintenance' },
      update: {
        nextDueAt: maintenanceDueDate,
        status: 'SCHEDULED',
      },
      create: {
        id: 'test-overdue-maintenance',
        machineId: machine.id,
        maintenanceType: 'PREVENTIVE',
        intervalDays: 30,
        nextDueAt: maintenanceDueDate,
        status: 'OVERDUE',
        notes: 'Test overdue maintenance for alert testing',
      },
    });
    console.log('✅ Created overdue maintenance schedule\n');

    // 3. Summary
    console.log('📊 Test Data Summary:');
    console.log('   • Alert Rules: 3 created');
    console.log('   • Low Stock Lot: 250kg (threshold: 500kg) ⚠️');
    console.log('   • Overdue Order: 45 days overdue ⚠️');
    console.log('   • Overdue Maintenance: 2 days overdue ⚠️\n');

    console.log('✅ Test data created successfully!\n');
    console.log('🚀 Next Steps:');
    console.log('   1. Start the backend server: npm run start:dev');
    console.log('   2. Login to the frontend as GENERAL_MANAGER');
    console.log('   3. Navigate to Alert Rules page (/alert-rules)');
    console.log('   4. Click "Test" button on each alert rule');
    console.log('   5. Check Notifications page for alerts\n');

    console.log('📧 Alternative: Test via API:');
    console.log('   POST /api/v1/alerts/trigger/low-stock');
    console.log('   POST /api/v1/alerts/trigger/overdue-invoices');
    console.log('   POST /api/v1/alerts/trigger/maintenance-due\n');

  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
