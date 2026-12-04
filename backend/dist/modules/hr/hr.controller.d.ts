import { UserRole } from '@prisma/client';
import { AnalyticsQueryDto, ApplyLeaveDto, ApproveLeaveDto, AttendanceQueryDto, BreakActionDto, BulkMarkAttendanceDto, CalendarQueryDto, ClockInDto, ClockOutDto, CorrectionQueryDto, CreateCorrectionDto, CreateShiftDto, LeaveQueryDto, MarkAttendanceDto, ReviewCorrectionDto, TodayRosterQueryDto, UpdateAttendanceDto, UpdateShiftDto, AssignShiftDto } from './dto/hr.dto';
import { HrService } from './hr.service';
export declare class HrController {
    private readonly svc;
    constructor(svc: HrService);
    getSummary(): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getMyAttendanceStatus(uid: string): Promise<{
        success: boolean;
        data: {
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
            assignedShift: (import("./hr.helpers").ShiftScheduleShape & {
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
        };
        message: string;
    }>;
    getMyHistory(uid: string, q: CalendarQueryDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    clockIn(uid: string, body: ClockInDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    clockOut(uid: string, body: ClockOutDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    startBreak(uid: string, body: BreakActionDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    endBreak(uid: string, body: BreakActionDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getAttendance(q: AttendanceQueryDto, actor: {
        id: string;
        role: string;
    }): Promise<{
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
    getTodayRoster(q: TodayRosterQueryDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getMonthlyCalendar(q: CalendarQueryDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getAnalytics(q: AnalyticsQueryDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    markAttendance(body: MarkAttendanceDto, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    bulkMarkAttendance(body: BulkMarkAttendanceDto, uid: string): Promise<{
        success: boolean;
        data: {
            count: number;
            date: string;
            status: import("./dto/hr.dto").AttendanceStatusValue;
        };
        message: string;
    }>;
    updateAttendance(id: string, body: UpdateAttendanceDto, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    deleteAttendance(id: string, uid: string): Promise<{
        success: boolean;
        data: {
            deleted: boolean;
            id: string;
        };
        message: string;
    }>;
    listShifts(): Promise<{
        success: boolean;
        data: ({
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
        })[];
        message: string;
    }>;
    createShift(body: CreateShiftDto, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    updateShift(id: string, body: UpdateShiftDto, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    assignShift(id: string, body: AssignShiftDto, uid: string): Promise<{
        success: boolean;
        data: {
            shiftId: string;
            assignedCount: number;
        };
        message: string;
    }>;
    findCorrections(q: CorrectionQueryDto, actor: {
        id: string;
        role: string;
    }): Promise<{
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
    createCorrection(body: CreateCorrectionDto, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    reviewCorrection(id: string, body: ReviewCorrectionDto, reviewer: {
        id: string;
        role: string;
    }): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    findLeaves(q: LeaveQueryDto, actor: {
        id: string;
        role: string;
    }): Promise<{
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
    getLeaveBalances(actor: {
        id: string;
        role: string;
    }, userId?: string): Promise<{
        success: boolean;
        data: {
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
        }[];
        message: string;
    }>;
    applyLeave(body: ApplyLeaveDto, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    approveLeave(id: string, body: ApproveLeaveDto, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
}
