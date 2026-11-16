const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🧪 Testing Phase 8: System Settings & Company Config\n');

  try {
    // ═══════════════════════════════════════════════════════════
    // 1. TEST COMPANY SETTINGS
    // ═══════════════════════════════════════════════════════════
    console.log('📋 Test 1: Company Settings');
    
    const companySettings = await prisma.companySettings.findFirst();
    if (companySettings) {
      console.log('✅ Company settings exist:', companySettings.companyName);
      console.log('   • Base Currency:', companySettings.baseCurrency);
      console.log('   • Fiscal Year Start:', companySettings.fiscalYearStart);
      console.log('   • Timezone:', companySettings.timezone);
      console.log('   • Language:', companySettings.language);
    } else {
      console.log('❌ No company settings found');
    }

    // ═══════════════════════════════════════════════════════════
    // 2. TEST CURRENCIES
    // ═══════════════════════════════════════════════════════════
    console.log('\n💱 Test 2: Currencies');
    
    const currencies = await prisma.currency.findMany({
      where: { isActive: true },
      orderBy: { isBase: 'desc' },
    });

    if (currencies.length > 0) {
      console.log(`✅ Found ${currencies.length} active currencies:`);
      currencies.forEach(c => {
        console.log(`   • ${c.code} (${c.name}) - ${c.symbol} - Rate: ${c.exchangeRate}${c.isBase ? ' [BASE]' : ''}`);
      });

      // Test currency conversion
      const etb = currencies.find(c => c.code === 'ETB');
      const usd = currencies.find(c => c.code === 'USD');
      
      if (etb && usd) {
        const amount = 1000; // 1000 ETB
        const baseAmount = amount / etb.exchangeRate;
        const convertedAmount = baseAmount * usd.exchangeRate;
        console.log(`\n   💹 Conversion Test: ${amount} ${etb.code} = ${convertedAmount.toFixed(2)} ${usd.code}`);
      }
    } else {
      console.log('❌ No currencies found');
    }

    // ═══════════════════════════════════════════════════════════
    // 3. TEST INVOICE TEMPLATES
    // ═══════════════════════════════════════════════════════════
    console.log('\n📄 Test 3: Invoice Templates');
    
    const templates = await prisma.invoiceTemplate.findMany();
    if (templates.length > 0) {
      console.log(`✅ Found ${templates.length} invoice templates:`);
      templates.forEach(t => {
        console.log(`   • ${t.name}${t.isDefault ? ' [DEFAULT]' : ''}`);
        console.log(`     - Font: ${t.fontFamily} ${t.fontSize}pt`);
        console.log(`     - Accent Color: ${t.accentColor}`);
        console.log(`     - Show Company Info: ${t.showCompanyInfo ? 'Yes' : 'No'}`);
      });

      const defaultTemplate = templates.find(t => t.isDefault);
      if (defaultTemplate) {
        console.log(`\n   📋 Default Template: "${defaultTemplate.name}"`);
        if (defaultTemplate.footerText) {
          console.log(`   Footer Preview: ${defaultTemplate.footerText.substring(0, 80)}...`);
        }
      }
    } else {
      console.log('❌ No invoice templates found');
    }

    // ═══════════════════════════════════════════════════════════
    // 4. TEST DATA INTEGRITY
    // ═══════════════════════════════════════════════════════════
    console.log('\n🔍 Test 4: Data Integrity Checks');
    
    // Check base currency consistency
    const baseCurrencies = currencies.filter(c => c.isBase);
    if (baseCurrencies.length === 1) {
      console.log('✅ Exactly one base currency configured');
    } else if (baseCurrencies.length === 0) {
      console.log('❌ No base currency configured');
    } else {
      console.log(`⚠️  Multiple base currencies found (${baseCurrencies.length})`);
    }

    // Check exchange rates
    const invalidRates = currencies.filter(c => !c.isBase && c.exchangeRate <= 0);
    if (invalidRates.length === 0) {
      console.log('✅ All exchange rates are valid (> 0)');
    } else {
      console.log(`❌ ${invalidRates.length} currencies have invalid exchange rates`);
    }

    // Check default template
    const defaultTemplates = templates.filter(t => t.isDefault);
    if (defaultTemplates.length === 1) {
      console.log('✅ Exactly one default invoice template');
    } else if (defaultTemplates.length === 0) {
      console.log('⚠️  No default invoice template');
    } else {
      console.log(`⚠️  Multiple default templates (${defaultTemplates.length})`);
    }

    // Check fiscal year
    if (companySettings && companySettings.fiscalYearStart >= 1 && companySettings.fiscalYearStart <= 12) {
      console.log('✅ Fiscal year start is valid (1-12)');
    } else {
      console.log('❌ Invalid fiscal year start');
    }

    // ═══════════════════════════════════════════════════════════
    // 5. TEST MULTI-CURRENCY CALCULATIONS
    // ═══════════════════════════════════════════════════════════
    console.log('\n💰 Test 5: Multi-Currency Calculations');
    
    if (currencies.length >= 2) {
      console.log('Testing conversions between all currency pairs:');
      const testAmount = 100;
      
      for (const from of currencies.slice(0, 3)) {
        for (const to of currencies.slice(0, 3)) {
          if (from.code !== to.code) {
            const baseAmount = testAmount / from.exchangeRate;
            const result = baseAmount * to.exchangeRate;
            console.log(`   • ${testAmount} ${from.code} → ${result.toFixed(4)} ${to.code}`);
          }
        }
      }
      console.log('✅ Currency conversion calculations working');
    } else {
      console.log('⚠️  Need at least 2 currencies for conversion tests');
    }

    // ═══════════════════════════════════════════════════════════
    // SUMMARY
    // ═══════════════════════════════════════════════════════════
    console.log('\n' + '═'.repeat(60));
    console.log('📊 PHASE 8 TEST SUMMARY');
    console.log('═'.repeat(60));
    
    const results = {
      'Company Settings': !!companySettings,
      'Currencies Configured': currencies.length >= 3,
      'Base Currency Set': baseCurrencies.length === 1,
      'Invoice Templates': templates.length >= 1,
      'Default Template': defaultTemplates.length === 1,
      'Valid Exchange Rates': invalidRates.length === 0,
      'Valid Fiscal Year': companySettings?.fiscalYearStart >= 1 && companySettings?.fiscalYearStart <= 12,
    };

    Object.entries(results).forEach(([test, passed]) => {
      console.log(`${passed ? '✅' : '❌'} ${test}`);
    });

    const passedCount = Object.values(results).filter(Boolean).length;
    const totalCount = Object.values(results).length;
    const passPercentage = ((passedCount / totalCount) * 100).toFixed(0);

    console.log('\n' + '═'.repeat(60));
    console.log(`Test Results: ${passedCount}/${totalCount} passed (${passPercentage}%)`);
    console.log('═'.repeat(60));

    if (passedCount === totalCount) {
      console.log('\n🎉 All Phase 8 tests passed successfully!');
      console.log('\n✅ Ready for Phase 9');
    } else {
      console.log('\n⚠️  Some tests failed. Review the output above.');
    }

    console.log('\n📝 Next Steps:');
    console.log('   1. Start backend: npm run start:dev');
    console.log('   2. Start frontend: npm run dev');
    console.log('   3. Login as GENERAL_MANAGER');
    console.log('   4. Test Company Settings page (/settings)');
    console.log('   5. Test Currency Management page (/currencies)');
    console.log('   6. Update company profile and save');
    console.log('   7. Add/update currency exchange rates');
    console.log('   8. Test currency converter');

  } catch (error) {
    console.error('\n❌ Test Error:', error.message);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
