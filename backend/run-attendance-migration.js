const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function runAttendanceMigration() {
  console.log('🚀 Running Modern Attendance & Shift Migration on Supabase DB...\n');
  const sqlPath = path.join(__dirname, 'prisma', 'migrations', 'add_modern_attendance_system.sql');
  const raw = fs.readFileSync(sqlPath, 'utf8');

  // Split statements cleanly respecting DO $$ ... END $$; blocks
  const statements = [];
  let buffer = '';
  let inDollarBlock = false;

  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;
    buffer += line + '\n';
    if (trimmed.includes('DO $$')) inDollarBlock = true;
    if (inDollarBlock && trimmed.endsWith('END $$;')) {
      statements.push(buffer.trim());
      buffer = '';
      inDollarBlock = false;
    } else if (!inDollarBlock && trimmed.endsWith(';')) {
      statements.push(buffer.trim());
      buffer = '';
    }
  }
  if (buffer.trim()) statements.push(buffer.trim());

  try {
    for (const stmt of statements) {
      await prisma.$executeRawUnsafe(stmt);
    }
    console.log(`✅ Executed ${statements.length} DDL statements successfully.`);

    // Seed default shifts idempotently
    const shifts = [
      {
        code: 'SHIFT-DAY',
        name: 'Standard Day Shift',
        startTime: '08:00',
        endTime: '17:00',
        graceMinutes: 15,
        breakMinutes: 60,
        workingDays: [1, 2, 3, 4, 5, 6],
        color: '#6366f1',
        isDefault: true,
      },
      {
        code: 'SHIFT-AM',
        name: 'Morning Roastery Shift',
        startTime: '06:00',
        endTime: '14:00',
        graceMinutes: 10,
        breakMinutes: 45,
        workingDays: [1, 2, 3, 4, 5, 6],
        color: '#f59e0b',
        isDefault: false,
      },
      {
        code: 'SHIFT-PM',
        name: 'Afternoon Packing Shift',
        startTime: '14:00',
        endTime: '22:00',
        graceMinutes: 15,
        breakMinutes: 45,
        workingDays: [1, 2, 3, 4, 5, 6],
        color: '#10b981',
        isDefault: false,
      },
      {
        code: 'SHIFT-FLD',
        name: 'Logistics & Delivery Shift',
        startTime: '07:30',
        endTime: '16:30',
        graceMinutes: 20,
        breakMinutes: 60,
        workingDays: [1, 2, 3, 4, 5, 6],
        color: '#06b6d4',
        isDefault: false,
      },
    ];

    for (const s of shifts) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "work_shifts" ("id", "code", "name", "startTime", "endTime", "graceMinutes", "breakMinutes", "workingDays", "color", "isDefault", "isActive")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, true)
         ON CONFLICT ("code") DO NOTHING`,
        s.code,
        s.name,
        s.startTime,
        s.endTime,
        s.graceMinutes,
        s.breakMinutes,
        s.workingDays,
        s.color,
        s.isDefault,
      );
    }
    console.log('✅ Default work shifts ensured.');

    // Backfill workedMinutes for existing attendance_records that have checkIn & checkOut
    await prisma.$executeRawUnsafe(`
      UPDATE "attendance_records"
      SET "workedMinutes" = GREATEST(0, ROUND(EXTRACT(EPOCH FROM ("checkOut" - "checkIn")) / 60)::INTEGER)
      WHERE "checkIn" IS NOT NULL AND "checkOut" IS NOT NULL AND "workedMinutes" = 0
    `);
    console.log('✅ Backfilled workedMinutes on existing records.');
  } finally {
    await prisma.$disconnect();
  }
}

runAttendanceMigration().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});

