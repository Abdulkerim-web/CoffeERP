"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXTERNAL_PORTAL_ROLES = exports.INTERNAL_STAFF_ROLES = exports.HR_MANAGER_ROLES = void 0;
exports.isHrManager = isHrManager;
exports.normalizeUtcDate = normalizeUtcDate;
exports.parseAttendanceTimestamp = parseAttendanceTimestamp;
exports.calculateShiftMetrics = calculateShiftMetrics;
exports.buildDayBounds = buildDayBounds;
exports.generateSequenceNo = generateSequenceNo;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
exports.HR_MANAGER_ROLES = [
    client_1.UserRole.GENERAL_MANAGER,
    client_1.UserRole.OPERATIONS_MANAGER,
    client_1.UserRole.HR_MANAGER,
];
exports.INTERNAL_STAFF_ROLES = [
    client_1.UserRole.GENERAL_MANAGER,
    client_1.UserRole.OPERATIONS_MANAGER,
    client_1.UserRole.HR_MANAGER,
    client_1.UserRole.INVENTORY_MANAGER,
    client_1.UserRole.HEAD_ROASTER,
    client_1.UserRole.STORE_KEEPER,
    client_1.UserRole.QUALITY_INSPECTOR,
    client_1.UserRole.ACCOUNTANT,
    client_1.UserRole.DELIVERY_DRIVER,
    client_1.UserRole.SALES_REP,
];
exports.EXTERNAL_PORTAL_ROLES = [
    client_1.UserRole.CUSTOMER,
    client_1.UserRole.SUPPLIER,
];
function isHrManager(role) {
    return Boolean(role && exports.HR_MANAGER_ROLES.includes(role));
}
function normalizeUtcDate(input) {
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
                throw new common_1.BadRequestException(`Invalid date value: ${input}`);
            }
            return dt;
        }
    }
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) {
        throw new common_1.BadRequestException(`Invalid date value: ${String(input)}`);
    }
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}
function parseAttendanceTimestamp(raw, baseDate) {
    if (raw === undefined || raw === null || raw === '')
        return null;
    if (raw instanceof Date) {
        if (Number.isNaN(raw.getTime())) {
            throw new common_1.BadRequestException('Invalid timestamp');
        }
        return raw;
    }
    const trimmed = raw.trim();
    const timeMatch = trimmed.match(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
    if (timeMatch) {
        const hours = Number(timeMatch[1]);
        const minutes = Number(timeMatch[2]);
        const seconds = Number(timeMatch[3] || 0);
        return new Date(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate(), hours, minutes, seconds, 0);
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
        throw new common_1.BadRequestException(`Invalid timestamp: ${raw}`);
    }
    return parsed;
}
function buildShiftWindow(referenceInstant, shift) {
    const [sh, sm] = shift.startTime.split(':').map(Number);
    const [eh, em] = shift.endTime.split(':').map(Number);
    const scheduledStart = new Date(referenceInstant.getFullYear(), referenceInstant.getMonth(), referenceInstant.getDate(), sh, sm, 0, 0);
    const scheduledEnd = new Date(referenceInstant.getFullYear(), referenceInstant.getMonth(), referenceInstant.getDate(), eh, em, 0, 0);
    if (scheduledEnd.getTime() <= scheduledStart.getTime()) {
        scheduledEnd.setDate(scheduledEnd.getDate() + 1);
    }
    const expectedWorkMinutes = Math.max(60, Math.round((scheduledEnd.getTime() - scheduledStart.getTime()) / 60000) -
        Math.max(0, shift.breakMinutes || 0));
    return { scheduledStart, scheduledEnd, expectedWorkMinutes };
}
function calculateShiftMetrics(params) {
    const shift = params.shift ?? {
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
        const { scheduledStart, scheduledEnd, expectedWorkMinutes } = buildShiftWindow(params.checkIn, shift);
        const diffStartMin = Math.round((params.checkIn.getTime() - scheduledStart.getTime()) / 60000);
        if (diffStartMin > (shift.graceMinutes ?? 15)) {
            lateMinutes = diffStartMin;
        }
        if (params.checkOut) {
            if (params.checkOut.getTime() < params.checkIn.getTime()) {
                throw new common_1.BadRequestException('Check-out time cannot be earlier than check-in time.');
            }
            const grossMinutes = Math.round((params.checkOut.getTime() - params.checkIn.getTime()) / 60000);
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
        }
        else if (lateMinutes > 0) {
            status = 'LATE';
        }
        else {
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
function buildDayBounds(date) {
    const start = normalizeUtcDate(date);
    const end = new Date(start.getTime() + 86400000 - 1);
    return { start, end };
}
function generateSequenceNo(prefix, count) {
    return `${prefix}-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
}
//# sourceMappingURL=hr.helpers.js.map