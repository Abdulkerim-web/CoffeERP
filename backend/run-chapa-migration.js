require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

async function main() {
  const prisma = new PrismaClient();
  const sql = fs.readFileSync(
    path.join(__dirname, 'prisma/migrations/add_chapa_transactions.sql'),
    'utf8',
  );

  // Split statements respecting DO $$ ... END $$; blocks
  const statements = [];
  let current = '';
  let inDollarBlock = false;

  for (const line of sql.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;
    current += line + '\n';
    const dollarMatches = (trimmed.match(/\$\$/g) || []).length;
    if (dollarMatches % 2 === 1) {
      inDollarBlock = !inDollarBlock;
    }
    if (!inDollarBlock && trimmed.endsWith(';')) {
      statements.push(current.trim());
      current = '';
    }
  }
  if (current.trim()) statements.push(current.trim());

  console.log(`Executing ${statements.length} DDL statements for Chapa integration...`);
  for (const stmt of statements) {
    await prisma.$executeRawUnsafe(stmt);
  }

  const count = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS cnt FROM "chapa_transactions"`);
  console.log('Chapa migration complete. chapa_transactions count:', count);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

