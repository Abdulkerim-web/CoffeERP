"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HrService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
const audit_service_1 = require("../audit/audit.service");
const hr_dto_1 = require("./dto/hr.dto");
const hr_helpers_1 = require("./hr.helpers");
const ATTENDANCE_USER_SELECT = {
    id: true,
    name: true,
    employeeId: true,
    department: true,
    role: true,
    avatarColor: true,
    shiftId: true,
};
const SHIFT_SELECT = {
    id: true,
    code: true,
    name: true,
    startTime: true,
    endTime: true,
    graceMinutes: true,
    breakMinutes: true,
    color: true,
    isDefault: true,
};
let HrService = class HrService {
    constructor(prisma, notificationsService, auditService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.auditService = auditService;
    }
    async resolveShiftForUser(db, userId, overrideShiftId) {
        if (overrideShiftId) {
            const explicit = await db.workShift.findUnique({ where: { id: overrideShiftId } });
            if (explicit)
                return explicit;
        }
        const user = await db.user.findUnique({
            where: { id: userId },
            select: { shift: true },
        });
        if (user?.shift)
            return user.shift;
        return db.workShift.findFirst({
            where: { isDefault: true, isActive: true },
            orderBy: { createdAt: 'asc' },
        });
    }
    async findDayRecord(db, userId, date) {
        const { start, end } = (0, hr_helpers_1.buildDayBounds)(date);
        return db.attendanceRecord.findFirst({
            where: { userId, date: { gte: start, lte: end } },
            orderBy: { createdAt: 'desc' },
            include: {
                users: { select: ATTENDANCE_USER_SELECT },
                shift: { select: SHIFT_SELECT },
            },
        });
    }
    mapLeaveRow(row) {
        return {
            ...row,
            user: row.users_leave_requests_userIdTousers ?? null,
            approvedBy: row.users_leave_requests_approvedByIdTousers ?? null,
        };
    }
    async getHrSummary() {
        const { start: todayStart, end: todayEnd } = (0, hr_helpers_1.buildDayBounds)(new Date());
        const now = new Date();
        const [totalEmployees, activeLeaves, pendingLeaves, pendingCorrections, todayRecords, shiftsCount,] = await Promise.all([
            this.prisma.user.count({
                where: { status: 'ACTIVE', role: { notIn: hr_helpers_1.EXTERNAL_PORTAL_ROLES } },
            }),
            this.prisma.leaveRequest.count({
                where: { status: 'APPROVED', startDate: { lte: now }, endDate: { gte: todayStart } },
            }),
            this.prisma.leaveRequest.count({ where: { status: 'PENDING' } }),
            this.prisma.attendanceCorrectionRequest.count({ where: { status: 'PENDING' } }),
            this.prisma.attendanceRecord.findMany({
                where: { date: { gte: todayStart, lte: todayEnd } },
                select: {
                    status: true,
                    workMode: true,
                    checkIn: true,
                    checkOut: true,
                    breakStart: true,
                    breakEnd: true,
                    workedMinutes: true,
                    overtimeMinutes: true,
                    lateMinutes: true,
                },
            }),
            this.prisma.workShift.count({ where: { isActive: true } }),
        ]);
        const presentStatuses = new Set(['PRESENT', 'LATE', 'REMOTE', 'HALF_DAY']);
        const presentToday = todayRecords.filter((r) => presentStatuses.has(r.status)).length;
        const lateToday = todayRecords.filter((r) => r.status === 'LATE').length;
        const remoteToday = todayRecords.filter((r) => r.status === 'REMOTE' || r.workMode === 'REMOTE').length;
        const absentToday = todayRecords.filter((r) => r.status === 'ABSENT').length;
        const currentlyClockedIn = todayRecords.filter((r) => r.checkIn && !r.checkOut).length;
        const onBreakNow = todayRecords.filter((r) => r.checkIn && !r.checkOut && r.breakStart && !r.breakEnd).length;
        const completedWithMinutes = todayRecords.filter((r) => r.workedMinutes > 0);
        const avgWorkedHoursToday = completedWithMinutes.length > 0
            ? Number((completedWithMinutes.reduce((acc, r) => acc + r.workedMinutes, 0) /
                completedWithMinutes.length /
                60).toFixed(1))
            : 0;
        const attendanceRateToday = totalEmployees > 0 ? Math.round((presentToday / totalEmployees) * 100) : 0;
        const punctualityRateToday = presentToday > 0 ? Math.round(((presentToday - lateToday) / presentToday) * 100) : 100;
        return {
            totalEmployees,
            activeLeaves,
            pendingLeaves,
            pendingCorrections,
            presentToday,
            lateToday,
            remoteToday,
            absentToday,
            currentlyClockedIn,
            onBreakNow,
            avgWorkedHoursToday,
            attendanceRateToday,
            punctualityRateToday,
            shiftsCount,
        };
    }
    async getMyAttendanceStatus(userId) {
        const today = (0, hr_helpers_1.normalizeUtcDate)();
        const weekStart = new Date(today.getTime() - 6 * 86400000);
        const { end: todayEnd } = (0, hr_helpers_1.buildDayBounds)(today);
        const [todayRecord, shift, recentRecords, pendingCorrections, approvedLeaveToday] = await Promise.all([
            this.findDayRecord(this.prisma, userId, today),
            this.resolveShiftForUser(this.prisma, userId),
            this.prisma.attendanceRecord.findMany({
                where: { userId, date: { gte: weekStart, lte: todayEnd } },
                orderBy: { date: 'desc' },
                include: { shift: { select: SHIFT_SELECT } },
            }),
            this.prisma.attendanceCorrectionRequest.count({
                where: { userId, status: 'PENDING' },
            }),
            this.prisma.leaveRequest.findFirst({
                where: {
                    userId,
                    status: 'APPROVED',
                    startDate: { lte: todayEnd },
                    endDate: { gte: today },
                },
            }),
        ]);
        const weeklyWorkedMinutes = recentRecords.reduce((sum, r) => sum + (r.workedMinutes || 0), 0);
        const weeklyOvertimeMinutes = recentRecords.reduce((sum, r) => sum + (r.overtimeMinutes || 0), 0);
        const weeklyLateCount = recentRecords.filter((r) => r.status === 'LATE').length;
        let clockState = 'NOT_CLOCKED_IN';
        if (todayRecord) {
            if (todayRecord.status === 'ON_LEAVE' && !todayRecord.checkIn) {
                clockState = 'ON_LEAVE';
            }
            else if (todayRecord.checkIn && !todayRecord.checkOut) {
                clockState =
                    todayRecord.breakStart && !todayRecord.breakEnd ? 'ON_BREAK' : 'CLOCKED_IN';
            }
            else if (todayRecord.checkOut) {
                clockState = 'CLOCKED_OUT';
            }
        }
        else if (approvedLeaveToday) {
            clockState = 'ON_LEAVE';
        }
        return {
            date: today.toISOString(),
            clockState,
            todayRecord,
            assignedShift: shift,
            approvedLeaveToday,
            pendingCorrections,
            weekSummary: {
                daysLogged: recentRecords.length,
                workedHours: Number((weeklyWorkedMinutes / 60).toFixed(1)),
                overtimeHours: Number((weeklyOvertimeMinutes / 60).toFixed(1)),
                lateCount: weeklyLateCount,
            },
            recentRecords,
        };
    }
    async clockIn(userId, dto) {
        const today = (0, hr_helpers_1.normalizeUtcDate)();
        const now = new Date();
        const record = await this.prisma.$transaction(async (tx) => {
            const existing = await this.findDayRecord(tx, userId, today);
            if (existing?.checkIn) {
                throw new common_1.ConflictException('You have already clocked in for today.');
            }
            const shift = await this.resolveShiftForUser(tx, userId, dto.shiftId);
            const workMode = dto.workMode ?? hr_dto_1.WorkModeValue.ONSITE;
            const metrics = (0, hr_helpers_1.calculateShiftMetrics)({
                checkIn: now,
                shift,
                workMode,
            });
            const payload = {
                userId,
                shiftId: shift?.id ?? null,
                date: today,
                status: metrics.status,
                workMode,
                checkIn: now,
                lateMinutes: metrics.lateMinutes,
                locationLabel: dto.locationLabel?.trim() ||
                    (workMode === 'REMOTE'
                        ? 'Remote Workspace'
                        : workMode === 'FIELD'
                            ? 'Field / Route'
                            : 'Flavor Roastery HQ'),
                source: 'WEB',
                notes: dto.notes?.trim() || null,
            };
            if (existing) {
                return tx.attendanceRecord.update({
                    where: { id: existing.id },
                    data: {
                        shiftId: payload.shiftId,
                        status: payload.status,
                        workMode: payload.workMode,
                        checkIn: now,
                        lateMinutes: metrics.lateMinutes,
                        locationLabel: payload.locationLabel,
                        source: 'WEB',
                        notes: payload.notes ?? existing.notes,
                    },
                    include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
                });
            }
            return tx.attendanceRecord.create({
                data: payload,
                include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
            });
        });
        await this.auditService?.log({
            userId,
            action: client_1.AuditAction.CREATE,
            entityType: 'AttendanceRecord',
            entityId: record.id,
            newValues: {
                date: today.toISOString(),
                status: record.status,
                workMode: record.workMode,
                checkIn: record.checkIn,
                lateMinutes: record.lateMinutes,
            },
            notes: `Employee clocked in (${record.workMode})`,
        });
        return record;
    }
    async startBreak(userId, dto) {
        const today = (0, hr_helpers_1.normalizeUtcDate)();
        const now = new Date();
        return this.prisma.$transaction(async (tx) => {
            const record = await this.findDayRecord(tx, userId, today);
            if (!record || !record.checkIn) {
                throw new common_1.BadRequestException('Please clock in before starting a break.');
            }
            if (record.checkOut) {
                throw new common_1.BadRequestException('Cannot start a break after clocking out.');
            }
            if (record.breakStart && !record.breakEnd) {
                throw new common_1.ConflictException('A break is already in progress.');
            }
            const noteLine = dto.notes?.trim();
            return tx.attendanceRecord.update({
                where: { id: record.id },
                data: {
                    breakStart: now,
                    breakEnd: null,
                    ...(noteLine ? { notes: [record.notes, noteLine].filter(Boolean).join(' | ') } : {}),
                },
                include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
            });
        });
    }
    async endBreak(userId, _dto) {
        const today = (0, hr_helpers_1.normalizeUtcDate)();
        const now = new Date();
        return this.prisma.$transaction(async (tx) => {
            const record = await this.findDayRecord(tx, userId, today);
            if (!record || !record.breakStart || record.breakEnd) {
                throw new common_1.BadRequestException('No active break to end.');
            }
            const breakDelta = Math.max(1, Math.round((now.getTime() - record.breakStart.getTime()) / 60000));
            return tx.attendanceRecord.update({
                where: { id: record.id },
                data: {
                    breakEnd: now,
                    totalBreakMinutes: (record.totalBreakMinutes || 0) + breakDelta,
                },
                include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
            });
        });
    }
    async clockOut(userId, dto) {
        const today = (0, hr_helpers_1.normalizeUtcDate)();
        const now = new Date();
        const updated = await this.prisma.$transaction(async (tx) => {
            const record = await this.findDayRecord(tx, userId, today);
            if (!record || !record.checkIn) {
                throw new common_1.BadRequestException('You must clock in before clocking out.');
            }
            if (record.checkOut) {
                throw new common_1.ConflictException('You have already clocked out for today.');
            }
            let totalBreakMinutes = record.totalBreakMinutes || 0;
            let breakEnd = record.breakEnd;
            if (record.breakStart && !record.breakEnd) {
                const extraBreak = Math.max(0, Math.round((now.getTime() - record.breakStart.getTime()) / 60000));
                totalBreakMinutes += extraBreak;
                breakEnd = now;
            }
            const shift = await this.resolveShiftForUser(tx, userId, record.shiftId);
            const metrics = (0, hr_helpers_1.calculateShiftMetrics)({
                checkIn: record.checkIn,
                checkOut: now,
                totalBreakMinutes,
                shift,
                workMode: record.workMode,
                explicitStatus: record.status,
            });
            return tx.attendanceRecord.update({
                where: { id: record.id },
                data: {
                    checkOut: now,
                    breakEnd,
                    totalBreakMinutes,
                    workedMinutes: metrics.workedMinutes,
                    overtimeMinutes: metrics.overtimeMinutes,
                    earlyLeaveMinutes: metrics.earlyLeaveMinutes,
                    ...(dto.notes?.trim()
                        ? { notes: [record.notes, dto.notes.trim()].filter(Boolean).join(' | ') }
                        : {}),
                },
                include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
            });
        });
        await this.auditService?.log({
            userId,
            action: client_1.AuditAction.UPDATE,
            entityType: 'AttendanceRecord',
            entityId: updated.id,
            newValues: {
                checkOut: updated.checkOut,
                workedMinutes: updated.workedMinutes,
                overtimeMinutes: updated.overtimeMinutes,
            },
            notes: `Employee clocked out (${updated.workedMinutes} mins worked)`,
        });
        return updated;
    }
    async getMyHistory(userId, query) {
        const now = new Date();
        const month = query.month ?? now.getUTCMonth() + 1;
        const year = query.year ?? now.getUTCFullYear();
        const start = new Date(Date.UTC(year, month - 1, 1));
        const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
        const records = await this.prisma.attendanceRecord.findMany({
            where: { userId, date: { gte: start, lte: end } },
            orderBy: { date: 'desc' },
            include: { shift: { select: SHIFT_SELECT } },
        });
        return { month, year, records };
    }
    async getAttendance(query, actor) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(200, Math.max(1, Number(query.limit) || 50));
        const skip = (page - 1) * limit;
        const where = {};
        if (actor && !(0, hr_helpers_1.isHrManager)(actor.role) && actor.role !== client_1.UserRole.ACCOUNTANT) {
            where.userId = actor.id;
        }
        else if (query.userId) {
            where.userId = query.userId;
        }
        if (query.date) {
            const { start, end } = (0, hr_helpers_1.buildDayBounds)((0, hr_helpers_1.normalizeUtcDate)(query.date));
            where.date = { gte: start, lte: end };
        }
        else if (query.startDate || query.endDate) {
            where.date = {};
            if (query.startDate)
                where.date.gte = (0, hr_helpers_1.normalizeUtcDate)(query.startDate);
            if (query.endDate)
                where.date.lte = (0, hr_helpers_1.buildDayBounds)((0, hr_helpers_1.normalizeUtcDate)(query.endDate)).end;
        }
        if (query.status)
            where.status = query.status;
        if (query.workMode)
            where.workMode = query.workMode;
        if (query.department || query.search) {
            where.users = {
                ...(query.department ? { department: query.department } : {}),
                ...(query.search?.trim()
                    ? {
                        OR: [
                            { name: { contains: query.search.trim(), mode: 'insensitive' } },
                            { employeeId: { contains: query.search.trim(), mode: 'insensitive' } },
                            { department: { contains: query.search.trim(), mode: 'insensitive' } },
                        ],
                    }
                    : {}),
            };
        }
        const [data, total] = await Promise.all([
            this.prisma.attendanceRecord.findMany({
                where,
                skip,
                take: limit,
                orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
                include: {
                    users: { select: ATTENDANCE_USER_SELECT },
                    shift: { select: SHIFT_SELECT },
                },
            }),
            this.prisma.attendanceRecord.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getTodayRoster(query) {
        const targetDate = (0, hr_helpers_1.normalizeUtcDate)(query.date);
        const { start, end } = (0, hr_helpers_1.buildDayBounds)(targetDate);
        const userWhere = {
            status: 'ACTIVE',
            role: { notIn: hr_helpers_1.EXTERNAL_PORTAL_ROLES },
            ...(query.department ? { department: query.department } : {}),
            ...(query.search?.trim()
                ? {
                    OR: [
                        { name: { contains: query.search.trim(), mode: 'insensitive' } },
                        { employeeId: { contains: query.search.trim(), mode: 'insensitive' } },
                        { department: { contains: query.search.trim(), mode: 'insensitive' } },
                    ],
                }
                : {}),
        };
        const [employees, records, approvedLeaves] = await Promise.all([
            this.prisma.user.findMany({
                where: userWhere,
                orderBy: [{ department: 'asc' }, { name: 'asc' }],
                select: {
                    ...ATTENDANCE_USER_SELECT,
                    shift: { select: SHIFT_SELECT },
                },
            }),
            this.prisma.attendanceRecord.findMany({
                where: { date: { gte: start, lte: end } },
                include: { shift: { select: SHIFT_SELECT } },
            }),
            this.prisma.leaveRequest.findMany({
                where: {
                    status: 'APPROVED',
                    startDate: { lte: end },
                    endDate: { gte: start },
                },
                select: { id: true, userId: true, requestNo: true, leaveType: true },
            }),
        ]);
        const recordMap = new Map(records.map((r) => [r.userId, r]));
        const leaveMap = new Map(approvedLeaves.map((l) => [l.userId, l]));
        const roster = employees
            .map((emp) => {
            const rec = recordMap.get(emp.id) ?? null;
            const leave = leaveMap.get(emp.id) ?? null;
            let effectiveStatus = rec?.status ?? (leave ? 'ON_LEAVE' : 'NOT_CHECKED_IN');
            if (rec?.checkIn && !rec?.checkOut && rec.breakStart && !rec.breakEnd) {
                effectiveStatus = 'ON_BREAK';
            }
            return {
                user: emp,
                record: rec,
                leave,
                effectiveStatus,
            };
        })
            .filter((row) => {
            if (!query.status || query.status === 'ALL')
                return true;
            if (query.status === 'CLOCKED_IN') {
                return Boolean(row.record?.checkIn && !row.record?.checkOut);
            }
            if (query.status === 'ON_BREAK') {
                return row.effectiveStatus === 'ON_BREAK';
            }
            return row.effectiveStatus === query.status || row.record?.status === query.status;
        });
        const departments = Array.from(new Set(employees.map((e) => e.department))).sort();
        return {
            date: targetDate.toISOString(),
            departments,
            roster,
        };
    }
    async getMonthlyCalendar(query) {
        const now = new Date();
        const month = query.month ?? now.getUTCMonth() + 1;
        const year = query.year ?? now.getUTCFullYear();
        const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const start = new Date(Date.UTC(year, month - 1, 1));
        const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
        const userWhere = {
            status: 'ACTIVE',
            role: { notIn: hr_helpers_1.EXTERNAL_PORTAL_ROLES },
            ...(query.department ? { department: query.department } : {}),
            ...(query.userId ? { id: query.userId } : {}),
        };
        const [employees, records, approvedLeaves] = await Promise.all([
            this.prisma.user.findMany({
                where: userWhere,
                orderBy: [{ department: 'asc' }, { name: 'asc' }],
                select: {
                    ...ATTENDANCE_USER_SELECT,
                    shift: { select: SHIFT_SELECT },
                },
            }),
            this.prisma.attendanceRecord.findMany({
                where: {
                    date: { gte: start, lte: end },
                    ...(query.userId ? { userId: query.userId } : {}),
                },
                orderBy: { date: 'asc' },
            }),
            this.prisma.leaveRequest.findMany({
                where: {
                    status: 'APPROVED',
                    startDate: { lte: end },
                    endDate: { gte: start },
                    ...(query.userId ? { userId: query.userId } : {}),
                },
            }),
        ]);
        const recordLookup = new Map();
        for (const r of records) {
            const d = r.date.getUTCDate();
            recordLookup.set(`${r.userId}:${d}`, r);
        }
        const leaveDayLookup = new Map();
        for (const lv of approvedLeaves) {
            const s = Math.max(1, lv.startDate < start ? 1 : lv.startDate.getUTCDate());
            const e = Math.min(daysInMonth, lv.endDate > end ? daysInMonth : lv.endDate.getUTCDate());
            for (let day = s; day <= e; day++) {
                leaveDayLookup.set(`${lv.userId}:${day}`, lv.leaveType);
            }
        }
        const rows = employees.map((emp) => {
            const days = {};
            let presentCount = 0;
            let lateCount = 0;
            let absentCount = 0;
            let leaveCount = 0;
            let remoteCount = 0;
            let halfDayCount = 0;
            let workedMinutes = 0;
            let overtimeMinutes = 0;
            for (let day = 1; day <= daysInMonth; day++) {
                const rec = recordLookup.get(`${emp.id}:${day}`);
                if (rec) {
                    days[day] = {
                        id: rec.id,
                        status: rec.status,
                        workMode: rec.workMode,
                        checkIn: rec.checkIn,
                        checkOut: rec.checkOut,
                        workedMinutes: rec.workedMinutes,
                        lateMinutes: rec.lateMinutes,
                        overtimeMinutes: rec.overtimeMinutes,
                        notes: rec.notes,
                    };
                    workedMinutes += rec.workedMinutes || 0;
                    overtimeMinutes += rec.overtimeMinutes || 0;
                    if (rec.status === 'PRESENT')
                        presentCount++;
                    else if (rec.status === 'LATE') {
                        presentCount++;
                        lateCount++;
                    }
                    else if (rec.status === 'REMOTE') {
                        presentCount++;
                        remoteCount++;
                    }
                    else if (rec.status === 'HALF_DAY') {
                        presentCount += 0.5;
                        halfDayCount++;
                    }
                    else if (rec.status === 'ON_LEAVE') {
                        leaveCount++;
                    }
                    else if (rec.status === 'ABSENT') {
                        absentCount++;
                    }
                }
                else {
                    const leaveType = leaveDayLookup.get(`${emp.id}:${day}`);
                    if (leaveType) {
                        days[day] = { status: 'ON_LEAVE', notes: `Approved ${leaveType} leave` };
                        leaveCount++;
                    }
                }
            }
            const trackedDays = presentCount + absentCount;
            const attendancePct = trackedDays > 0 ? Math.round((presentCount / trackedDays) * 100) : 100;
            return {
                user: emp,
                days,
                stats: {
                    presentDays: presentCount,
                    lateDays: lateCount,
                    absentDays: absentCount,
                    leaveDays: leaveCount,
                    remoteDays: remoteCount,
                    halfDays: halfDayCount,
                    workedHours: Number((workedMinutes / 60).toFixed(1)),
                    overtimeHours: Number((overtimeMinutes / 60).toFixed(1)),
                    attendancePct,
                },
            };
        });
        return { month, year, daysInMonth, rows };
    }
    async getAttendanceAnalytics(query) {
        const days = Math.min(90, Math.max(7, Number(query.days) || 14));
        const endDay = (0, hr_helpers_1.buildDayBounds)(new Date()).end;
        const startDay = new Date((0, hr_helpers_1.normalizeUtcDate)().getTime() - (days - 1) * 86400000);
        const userWhere = {
            status: 'ACTIVE',
            role: { notIn: hr_helpers_1.EXTERNAL_PORTAL_ROLES },
            ...(query.department ? { department: query.department } : {}),
        };
        const [employees, records] = await Promise.all([
            this.prisma.user.findMany({
                where: userWhere,
                select: ATTENDANCE_USER_SELECT,
            }),
            this.prisma.attendanceRecord.findMany({
                where: {
                    date: { gte: startDay, lte: endDay },
                    ...(query.department ? { users: { department: query.department } } : {}),
                },
                include: { users: { select: ATTENDANCE_USER_SELECT } },
                orderBy: { date: 'asc' },
            }),
        ]);
        const dailyMap = new Map();
        for (let i = 0; i < days; i++) {
            const dt = new Date(startDay.getTime() + i * 86400000);
            const iso = dt.toISOString().slice(0, 10);
            const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
            dailyMap.set(iso, {
                date: iso,
                label,
                present: 0,
                late: 0,
                remote: 0,
                absent: 0,
                onLeave: 0,
                halfDay: 0,
            });
        }
        const statusTotals = {
            PRESENT: 0,
            LATE: 0,
            REMOTE: 0,
            HALF_DAY: 0,
            ON_LEAVE: 0,
            ABSENT: 0,
        };
        const deptAgg = new Map();
        for (const emp of employees) {
            const cur = deptAgg.get(emp.department) ?? {
                department: emp.department,
                employees: 0,
                present: 0,
                late: 0,
                absent: 0,
                workedMinutes: 0,
            };
            cur.employees++;
            deptAgg.set(emp.department, cur);
        }
        const empScore = new Map();
        for (const r of records) {
            const iso = r.date.toISOString().slice(0, 10);
            const bucket = dailyMap.get(iso);
            if (bucket) {
                if (r.status === 'PRESENT')
                    bucket.present++;
                else if (r.status === 'LATE')
                    bucket.late++;
                else if (r.status === 'REMOTE')
                    bucket.remote++;
                else if (r.status === 'ABSENT')
                    bucket.absent++;
                else if (r.status === 'ON_LEAVE')
                    bucket.onLeave++;
                else if (r.status === 'HALF_DAY')
                    bucket.halfDay++;
            }
            statusTotals[r.status] = (statusTotals[r.status] || 0) + 1;
            const deptName = r.users?.department || 'General';
            const dBucket = deptAgg.get(deptName);
            if (dBucket) {
                if (['PRESENT', 'LATE', 'REMOTE', 'HALF_DAY'].includes(r.status))
                    dBucket.present++;
                if (r.status === 'LATE')
                    dBucket.late++;
                if (r.status === 'ABSENT')
                    dBucket.absent++;
                dBucket.workedMinutes += r.workedMinutes || 0;
            }
            const eBucket = empScore.get(r.userId) ?? {
                userId: r.userId,
                name: r.users?.name || 'Employee',
                employeeId: r.users?.employeeId || '',
                department: deptName,
                presentDays: 0,
                lateDays: 0,
                workedMinutes: 0,
                overtimeMinutes: 0,
            };
            if (['PRESENT', 'LATE', 'REMOTE', 'HALF_DAY'].includes(r.status))
                eBucket.presentDays++;
            if (r.status === 'LATE')
                eBucket.lateDays++;
            eBucket.workedMinutes += r.workedMinutes || 0;
            eBucket.overtimeMinutes += r.overtimeMinutes || 0;
            empScore.set(r.userId, eBucket);
        }
        const departmentBreakdown = Array.from(deptAgg.values()).map((d) => {
            const total = d.present + d.absent;
            return {
                ...d,
                workedHours: Number((d.workedMinutes / 60).toFixed(1)),
                attendanceRate: total > 0 ? Math.round((d.present / total) * 100) : 0,
            };
        });
        const leaderboard = Array.from(empScore.values())
            .map((e) => ({
            ...e,
            workedHours: Number((e.workedMinutes / 60).toFixed(1)),
            overtimeHours: Number((e.overtimeMinutes / 60).toFixed(1)),
            punctualityPct: e.presentDays > 0
                ? Math.round(((e.presentDays - e.lateDays) / e.presentDays) * 100)
                : 100,
        }))
            .sort((a, b) => b.presentDays - a.presentDays || b.punctualityPct - a.punctualityPct)
            .slice(0, 10);
        return {
            periodDays: days,
            dailyTrend: Array.from(dailyMap.values()),
            statusDistribution: Object.entries(statusTotals)
                .filter(([, count]) => count > 0)
                .map(([status, count]) => ({ status, count })),
            departmentBreakdown,
            leaderboard,
        };
    }
    async markAttendance(dto, actorId) {
        const targetUser = await this.prisma.user.findUnique({ where: { id: dto.userId } });
        if (!targetUser)
            throw new common_1.NotFoundException('Employee not found');
        const date = (0, hr_helpers_1.normalizeUtcDate)(dto.date);
        const checkIn = (0, hr_helpers_1.parseAttendanceTimestamp)(dto.checkIn, date);
        const checkOut = (0, hr_helpers_1.parseAttendanceTimestamp)(dto.checkOut, date);
        const record = await this.prisma.$transaction(async (tx) => {
            const existing = await this.findDayRecord(tx, dto.userId, date);
            const shift = await this.resolveShiftForUser(tx, dto.userId, dto.shiftId ?? existing?.shiftId);
            const workMode = dto.workMode ??
                (dto.status === hr_dto_1.AttendanceStatusValue.REMOTE ? hr_dto_1.WorkModeValue.REMOTE : hr_dto_1.WorkModeValue.ONSITE);
            const metrics = (0, hr_helpers_1.calculateShiftMetrics)({
                checkIn,
                checkOut,
                totalBreakMinutes: dto.totalBreakMinutes ?? existing?.totalBreakMinutes ?? 0,
                shift,
                workMode,
                explicitStatus: dto.status,
            });
            const data = {
                shiftId: shift?.id ?? null,
                status: metrics.status,
                workMode,
                checkIn,
                checkOut,
                totalBreakMinutes: dto.totalBreakMinutes ?? existing?.totalBreakMinutes ?? 0,
                workedMinutes: metrics.workedMinutes,
                overtimeMinutes: metrics.overtimeMinutes,
                lateMinutes: metrics.lateMinutes,
                earlyLeaveMinutes: metrics.earlyLeaveMinutes,
                locationLabel: dto.locationLabel?.trim() || existing?.locationLabel || 'HR Desk Entry',
                source: 'MANUAL_HR',
                markedById: actorId,
                notes: dto.notes?.trim() ?? existing?.notes ?? null,
            };
            if (existing) {
                return tx.attendanceRecord.update({
                    where: { id: existing.id },
                    data,
                    include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
                });
            }
            return tx.attendanceRecord.create({
                data: { userId: dto.userId, date, ...data },
                include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
            });
        });
        await this.auditService?.log({
            userId: actorId,
            action: client_1.AuditAction.UPDATE,
            entityType: 'AttendanceRecord',
            entityId: record.id,
            newValues: { targetUserId: dto.userId, date: date.toISOString(), status: record.status },
            notes: `HR marked ${targetUser.name} as ${record.status}`,
        });
        return record;
    }
    async bulkMarkAttendance(dto, actorId) {
        const date = (0, hr_helpers_1.normalizeUtcDate)(dto.date);
        const checkIn = (0, hr_helpers_1.parseAttendanceTimestamp)(dto.checkIn, date);
        const checkOut = (0, hr_helpers_1.parseAttendanceTimestamp)(dto.checkOut, date);
        const uniqueUserIds = Array.from(new Set(dto.userIds));
        const results = await this.prisma.$transaction(async (tx) => {
            const users = await tx.user.findMany({
                where: { id: { in: uniqueUserIds }, status: 'ACTIVE' },
                include: { shift: true },
            });
            if (users.length === 0) {
                throw new common_1.BadRequestException('No active employees matched selection.');
            }
            const defaultShift = await tx.workShift.findFirst({
                where: { isDefault: true, isActive: true },
            });
            const updated = [];
            for (const u of users) {
                const existing = await this.findDayRecord(tx, u.id, date);
                const shift = u.shift ?? defaultShift;
                const workMode = dto.workMode ??
                    (dto.status === hr_dto_1.AttendanceStatusValue.REMOTE ? hr_dto_1.WorkModeValue.REMOTE : hr_dto_1.WorkModeValue.ONSITE);
                const metrics = (0, hr_helpers_1.calculateShiftMetrics)({
                    checkIn: checkIn ?? existing?.checkIn,
                    checkOut: checkOut ?? existing?.checkOut,
                    totalBreakMinutes: existing?.totalBreakMinutes ?? 0,
                    shift,
                    workMode,
                    explicitStatus: dto.status,
                });
                const payload = {
                    shiftId: shift?.id ?? null,
                    status: metrics.status,
                    workMode,
                    checkIn: checkIn ?? existing?.checkIn ?? null,
                    checkOut: checkOut ?? existing?.checkOut ?? null,
                    workedMinutes: metrics.workedMinutes,
                    overtimeMinutes: metrics.overtimeMinutes,
                    lateMinutes: metrics.lateMinutes,
                    earlyLeaveMinutes: metrics.earlyLeaveMinutes,
                    source: 'BULK_ROSTER',
                    markedById: actorId,
                    notes: dto.notes?.trim() ?? existing?.notes ?? null,
                };
                if (existing) {
                    await tx.attendanceRecord.update({ where: { id: existing.id }, data: payload });
                }
                else {
                    await tx.attendanceRecord.create({ data: { userId: u.id, date, ...payload } });
                }
                updated.push(u.id);
            }
            return updated;
        });
        await this.auditService?.log({
            userId: actorId,
            action: client_1.AuditAction.UPDATE,
            entityType: 'AttendanceRecord',
            newValues: { count: results.length, date: date.toISOString(), status: dto.status },
            notes: `Bulk marked ${results.length} employee(s) as ${dto.status}`,
        });
        return { count: results.length, date: date.toISOString(), status: dto.status };
    }
    async updateAttendance(id, dto, actorId) {
        const existing = await this.prisma.attendanceRecord.findUnique({
            where: { id },
            include: { users: { select: ATTENDANCE_USER_SELECT }, shift: true },
        });
        if (!existing)
            throw new common_1.NotFoundException('Attendance record not found');
        const checkIn = dto.checkIn !== undefined
            ? (0, hr_helpers_1.parseAttendanceTimestamp)(dto.checkIn, existing.date)
            : existing.checkIn;
        const checkOut = dto.checkOut !== undefined
            ? (0, hr_helpers_1.parseAttendanceTimestamp)(dto.checkOut, existing.date)
            : existing.checkOut;
        const shift = dto.shiftId !== undefined
            ? await this.resolveShiftForUser(this.prisma, existing.userId, dto.shiftId)
            : existing.shift;
        const totalBreakMinutes = dto.totalBreakMinutes ?? existing.totalBreakMinutes;
        const workMode = dto.workMode ?? existing.workMode;
        const metrics = (0, hr_helpers_1.calculateShiftMetrics)({
            checkIn,
            checkOut,
            totalBreakMinutes,
            shift,
            workMode,
            explicitStatus: dto.status ?? existing.status,
        });
        const updated = await this.prisma.attendanceRecord.update({
            where: { id },
            data: {
                status: metrics.status,
                workMode,
                shiftId: dto.shiftId !== undefined ? dto.shiftId : existing.shiftId,
                checkIn,
                checkOut,
                totalBreakMinutes,
                workedMinutes: metrics.workedMinutes,
                overtimeMinutes: metrics.overtimeMinutes,
                lateMinutes: metrics.lateMinutes,
                earlyLeaveMinutes: metrics.earlyLeaveMinutes,
                ...(dto.locationLabel !== undefined ? { locationLabel: dto.locationLabel } : {}),
                ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
                markedById: actorId,
            },
            include: { users: { select: ATTENDANCE_USER_SELECT }, shift: { select: SHIFT_SELECT } },
        });
        await this.auditService?.log({
            userId: actorId,
            action: client_1.AuditAction.UPDATE,
            entityType: 'AttendanceRecord',
            entityId: id,
            oldValues: { status: existing.status, checkIn: existing.checkIn, checkOut: existing.checkOut },
            newValues: { status: updated.status, checkIn: updated.checkIn, checkOut: updated.checkOut },
            notes: `Updated attendance record for ${existing.users.name}`,
        });
        return updated;
    }
    async deleteAttendance(id, actorId) {
        const existing = await this.prisma.attendanceRecord.findUnique({
            where: { id },
            include: { users: { select: { name: true } } },
        });
        if (!existing)
            throw new common_1.NotFoundException('Attendance record not found');
        await this.prisma.attendanceRecord.delete({ where: { id } });
        await this.auditService?.log({
            userId: actorId,
            action: client_1.AuditAction.DELETE,
            entityType: 'AttendanceRecord',
            entityId: id,
            oldValues: { userId: existing.userId, date: existing.date, status: existing.status },
            notes: `Deleted attendance record for ${existing.users.name}`,
        });
        return { deleted: true, id };
    }
    async listShifts() {
        return this.prisma.workShift.findMany({
            orderBy: [{ isDefault: 'desc' }, { startTime: 'asc' }],
            include: {
                _count: { select: { users: true } },
            },
        });
    }
    async createShift(dto, actorId) {
        const code = dto.code.trim().toUpperCase();
        const existing = await this.prisma.workShift.findFirst({
            where: { OR: [{ code }, { name: dto.name.trim() }] },
        });
        if (existing) {
            throw new common_1.ConflictException(`Shift code '${code}' or name '${dto.name}' already exists.`);
        }
        const created = await this.prisma.$transaction(async (tx) => {
            if (dto.isDefault) {
                await tx.workShift.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
            }
            return tx.workShift.create({
                data: {
                    code,
                    name: dto.name.trim(),
                    startTime: dto.startTime,
                    endTime: dto.endTime,
                    graceMinutes: dto.graceMinutes ?? 15,
                    breakMinutes: dto.breakMinutes ?? 60,
                    workingDays: dto.workingDays ?? [1, 2, 3, 4, 5, 6],
                    color: dto.color ?? '#6366f1',
                    isDefault: Boolean(dto.isDefault),
                },
                include: { _count: { select: { users: true } } },
            });
        });
        await this.auditService?.log({
            userId: actorId,
            action: client_1.AuditAction.CREATE,
            entityType: 'WorkShift',
            entityId: created.id,
            entityNo: created.code,
            newValues: { name: created.name, startTime: created.startTime, endTime: created.endTime },
        });
        return created;
    }
    async updateShift(id, dto, actorId) {
        const existing = await this.prisma.workShift.findUnique({ where: { id } });
        if (!existing)
            throw new common_1.NotFoundException('Work shift not found');
        const updated = await this.prisma.$transaction(async (tx) => {
            if (dto.isDefault) {
                await tx.workShift.updateMany({
                    where: { id: { not: id }, isDefault: true },
                    data: { isDefault: false },
                });
            }
            return tx.workShift.update({
                where: { id },
                data: {
                    ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
                    ...(dto.startTime !== undefined ? { startTime: dto.startTime } : {}),
                    ...(dto.endTime !== undefined ? { endTime: dto.endTime } : {}),
                    ...(dto.graceMinutes !== undefined ? { graceMinutes: dto.graceMinutes } : {}),
                    ...(dto.breakMinutes !== undefined ? { breakMinutes: dto.breakMinutes } : {}),
                    ...(dto.workingDays !== undefined ? { workingDays: dto.workingDays } : {}),
                    ...(dto.color !== undefined ? { color: dto.color } : {}),
                    ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
                    ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
                },
                include: { _count: { select: { users: true } } },
            });
        });
        await this.auditService?.log({
            userId: actorId,
            action: client_1.AuditAction.UPDATE,
            entityType: 'WorkShift',
            entityId: id,
            entityNo: existing.code,
            newValues: dto,
        });
        return updated;
    }
    async assignShift(shiftId, userIds, actorId) {
        const shift = await this.prisma.workShift.findUnique({ where: { id: shiftId } });
        if (!shift)
            throw new common_1.NotFoundException('Work shift not found');
        const res = await this.prisma.user.updateMany({
            where: { id: { in: userIds }, status: 'ACTIVE' },
            data: { shiftId },
        });
        await this.auditService?.log({
            userId: actorId,
            action: client_1.AuditAction.UPDATE,
            entityType: 'WorkShift',
            entityId: shiftId,
            entityNo: shift.code,
            newValues: { assignedCount: res.count, userIds },
            notes: `Assigned ${res.count} employee(s) to shift ${shift.name}`,
        });
        return { shiftId, assignedCount: res.count };
    }
    async findCorrections(query, actor) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {};
        if (!(0, hr_helpers_1.isHrManager)(actor.role)) {
            where.userId = actor.id;
        }
        else if (query.userId) {
            where.userId = query.userId;
        }
        if (query.status)
            where.status = query.status;
        const [data, total] = await Promise.all([
            this.prisma.attendanceCorrectionRequest.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    user: { select: ATTENDANCE_USER_SELECT },
                    reviewer: { select: { id: true, name: true } },
                },
            }),
            this.prisma.attendanceCorrectionRequest.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async createCorrection(dto, userId) {
        const date = (0, hr_helpers_1.normalizeUtcDate)(dto.date);
        const today = (0, hr_helpers_1.normalizeUtcDate)();
        if (date.getTime() > today.getTime()) {
            throw new common_1.BadRequestException('Cannot request an attendance correction for a future date.');
        }
        const requestedCheckIn = (0, hr_helpers_1.parseAttendanceTimestamp)(dto.requestedCheckIn, date);
        const requestedCheckOut = (0, hr_helpers_1.parseAttendanceTimestamp)(dto.requestedCheckOut, date);
        if (requestedCheckIn && requestedCheckOut && requestedCheckOut < requestedCheckIn) {
            throw new common_1.BadRequestException('Requested check-out cannot be earlier than check-in.');
        }
        const existingRecord = await this.findDayRecord(this.prisma, userId, date);
        const count = await this.prisma.attendanceCorrectionRequest.count();
        const requestNo = (0, hr_helpers_1.generateSequenceNo)('ACR', count);
        const created = await this.prisma.attendanceCorrectionRequest.create({
            data: {
                requestNo,
                userId,
                attendanceRecordId: existingRecord?.id ?? null,
                date,
                requestedStatus: dto.requestedStatus,
                requestedWorkMode: dto.requestedWorkMode ?? hr_dto_1.WorkModeValue.ONSITE,
                requestedCheckIn,
                requestedCheckOut,
                reason: dto.reason.trim(),
            },
            include: {
                user: { select: ATTENDANCE_USER_SELECT },
            },
        });
        await this.notificationsService?.notifyRolesIdempotent({
            roles: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HR_MANAGER],
            type: 'APPROVAL',
            title: `Attendance Correction Required — ${created.requestNo}`,
            message: `${created.user?.name || 'Employee'} requested an attendance correction for ${date.toISOString().slice(0, 10)}.`,
            entityType: 'AttendanceCorrectionRequest',
            entityId: created.id,
            priority: 'MEDIUM',
            actionRequired: true,
            category: 'HR',
        });
        await this.auditService?.log({
            userId,
            action: client_1.AuditAction.CREATE,
            entityType: 'AttendanceCorrectionRequest',
            entityId: created.id,
            entityNo: created.requestNo,
            newValues: { date: date.toISOString(), requestedStatus: created.requestedStatus },
        });
        return created;
    }
    async reviewCorrection(id, dto, reviewer) {
        if (!(0, hr_helpers_1.isHrManager)(reviewer.role)) {
            throw new common_1.ForbiddenException('Only HR or General/Operations Managers can review corrections.');
        }
        const result = await this.prisma.$transaction(async (tx) => {
            const req = await tx.attendanceCorrectionRequest.findUnique({
                where: { id },
                include: { user: { select: ATTENDANCE_USER_SELECT } },
            });
            if (!req)
                throw new common_1.NotFoundException('Correction request not found');
            if (req.status !== client_1.ApprovalStatus.PENDING) {
                throw new common_1.BadRequestException(`Correction request ${req.requestNo} is already ${req.status}.`);
            }
            const nextStatus = dto.approved ? client_1.ApprovalStatus.APPROVED : client_1.ApprovalStatus.REJECTED;
            const updatedReq = await tx.attendanceCorrectionRequest.update({
                where: { id },
                data: {
                    status: nextStatus,
                    reviewedById: reviewer.id,
                    reviewedAt: new Date(),
                    reviewNotes: dto.reviewNotes?.trim() || null,
                },
                include: {
                    user: { select: ATTENDANCE_USER_SELECT },
                    reviewer: { select: { id: true, name: true } },
                },
            });
            if (dto.approved) {
                const dayRecord = await this.findDayRecord(tx, req.userId, req.date);
                const shift = await this.resolveShiftForUser(tx, req.userId, dayRecord?.shiftId);
                const checkIn = req.requestedCheckIn ?? dayRecord?.checkIn ?? null;
                const checkOut = req.requestedCheckOut ?? dayRecord?.checkOut ?? null;
                const metrics = (0, hr_helpers_1.calculateShiftMetrics)({
                    checkIn,
                    checkOut,
                    totalBreakMinutes: dayRecord?.totalBreakMinutes ?? 0,
                    shift,
                    workMode: req.requestedWorkMode,
                    explicitStatus: req.requestedStatus,
                });
                const recordData = {
                    shiftId: shift?.id ?? null,
                    status: metrics.status,
                    workMode: req.requestedWorkMode,
                    checkIn,
                    checkOut,
                    workedMinutes: metrics.workedMinutes,
                    overtimeMinutes: metrics.overtimeMinutes,
                    lateMinutes: metrics.lateMinutes,
                    earlyLeaveMinutes: metrics.earlyLeaveMinutes,
                    source: 'CORRECTION',
                    markedById: reviewer.id,
                    notes: `Regularized via ${req.requestNo}: ${req.reason}`,
                };
                if (dayRecord) {
                    await tx.attendanceRecord.update({ where: { id: dayRecord.id }, data: recordData });
                }
                else {
                    await tx.attendanceRecord.create({
                        data: { userId: req.userId, date: (0, hr_helpers_1.normalizeUtcDate)(req.date), ...recordData },
                    });
                }
            }
            return updatedReq;
        });
        await this.notificationsService?.resolveActionableNotifications('AttendanceCorrectionRequest', id);
        await this.notificationsService?.create({
            userId: result.userId,
            type: 'APPROVAL',
            title: `Attendance Correction ${dto.approved ? 'Approved' : 'Rejected'} — ${result.requestNo}`,
            message: dto.approved
                ? `Your attendance correction for ${result.date.toISOString().slice(0, 10)} has been approved.`
                : `Your attendance correction for ${result.date.toISOString().slice(0, 10)} was rejected.${dto.reviewNotes ? ` Reason: ${dto.reviewNotes}` : ''}`,
            entityType: 'AttendanceCorrectionRequest',
            entityId: result.id,
            priority: 'LOW',
            category: 'HR',
        });
        await this.auditService?.log({
            userId: reviewer.id,
            action: dto.approved ? client_1.AuditAction.APPROVE : client_1.AuditAction.REJECT,
            entityType: 'AttendanceCorrectionRequest',
            entityId: id,
            entityNo: result.requestNo,
            notes: dto.reviewNotes || `${dto.approved ? 'Approved' : 'Rejected'} attendance correction`,
        });
        return result;
    }
    async findAllLeaves(query, actor) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {};
        if (actor && !(0, hr_helpers_1.isHrManager)(actor.role)) {
            where.userId = actor.id;
        }
        else if (query.userId) {
            where.userId = query.userId;
        }
        if (query.status)
            where.status = query.status;
        if (query.leaveType)
            where.leaveType = query.leaveType;
        if (query.search?.trim()) {
            where.OR = [
                { requestNo: { contains: query.search.trim(), mode: 'insensitive' } },
                { reason: { contains: query.search.trim(), mode: 'insensitive' } },
                {
                    users_leave_requests_userIdTousers: {
                        name: { contains: query.search.trim(), mode: 'insensitive' },
                    },
                },
            ];
        }
        const [rows, total] = await Promise.all([
            this.prisma.leaveRequest.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    users_leave_requests_userIdTousers: {
                        select: { id: true, name: true, employeeId: true, department: true, role: true },
                    },
                    users_leave_requests_approvedByIdTousers: { select: { id: true, name: true } },
                },
            }),
            this.prisma.leaveRequest.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(rows.map((r) => this.mapLeaveRow(r)), total, page, limit);
    }
    async getLeaveBalances(actor, targetUserId) {
        const year = new Date().getUTCFullYear();
        const yearStart = new Date(Date.UTC(year, 0, 1));
        const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
        const userWhere = {
            status: 'ACTIVE',
            role: { notIn: hr_helpers_1.EXTERNAL_PORTAL_ROLES },
            ...(!(0, hr_helpers_1.isHrManager)(actor.role)
                ? { id: actor.id }
                : targetUserId
                    ? { id: targetUserId }
                    : {}),
        };
        const [users, leaves] = await Promise.all([
            this.prisma.user.findMany({
                where: userWhere,
                orderBy: { name: 'asc' },
                select: {
                    id: true,
                    name: true,
                    employeeId: true,
                    department: true,
                    annualLeaveAllowance: true,
                    sickLeaveAllowance: true,
                },
            }),
            this.prisma.leaveRequest.findMany({
                where: {
                    startDate: { lte: yearEnd },
                    endDate: { gte: yearStart },
                    status: { in: [client_1.ApprovalStatus.APPROVED, client_1.ApprovalStatus.PENDING] },
                    ...(!(0, hr_helpers_1.isHrManager)(actor.role)
                        ? { userId: actor.id }
                        : targetUserId
                            ? { userId: targetUserId }
                            : {}),
                },
                select: { userId: true, leaveType: true, status: true, daysRequested: true },
            }),
        ]);
        return users.map((u) => {
            const userLeaves = leaves.filter((l) => l.userId === u.id);
            const sumDays = (type, status) => userLeaves
                .filter((l) => l.leaveType === type && l.status === status)
                .reduce((acc, l) => acc + l.daysRequested, 0);
            const annualUsed = sumDays('ANNUAL', client_1.ApprovalStatus.APPROVED);
            const annualPending = sumDays('ANNUAL', client_1.ApprovalStatus.PENDING);
            const sickUsed = sumDays('SICK', client_1.ApprovalStatus.APPROVED);
            const sickPending = sumDays('SICK', client_1.ApprovalStatus.PENDING);
            const otherUsed = userLeaves
                .filter((l) => l.leaveType !== 'ANNUAL' &&
                l.leaveType !== 'SICK' &&
                l.status === client_1.ApprovalStatus.APPROVED)
                .reduce((acc, l) => acc + l.daysRequested, 0);
            return {
                userId: u.id,
                name: u.name,
                employeeId: u.employeeId,
                department: u.department,
                year,
                annualAllowance: u.annualLeaveAllowance,
                annualUsed,
                annualPending,
                annualRemaining: Math.max(0, u.annualLeaveAllowance - annualUsed),
                sickAllowance: u.sickLeaveAllowance,
                sickUsed,
                sickPending,
                sickRemaining: Math.max(0, u.sickLeaveAllowance - sickUsed),
                otherUsed,
            };
        });
    }
    async applyLeave(data, userId) {
        const startDate = (0, hr_helpers_1.normalizeUtcDate)(data.startDate);
        const endDate = (0, hr_helpers_1.normalizeUtcDate)(data.endDate);
        if (endDate.getTime() < startDate.getTime()) {
            throw new common_1.BadRequestException('End date cannot be earlier than start date.');
        }
        const daysRequested = Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
        if (daysRequested < 1 || daysRequested > 90) {
            throw new common_1.BadRequestException('Leave duration must be between 1 and 90 days.');
        }
        const overlap = await this.prisma.leaveRequest.findFirst({
            where: {
                userId,
                status: { in: [client_1.ApprovalStatus.PENDING, client_1.ApprovalStatus.APPROVED] },
                startDate: { lte: endDate },
                endDate: { gte: startDate },
            },
        });
        if (overlap) {
            throw new common_1.ConflictException(`You already have a ${overlap.status.toLowerCase()} leave request (${overlap.requestNo}) overlapping these dates.`);
        }
        const count = await this.prisma.leaveRequest.count();
        const requestNo = (0, hr_helpers_1.generateSequenceNo)('LV', count);
        const created = await this.prisma.leaveRequest.create({
            data: {
                requestNo,
                userId,
                daysRequested,
                leaveType: data.leaveType,
                startDate,
                endDate,
                reason: data.reason.trim(),
            },
            include: {
                users_leave_requests_userIdTousers: {
                    select: { id: true, name: true, employeeId: true, department: true },
                },
            },
        });
        await this.notificationsService?.notifyRolesIdempotent({
            roles: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HR_MANAGER],
            type: 'APPROVAL',
            title: `Leave Request Approval Required — ${created.requestNo}`,
            message: `${created.users_leave_requests_userIdTousers?.name || 'Employee'} requested ${daysRequested} day(s) of ${data.leaveType} leave.`,
            entityType: 'LeaveRequest',
            entityId: created.id,
            priority: 'MEDIUM',
            actionRequired: true,
            category: 'HR',
        });
        await this.auditService?.log({
            userId,
            action: client_1.AuditAction.CREATE,
            entityType: 'LeaveRequest',
            entityId: created.id,
            entityNo: created.requestNo,
            newValues: { leaveType: data.leaveType, startDate, endDate, daysRequested },
        });
        return this.mapLeaveRow(created);
    }
    async approveLeave(id, dto, approverId) {
        const rejectionText = dto.rejectionReason?.trim() || dto.reason?.trim() || null;
        const updated = await this.prisma.$transaction(async (tx) => {
            const leave = await tx.leaveRequest.findUnique({ where: { id } });
            if (!leave)
                throw new common_1.NotFoundException('Leave request not found');
            if (leave.status !== client_1.ApprovalStatus.PENDING) {
                throw new common_1.BadRequestException(`Leave request ${leave.requestNo} is already ${leave.status}.`);
            }
            const saved = await tx.leaveRequest.update({
                where: { id },
                data: {
                    status: dto.approved ? client_1.ApprovalStatus.APPROVED : client_1.ApprovalStatus.REJECTED,
                    approvedById: approverId ?? null,
                    approvedAt: new Date(),
                    ...(!dto.approved && rejectionText ? { rejectionReason: rejectionText } : {}),
                },
                include: {
                    users_leave_requests_userIdTousers: {
                        select: { id: true, name: true, employeeId: true, department: true },
                    },
                    users_leave_requests_approvedByIdTousers: { select: { id: true, name: true } },
                },
            });
            if (dto.approved) {
                const start = (0, hr_helpers_1.normalizeUtcDate)(leave.startDate);
                const end = (0, hr_helpers_1.normalizeUtcDate)(leave.endDate);
                const dayCount = Math.min(90, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
                for (let i = 0; i < dayCount; i++) {
                    const day = new Date(start.getTime() + i * 86400000);
                    const existing = await this.findDayRecord(tx, leave.userId, day);
                    if (!existing) {
                        await tx.attendanceRecord.create({
                            data: {
                                userId: leave.userId,
                                date: day,
                                status: 'ON_LEAVE',
                                workMode: 'ONSITE',
                                source: 'LEAVE_AUTO',
                                markedById: approverId ?? null,
                                notes: `Approved ${leave.leaveType} leave (${leave.requestNo})`,
                            },
                        });
                    }
                    else if (!existing.checkIn && existing.status === 'ABSENT') {
                        await tx.attendanceRecord.update({
                            where: { id: existing.id },
                            data: {
                                status: 'ON_LEAVE',
                                source: 'LEAVE_AUTO',
                                markedById: approverId ?? null,
                                notes: `Approved ${leave.leaveType} leave (${leave.requestNo})`,
                            },
                        });
                    }
                }
            }
            return saved;
        });
        await this.notificationsService?.resolveActionableNotifications('LeaveRequest', id);
        await this.notificationsService?.create({
            userId: updated.userId,
            type: 'APPROVAL',
            title: `Leave Request ${dto.approved ? 'Approved' : 'Rejected'} — ${updated.requestNo}`,
            message: dto.approved
                ? `Your ${updated.leaveType} leave (${updated.daysRequested} day(s)) has been approved.`
                : `Your ${updated.leaveType} leave request was rejected.${rejectionText ? ` Reason: ${rejectionText}` : ''}`,
            entityType: 'LeaveRequest',
            entityId: id,
            priority: 'LOW',
            category: 'HR',
        });
        await this.auditService?.log({
            userId: approverId,
            action: dto.approved ? client_1.AuditAction.APPROVE : client_1.AuditAction.REJECT,
            entityType: 'LeaveRequest',
            entityId: id,
            entityNo: updated.requestNo,
            notes: rejectionText || `${dto.approved ? 'Approved' : 'Rejected'} leave request`,
        });
        return this.mapLeaveRow(updated);
    }
};
exports.HrService = HrService;
exports.HrService = HrService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        audit_service_1.AuditService])
], HrService);
//# sourceMappingURL=hr.service.js.map