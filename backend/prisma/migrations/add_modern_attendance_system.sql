-- Modern Attendance & Leave Management Upgrade Migration
-- Idempotent PostgreSQL DDL compatible with Supabase PgBouncer

-- 1. Create work_shifts table
CREATE TABLE IF NOT EXISTS "work_shifts" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "startTime" TEXT NOT NULL DEFAULT '08:00',
  "endTime" TEXT NOT NULL DEFAULT '17:00',
  "graceMinutes" INTEGER NOT NULL DEFAULT 15,
  "breakMinutes" INTEGER NOT NULL DEFAULT 60,
  "workingDays" INTEGER[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6]::INTEGER[],
  "color" TEXT NOT NULL DEFAULT '#6366f1',
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "work_shifts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "work_shifts_code_key" UNIQUE ("code"),
  CONSTRAINT "work_shifts_name_key" UNIQUE ("name")
);

-- 2. Extend users table for shift assignment & leave balances
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "shiftId" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "annualLeaveAllowance" INTEGER NOT NULL DEFAULT 20;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sickLeaveAllowance" INTEGER NOT NULL DEFAULT 10;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_shiftId_fkey') THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_shiftId_fkey"
      FOREIGN KEY ("shiftId") REFERENCES "work_shifts"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 3. Extend attendance_records table
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "shiftId" TEXT;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "workMode" TEXT NOT NULL DEFAULT 'ONSITE';
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "breakStart" TIMESTAMP(3);
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "breakEnd" TIMESTAMP(3);
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "totalBreakMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "workedMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "overtimeMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "lateMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "earlyLeaveMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "locationLabel" TEXT;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'WEB';
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "markedById" TEXT;
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_records_shiftId_fkey') THEN
    ALTER TABLE "attendance_records"
      ADD CONSTRAINT "attendance_records_shiftId_fkey"
      FOREIGN KEY ("shiftId") REFERENCES "work_shifts"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "attendance_records_date_idx" ON "attendance_records"("date");
CREATE INDEX IF NOT EXISTS "attendance_records_status_idx" ON "attendance_records"("status");

-- 4. Create attendance_correction_requests table
CREATE TABLE IF NOT EXISTS "attendance_correction_requests" (
  "id" TEXT NOT NULL,
  "requestNo" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "attendanceRecordId" TEXT,
  "date" TIMESTAMP(3) NOT NULL,
  "requestedStatus" TEXT NOT NULL DEFAULT 'PRESENT',
  "requestedWorkMode" TEXT NOT NULL DEFAULT 'ONSITE',
  "requestedCheckIn" TIMESTAMP(3),
  "requestedCheckOut" TIMESTAMP(3),
  "reason" TEXT NOT NULL,
  "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "attendance_correction_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_correction_requests_requestNo_key" UNIQUE ("requestNo")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_correction_requests_userId_fkey') THEN
    ALTER TABLE "attendance_correction_requests"
      ADD CONSTRAINT "attendance_correction_requests_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_correction_requests_reviewedById_fkey') THEN
    ALTER TABLE "attendance_correction_requests"
      ADD CONSTRAINT "attendance_correction_requests_reviewedById_fkey"
      FOREIGN KEY ("reviewedById") REFERENCES "users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_correction_requests_attendanceRecordId_fkey') THEN
    ALTER TABLE "attendance_correction_requests"
      ADD CONSTRAINT "attendance_correction_requests_attendanceRecordId_fkey"
      FOREIGN KEY ("attendanceRecordId") REFERENCES "attendance_records"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "attendance_correction_requests_userId_idx" ON "attendance_correction_requests"("userId");
CREATE INDEX IF NOT EXISTS "attendance_correction_requests_status_idx" ON "attendance_correction_requests"("status");
CREATE INDEX IF NOT EXISTS "attendance_correction_requests_date_idx" ON "attendance_correction_requests"("date");

