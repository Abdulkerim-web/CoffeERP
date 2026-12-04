import { UserRole } from '@prisma/client';
export declare const HR_MANAGER_ROLES: UserRole[];
export declare const INTERNAL_STAFF_ROLES: UserRole[];
export declare const EXTERNAL_PORTAL_ROLES: UserRole[];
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
export declare function isHrManager(role?: string | null): boolean;
export declare function normalizeUtcDate(input?: string | Date | null): Date;
export declare function parseAttendanceTimestamp(raw: string | Date | null | undefined, baseDate: Date): Date | null;
export declare function calculateShiftMetrics(params: {
    checkIn?: Date | null;
    checkOut?: Date | null;
    totalBreakMinutes?: number;
    shift?: ShiftScheduleShape | null;
    workMode?: string;
    explicitStatus?: string;
}): ComputedShiftMetrics;
export declare function buildDayBounds(date: Date): {
    start: Date;
    end: Date;
};
export declare function generateSequenceNo(prefix: string, count: number): string;
