import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../audit/audit.service';
import { AnalyticsQueryDto, ApplyLeaveDto, ApproveLeaveDto, AttendanceQueryDto, AttendanceStatusValue, BreakActionDto, BulkMarkAttendanceDto, CalendarQueryDto, ClockInDto, ClockOutDto, CorrectionQueryDto, CreateCorrectionDto, CreateShiftDto, LeaveQueryDto, MarkAttendanceDto, ReviewCorrectionDto, TodayRosterQueryDto, UpdateAttendanceDto, UpdateShiftDto } from './dto/hr.dto';
import { ShiftScheduleShape } from './hr.helpers';
interface AuthenticatedActor {
    id: string;
    role: string;
    name?: string;
}
export declare class HrService {
    private readonly prisma;
    private readonly notificationsService?;
    private readonly auditService?;
    constructor(prisma: PrismaService, notificationsService?: NotificationsService | undefined, auditService?: AuditService | undefined);
    private resolveShiftForUser;
    private findDayRecord;
    private mapLeaveRow;
    getHrSummary(): Promise<{
        totalEmployees: number;
        activeLeaves: number;
        pendingLeaves: number;
        pendingCorrections: number;
        presentToday: number;
        lateToday: number;
        remoteToday: number;
        absentToday: number;
        currentlyClockedIn: number;
        onBreakNow: number;
        avgWorkedHoursToday: number;
        attendanceRateToday: number;
        punctualityRateToday: number;
        shiftsCount: number;
    }>;
    getMyAttendanceStatus(userId: string): Promise<{
        date: string;
        clockState: "ON_LEAVE" | "NOT_CLOCKED_IN" | "CLOCKED_IN" | "ON_BREAK" | "CLOCKED_OUT";
        todayRecord: ({
            shift: {
                id: string;
                name: string;
                code: string;
                startTime: string;
                endTime: string;
                graceMinutes: number;
                breakMinutes: number;
                color: string;
                isDefault: boolean;
            } | null;
            users: {
                id: string;
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
                department: string;
                avatarColor: string;
                shiftId: string | null;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            shiftId: string | null;
            notes: string | null;
            userId: string;
            workMode: string;
            locationLabel: string | null;
            date: Date;
            checkIn: Date | null;
            checkOut: Date | null;
            totalBreakMinutes: number;
            breakStart: Date | null;
            breakEnd: Date | null;
            workedMinutes: number;
            overtimeMinutes: number;
            lateMinutes: number;
            earlyLeaveMinutes: number;
            source: string;
            markedById: string | null;
        }) | null;
        assignedShift: (ShiftScheduleShape & {
            id: string;
            code: string;
            name: string;
            color: string;
        }) | null;
        approvedLeaveToday: {
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            requestNo: string;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            reason: string;
            leaveType: import(".prisma/client").$Enums.LeaveType;
            startDate: Date;
            endDate: Date;
            daysRequested: number;
        } | null;
        pendingCorrections: number;
        weekSummary: {
            daysLogged: number;
            workedHours: number;
            overtimeHours: number;
            lateCount: number;
        };
        recentRecords: ({
            shift: {
                id: string;
                name: string;
                code: string;
                startTime: string;
                endTime: string;
                graceMinutes: number;
                breakMinutes: number;
                color: string;
                isDefault: boolean;
            } | null;
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            shiftId: string | null;
            notes: string | null;
            userId: string;
            workMode: string;
            locationLabel: string | null;
            date: Date;
            checkIn: Date | null;
            checkOut: Date | null;
            totalBreakMinutes: number;
            breakStart: Date | null;
            breakEnd: Date | null;
            workedMinutes: number;
            overtimeMinutes: number;
            lateMinutes: number;
            earlyLeaveMinutes: number;
            source: string;
            markedById: string | null;
        })[];
    }>;
    clockIn(userId: string, dto: ClockInDto): Promise<{
        shift: {
            id: string;
            name: string;
            code: string;
            startTime: string;
            endTime: string;
            graceMinutes: number;
            breakMinutes: number;
            color: string;
            isDefault: boolean;
        } | null;
        users: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        shiftId: string | null;
        notes: string | null;
        userId: string;
        workMode: string;
        locationLabel: string | null;
        date: Date;
        checkIn: Date | null;
        checkOut: Date | null;
        totalBreakMinutes: number;
        breakStart: Date | null;
        breakEnd: Date | null;
        workedMinutes: number;
        overtimeMinutes: number;
        lateMinutes: number;
        earlyLeaveMinutes: number;
        source: string;
        markedById: string | null;
    }>;
    startBreak(userId: string, dto: BreakActionDto): Promise<{
        shift: {
            id: string;
            name: string;
            code: string;
            startTime: string;
            endTime: string;
            graceMinutes: number;
            breakMinutes: number;
            color: string;
            isDefault: boolean;
        } | null;
        users: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        shiftId: string | null;
        notes: string | null;
        userId: string;
        workMode: string;
        locationLabel: string | null;
        date: Date;
        checkIn: Date | null;
        checkOut: Date | null;
        totalBreakMinutes: number;
        breakStart: Date | null;
        breakEnd: Date | null;
        workedMinutes: number;
        overtimeMinutes: number;
        lateMinutes: number;
        earlyLeaveMinutes: number;
        source: string;
        markedById: string | null;
    }>;
    endBreak(userId: string, _dto: BreakActionDto): Promise<{
        shift: {
            id: string;
            name: string;
            code: string;
            startTime: string;
            endTime: string;
            graceMinutes: number;
            breakMinutes: number;
            color: string;
            isDefault: boolean;
        } | null;
        users: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        shiftId: string | null;
        notes: string | null;
        userId: string;
        workMode: string;
        locationLabel: string | null;
        date: Date;
        checkIn: Date | null;
        checkOut: Date | null;
        totalBreakMinutes: number;
        breakStart: Date | null;
        breakEnd: Date | null;
        workedMinutes: number;
        overtimeMinutes: number;
        lateMinutes: number;
        earlyLeaveMinutes: number;
        source: string;
        markedById: string | null;
    }>;
    clockOut(userId: string, dto: ClockOutDto): Promise<{
        shift: {
            id: string;
            name: string;
            code: string;
            startTime: string;
            endTime: string;
            graceMinutes: number;
            breakMinutes: number;
            color: string;
            isDefault: boolean;
        } | null;
        users: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        shiftId: string | null;
        notes: string | null;
        userId: string;
        workMode: string;
        locationLabel: string | null;
        date: Date;
        checkIn: Date | null;
        checkOut: Date | null;
        totalBreakMinutes: number;
        breakStart: Date | null;
        breakEnd: Date | null;
        workedMinutes: number;
        overtimeMinutes: number;
        lateMinutes: number;
        earlyLeaveMinutes: number;
        source: string;
        markedById: string | null;
    }>;
    getMyHistory(userId: string, query: CalendarQueryDto): Promise<{
        month: number;
        year: number;
        records: ({
            shift: {
                id: string;
                name: string;
                code: string;
                startTime: string;
                endTime: string;
                graceMinutes: number;
                breakMinutes: number;
                color: string;
                isDefault: boolean;
            } | null;
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            shiftId: string | null;
            notes: string | null;
            userId: string;
            workMode: string;
            locationLabel: string | null;
            date: Date;
            checkIn: Date | null;
            checkOut: Date | null;
            totalBreakMinutes: number;
            breakStart: Date | null;
            breakEnd: Date | null;
            workedMinutes: number;
            overtimeMinutes: number;
            lateMinutes: number;
            earlyLeaveMinutes: number;
            source: string;
            markedById: string | null;
        })[];
    }>;
    getAttendance(query: AttendanceQueryDto, actor?: AuthenticatedActor): Promise<{
        success: boolean;
        data: ({
            shift: {
                id: string;
                name: string;
                code: string;
                startTime: string;
                endTime: string;
                graceMinutes: number;
                breakMinutes: number;
                color: string;
                isDefault: boolean;
            } | null;
            users: {
                id: string;
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
                department: string;
                avatarColor: string;
                shiftId: string | null;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            shiftId: string | null;
            notes: string | null;
            userId: string;
            workMode: string;
            locationLabel: string | null;
            date: Date;
            checkIn: Date | null;
            checkOut: Date | null;
            totalBreakMinutes: number;
            breakStart: Date | null;
            breakEnd: Date | null;
            workedMinutes: number;
            overtimeMinutes: number;
            lateMinutes: number;
            earlyLeaveMinutes: number;
            source: string;
            markedById: string | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPrevPage: boolean;
        };
        message: string;
        timestamp: string;
    }>;
    getTodayRoster(query: TodayRosterQueryDto): Promise<{
        date: string;
        departments: string[];
        roster: {
            user: {
                id: string;
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
                department: string;
                avatarColor: string;
                shiftId: string | null;
                shift: {
                    id: string;
                    name: string;
                    code: string;
                    startTime: string;
                    endTime: string;
                    graceMinutes: number;
                    breakMinutes: number;
                    color: string;
                    isDefault: boolean;
                } | null;
            };
            record: ({
                shift: {
                    id: string;
                    name: string;
                    code: string;
                    startTime: string;
                    endTime: string;
                    graceMinutes: number;
                    breakMinutes: number;
                    color: string;
                    isDefault: boolean;
                } | null;
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                shiftId: string | null;
                notes: string | null;
                userId: string;
                workMode: string;
                locationLabel: string | null;
                date: Date;
                checkIn: Date | null;
                checkOut: Date | null;
                totalBreakMinutes: number;
                breakStart: Date | null;
                breakEnd: Date | null;
                workedMinutes: number;
                overtimeMinutes: number;
                lateMinutes: number;
                earlyLeaveMinutes: number;
                source: string;
                markedById: string | null;
            }) | null;
            leave: {
                id: string;
                userId: string;
                requestNo: string;
                leaveType: import(".prisma/client").$Enums.LeaveType;
            } | null;
            effectiveStatus: string;
        }[];
    }>;
    getMonthlyCalendar(query: CalendarQueryDto): Promise<{
        month: number;
        year: number;
        daysInMonth: number;
        rows: {
            user: {
                id: string;
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
                department: string;
                avatarColor: string;
                shiftId: string | null;
                shift: {
                    id: string;
                    name: string;
                    code: string;
                    startTime: string;
                    endTime: string;
                    graceMinutes: number;
                    breakMinutes: number;
                    color: string;
                    isDefault: boolean;
                } | null;
            };
            days: Record<number, {
                id?: string;
                status: string;
                workMode?: string;
                checkIn?: Date | null;
                checkOut?: Date | null;
                workedMinutes?: number;
                lateMinutes?: number;
                overtimeMinutes?: number;
                notes?: string | null;
            }>;
            stats: {
                presentDays: number;
                lateDays: number;
                absentDays: number;
                leaveDays: number;
                remoteDays: number;
                halfDays: number;
                workedHours: number;
                overtimeHours: number;
                attendancePct: number;
            };
        }[];
    }>;
    getAttendanceAnalytics(query: AnalyticsQueryDto): Promise<{
        periodDays: number;
        dailyTrend: {
            date: string;
            label: string;
            present: number;
            late: number;
            remote: number;
            absent: number;
            onLeave: number;
            halfDay: number;
        }[];
        statusDistribution: {
            status: string;
            count: number;
        }[];
        departmentBreakdown: {
            workedHours: number;
            attendanceRate: number;
            department: string;
            employees: number;
            present: number;
            late: number;
            absent: number;
            workedMinutes: number;
        }[];
        leaderboard: {
            workedHours: number;
            overtimeHours: number;
            punctualityPct: number;
            userId: string;
            name: string;
            employeeId: string;
            department: string;
            presentDays: number;
            lateDays: number;
            workedMinutes: number;
            overtimeMinutes: number;
        }[];
    }>;
    markAttendance(dto: MarkAttendanceDto, actorId: string): Promise<{
        shift: {
            id: string;
            name: string;
            code: string;
            startTime: string;
            endTime: string;
            graceMinutes: number;
            breakMinutes: number;
            color: string;
            isDefault: boolean;
        } | null;
        users: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        shiftId: string | null;
        notes: string | null;
        userId: string;
        workMode: string;
        locationLabel: string | null;
        date: Date;
        checkIn: Date | null;
        checkOut: Date | null;
        totalBreakMinutes: number;
        breakStart: Date | null;
        breakEnd: Date | null;
        workedMinutes: number;
        overtimeMinutes: number;
        lateMinutes: number;
        earlyLeaveMinutes: number;
        source: string;
        markedById: string | null;
    }>;
    bulkMarkAttendance(dto: BulkMarkAttendanceDto, actorId: string): Promise<{
        count: number;
        date: string;
        status: AttendanceStatusValue;
    }>;
    updateAttendance(id: string, dto: UpdateAttendanceDto, actorId: string): Promise<{
        shift: {
            id: string;
            name: string;
            code: string;
            startTime: string;
            endTime: string;
            graceMinutes: number;
            breakMinutes: number;
            color: string;
            isDefault: boolean;
        } | null;
        users: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        shiftId: string | null;
        notes: string | null;
        userId: string;
        workMode: string;
        locationLabel: string | null;
        date: Date;
        checkIn: Date | null;
        checkOut: Date | null;
        totalBreakMinutes: number;
        breakStart: Date | null;
        breakEnd: Date | null;
        workedMinutes: number;
        overtimeMinutes: number;
        lateMinutes: number;
        earlyLeaveMinutes: number;
        source: string;
        markedById: string | null;
    }>;
    deleteAttendance(id: string, actorId: string): Promise<{
        deleted: boolean;
        id: string;
    }>;
    listShifts(): Promise<({
        _count: {
            users: number;
        };
    } & {
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        code: string;
        startTime: string;
        endTime: string;
        graceMinutes: number;
        breakMinutes: number;
        workingDays: number[];
        color: string;
        isDefault: boolean;
    })[]>;
    createShift(dto: CreateShiftDto, actorId: string): Promise<{
        _count: {
            users: number;
        };
    } & {
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        code: string;
        startTime: string;
        endTime: string;
        graceMinutes: number;
        breakMinutes: number;
        workingDays: number[];
        color: string;
        isDefault: boolean;
    }>;
    updateShift(id: string, dto: UpdateShiftDto, actorId: string): Promise<{
        _count: {
            users: number;
        };
    } & {
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        code: string;
        startTime: string;
        endTime: string;
        graceMinutes: number;
        breakMinutes: number;
        workingDays: number[];
        color: string;
        isDefault: boolean;
    }>;
    assignShift(shiftId: string, userIds: string[], actorId: string): Promise<{
        shiftId: string;
        assignedCount: number;
    }>;
    findCorrections(query: CorrectionQueryDto, actor: AuthenticatedActor): Promise<{
        success: boolean;
        data: ({
            user: {
                id: string;
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
                department: string;
                avatarColor: string;
                shiftId: string | null;
            };
            reviewer: {
                id: string;
                name: string;
            } | null;
        } & {
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            reviewedAt: Date | null;
            reviewedById: string | null;
            reviewNotes: string | null;
            userId: string;
            requestNo: string;
            reason: string;
            date: Date;
            requestedStatus: string;
            requestedWorkMode: string;
            requestedCheckIn: Date | null;
            requestedCheckOut: Date | null;
            attendanceRecordId: string | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPrevPage: boolean;
        };
        message: string;
        timestamp: string;
    }>;
    createCorrection(dto: CreateCorrectionDto, userId: string): Promise<{
        user: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
    } & {
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        reviewedAt: Date | null;
        reviewedById: string | null;
        reviewNotes: string | null;
        userId: string;
        requestNo: string;
        reason: string;
        date: Date;
        requestedStatus: string;
        requestedWorkMode: string;
        requestedCheckIn: Date | null;
        requestedCheckOut: Date | null;
        attendanceRecordId: string | null;
    }>;
    reviewCorrection(id: string, dto: ReviewCorrectionDto, reviewer: AuthenticatedActor): Promise<{
        user: {
            id: string;
            employeeId: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            department: string;
            avatarColor: string;
            shiftId: string | null;
        };
        reviewer: {
            id: string;
            name: string;
        } | null;
    } & {
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        reviewedAt: Date | null;
        reviewedById: string | null;
        reviewNotes: string | null;
        userId: string;
        requestNo: string;
        reason: string;
        date: Date;
        requestedStatus: string;
        requestedWorkMode: string;
        requestedCheckIn: Date | null;
        requestedCheckOut: Date | null;
        attendanceRecordId: string | null;
    }>;
    findAllLeaves(query: LeaveQueryDto, actor?: AuthenticatedActor): Promise<{
        success: boolean;
        data: ({
            users_leave_requests_approvedByIdTousers: {
                id: string;
                name: string;
            } | null;
            users_leave_requests_userIdTousers: {
                id: string;
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
                department: string;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            requestNo: string;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            reason: string;
            leaveType: import(".prisma/client").$Enums.LeaveType;
            startDate: Date;
            endDate: Date;
            daysRequested: number;
        } & {
            user: {
                id?: string;
                name: string;
                employeeId: string;
                department: string;
                role?: UserRole;
            } | null;
            approvedBy: {
                name: string;
            } | null;
        })[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPrevPage: boolean;
        };
        message: string;
        timestamp: string;
    }>;
    getLeaveBalances(actor: AuthenticatedActor, targetUserId?: string): Promise<{
        userId: string;
        name: string;
        employeeId: string;
        department: string;
        year: number;
        annualAllowance: number;
        annualUsed: number;
        annualPending: number;
        annualRemaining: number;
        sickAllowance: number;
        sickUsed: number;
        sickPending: number;
        sickRemaining: number;
        otherUsed: number;
    }[]>;
    applyLeave(data: ApplyLeaveDto, userId: string): Promise<{
        users_leave_requests_userIdTousers: {
            id: string;
            employeeId: string;
            name: string;
            department: string;
        };
    } & {
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        requestNo: string;
        approvedById: string | null;
        approvedAt: Date | null;
        rejectionReason: string | null;
        reason: string;
        leaveType: import(".prisma/client").$Enums.LeaveType;
        startDate: Date;
        endDate: Date;
        daysRequested: number;
    } & {
        user: {
            id?: string;
            name: string;
            employeeId: string;
            department: string;
            role?: UserRole;
        } | null;
        approvedBy: {
            name: string;
        } | null;
    }>;
    approveLeave(id: string, dto: ApproveLeaveDto, approverId?: string): Promise<{
        users_leave_requests_approvedByIdTousers: {
            id: string;
            name: string;
        } | null;
        users_leave_requests_userIdTousers: {
            id: string;
            employeeId: string;
            name: string;
            department: string;
        };
    } & {
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        requestNo: string;
        approvedById: string | null;
        approvedAt: Date | null;
        rejectionReason: string | null;
        reason: string;
        leaveType: import(".prisma/client").$Enums.LeaveType;
        startDate: Date;
        endDate: Date;
        daysRequested: number;
    } & {
        user: {
            id?: string;
            name: string;
            employeeId: string;
            department: string;
            role?: UserRole;
        } | null;
        approvedBy: {
            name: string;
        } | null;
    }>;
}
export {};
