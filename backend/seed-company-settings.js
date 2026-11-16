const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding company settings and currencies...\n');

  // 1. Create or update company settings
  let companySettings = await prisma.companySettings.findFirst();
  
  if (!companySettings) {
    companySettings = await prisma.companySettings.create({
      data: {
        companyName: 'Coffee Roasting ERP',
        address: 'Bole Road, Addis Ababa',
        city: 'Addis Ababa',
        country: 'Ethiopia',
        phone: '+251-11-123-4567',
        email: 'info@coffeeerp.et',
        taxId: 'TIN-0012345678',
        fiscalYearStart: 7, // Ethiopian fiscal year starts July (Hamle)
        baseCurrency: 'ETB',
        timezone: 'Africa/Addis_Ababa',
        language: 'en',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: '24h',
      },
    });
    console.log('✅ Created company settings:', companySettings.companyName);
  } else {
    console.log('✅ Company settings already exist');
  }

  // 2. Create currencies
  const currencies = [
    {
      code: 'ETB',
      name: 'Ethiopian Birr',
      symbol: 'ብር',
      exchangeRate: 1,
      isBase: true,
      isActive: true,
    },
    {
      code: 'USD',
      name: 'US Dollar',
      symbol: '$',
      exchangeRate: 0.018, // 1 ETB = 0.018 USD (adjust as needed)
      isBase: false,
      isActive: true,
    },
    {
      code: 'EUR',
      name: 'Euro',
      symbol: '€',
      exchangeRate: 0.016, // 1 ETB = 0.016 EUR (adjust as needed)
      isBase: false,
      isActive: true,
    },
  ];

  for (const currency of currencies) {
    const existing = await prisma.currency.findUnique({
      where: { code: currency.code },
    });

    if (!existing) {
      await prisma.currency.create({ data: currency });
      console.log(`✅ Created currency: ${currency.code} (${currency.name})`);
    } else {
      console.log(`✅ Currency already exists: ${currency.code}`);
    }
  }

  // 3. Create default invoice template
  let defaultTemplate = await prisma.invoiceTemplate.findFirst({
    where: { isDefault: true },
  });

  if (!defaultTemplate) {
    defaultTemplate = await prisma.invoiceTemplate.create({
      data: {
        name: 'Default',
        isDefault: true,
        headerText: null,
        footerText: `Thank you for your business!

Payment Terms: Net 30 days
Bank: Commercial Bank of Ethiopia
Account Number: 1000123456789
SWIFT Code: CBETETAA

For any questions regarding this invoice, please contact:
Email: accounting@coffeeerp.et
Phone: +251-11-123-4567`,
        showCompanyInfo: true,
        showTaxId: true,
        accentColor: '#6366f1',
        fontFamily: 'Helvetica',
        fontSize: 10,
        showItemImages: false,
        notesLabel: 'Notes',
        termsLabel: 'Payment Terms',
      },
    });
    console.log('✅ Created default invoice template');
  } else {
    console.log('✅ Default invoice template already exists');
  }

  // 4. Create additional invoice templates
  const templates = [
    {
      name: 'Professional',
      isDefault: false,
      headerText: 'INVOICE',
      footerText: 'Payment is due within 30 days.\nThank you for choosing Coffee Roasting ERP.',
      showCompanyInfo: true,
      showTaxId: true,
      accentColor: '#1e40af',
      fontFamily: 'Helvetica',
      fontSize: 11,
    },
    {
      name: 'Minimal',
      isDefault: false,
      headerText: null,
      footerText: 'Thank you!',
      showCompanyInfo: true,
      showTaxId: false,
      accentColor: '#64748b',
      fontFamily: 'Courier',
      fontSize: 9,
    },
  ];

  for (const template of templates) {
    const existing = await prisma.invoiceTemplate.findFirst({
      where: { name: template.name },
    });

    if (!existing) {
      await prisma.invoiceTemplate.create({ data: template });
      console.log(`✅ Created invoice template: ${template.name}`);
    } else {
      console.log(`✅ Invoice template already exists: ${template.name}`);
    }
  }

  console.log('\n✅ Company settings seed completed!');
  console.log('\n📊 Summary:');
  console.log(`   • Company Name: ${companySettings.companyName}`);
  console.log(`   • Base Currency: ${companySettings.baseCurrency}`);
  console.log(`   • Fiscal Year Starts: Month ${companySettings.fiscalYearStart}`);
  console.log(`   • Currencies: ${currencies.length} configured`);
  console.log(`   • Invoice Templates: ${templates.length + 1} available`);
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
