import { BadRequestException } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const HR_MANAGER_ROLES: UserRole[] = [
  UserRole.GENERAL_MANAGER,
  UserRole.OPERATIONS_MANAGER,
  UserRole.HR_MANAGER,
];

export const INTERNAL_STAFF_ROLES: UserRole[] = [
  UserRole.GENERAL_MANAGER,
  UserRole.OPERATIONS_MANAGER,
  UserRole.HR_MANAGER,
  UserRole.INVENTORY_MANAGER,
  UserRole.HEAD_ROASTER,
  UserRole.STORE_KEEPER,
  UserRole.QUALITY_INSPECTOR,
  UserRole.ACCOUNTANT,
  UserRole.DELIVERY_DRIVER,
  UserRole.SALES_REP,
];

export const EXTERNAL_PORTAL_ROLES: UserRole[] = [
  UserRole.CUSTOMER,
  UserRole.SUPPLIER,
];

export interface ShiftScheduleShape {
  id?: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  breakMinutes: number;
}

export interface ComputedShiftMetrics {
  status: string;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  workedMinutes: number;
  overtimeMinutes: number;
}

export function isHrManager(role?: string | null): boolean {
  return Boolean(role && HR_MANAGER_ROLES.includes(role as UserRole));
}

/**
 * Normalizes a date or YYYY-MM-DD string to UTC midnight (00:00:00.000Z)
 * so daily attendance records never duplicate due to time-of-day drift.
 */
export function normalizeUtcDate(input?: string | Date | null): Date {
  if (!input) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]) - 1;
      const day = Number(dateOnlyMatch[3]);
      const dt = new Date(Date.UTC(year, month, day));
      if (Number.isNaN(dt.getTime())) {
        throw new BadRequestException(`Invalid date value: ${input}`);
      }
      return dt;
    }
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid date value: ${String(input)}`);
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

/**
 * Parses an ISO timestamp or HH:mm string relative to a normalized target date.
 */
export function parseAttendanceTimestamp(
  raw: string | Date | null | undefined,
  baseDate: Date,
): Date | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw new BadRequestException('Invalid timestamp');
    }
    return raw;
  }

  const trimmed = raw.trim();
  const timeMatch = trimmed.match(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
  if (timeMatch) {
    const hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);
    const seconds = Number(timeMatch[3] || 0);
    // Construct in local server time on the matching calendar day
    return new Date(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth(),
      baseDate.getUTCDate(),
      hours,
      minutes,
      seconds,
      0,
    );
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid timestamp: ${raw}`);
  }
  return parsed;
}

/**
 * Builds local shift start/end Date instances matching the calendar day of the reference timestamp.
 */
function buildShiftWindow(referenceInstant: Date, shift: ShiftScheduleShape) {
  const [sh, sm] = shift.startTime.split(':').map(Number);
  const [eh, em] = shift.endTime.split(':').map(Number);

  const scheduledStart = new Date(
    referenceInstant.getFullYear(),
    referenceInstant.getMonth(),
    referenceInstant.getDate(),
    sh,
    sm,
    0,
    0,
  );
  const scheduledEnd = new Date(
    referenceInstant.getFullYear(),
    referenceInstant.getMonth(),
    referenceInstant.getDate(),
    eh,
    em,
    0,
    0,
  );
  // Support overnight shifts if endTime <= startTime
  if (scheduledEnd.getTime() <= scheduledStart.getTime()) {
    scheduledEnd.setDate(scheduledEnd.getDate() + 1);
  }

  const expectedWorkMinutes = Math.max(
    60,
    Math.round((scheduledEnd.getTime() - scheduledStart.getTime()) / 60000) -
      Math.max(0, shift.breakMinutes || 0),
  );

  return { scheduledStart, scheduledEnd, expectedWorkMinutes };
}

/**
 * Computes late minutes, early leave minutes, net worked minutes, overtime minutes,
 * and derived status ('PRESENT' vs 'LATE') from checkIn/checkOut and shift rules.
 */
export function calculateShiftMetrics(params: {
  checkIn?: Date | null;
  checkOut?: Date | null;
  totalBreakMinutes?: number;
  shift?: ShiftScheduleShape | null;
  workMode?: string;
  explicitStatus?: string;
}): ComputedShiftMetrics {
  const shift: ShiftScheduleShape = params.shift ?? {
    startTime: '08:00',
    endTime: '17:00',
    graceMinutes: 15,
    breakMinutes: 60,
  };

  let lateMinutes = 0;
  let earlyLeaveMinutes = 0;
  let workedMinutes = 0;
  let overtimeMinutes = 0;

  if (params.checkIn) {
    const { scheduledStart, scheduledEnd, expectedWorkMinutes } = buildShiftWindow(
      params.checkIn,
      shift,
    );

    const diffStartMin = Math.round((params.checkIn.getTime() - scheduledStart.getTime()) / 60000);
    if (diffStartMin > (shift.graceMinutes ?? 15)) {
      lateMinutes = diffStartMin;
    }

    if (params.checkOut) {
      if (params.checkOut.getTime() < params.checkIn.getTime()) {
        throw new BadRequestException('Check-out time cannot be earlier than check-in time.');
      }
      const grossMinutes = Math.round(
        (params.checkOut.getTime() - params.checkIn.getTime()) / 60000,
      );
      const breakDeduct = Math.max(0, params.totalBreakMinutes ?? 0);
      workedMinutes = Math.max(0, grossMinutes - breakDeduct);
      overtimeMinutes = Math.max(0, workedMinutes - expectedWorkMinutes);

      const diffEndMin = Math.round((scheduledEnd.getTime() - params.checkOut.getTime()) / 60000);
      if (diffEndMin > 10) {
        earlyLeaveMinutes = diffEndMin;
      }
    }
  }

  let status = params.explicitStatus;
  if (!status) {
    if (params.workMode === 'REMOTE') {
      status = 'REMOTE';
    } else if (lateMinutes > 0) {
      status = 'LATE';
    } else {
      status = 'PRESENT';
    }
  }

  return {
    status,
    lateMinutes,
    earlyLeaveMinutes,
    workedMinutes,
    overtimeMinutes,
  };
}

export function buildDayBounds(date: Date): { start: Date; end: Date } {
  const start = normalizeUtcDate(date);
  const end = new Date(start.getTime() + 86400000 - 1);
  return { start, end };
}

export function generateSequenceNo(prefix: string, count: number): string {
  return `${prefix}-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
}

