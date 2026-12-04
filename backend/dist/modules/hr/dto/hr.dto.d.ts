import { ApprovalStatus, LeaveType } from '@prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';
export declare enum AttendanceStatusValue {
    PRESENT = "PRESENT",
    LATE = "LATE",
    ABSENT = "ABSENT",
    HALF_DAY = "HALF_DAY",
    ON_LEAVE = "ON_LEAVE",
    REMOTE = "REMOTE",
    HOLIDAY = "HOLIDAY"
}
export declare enum WorkModeValue {
    ONSITE = "ONSITE",
    REMOTE = "REMOTE",
    FIELD = "FIELD",
    HYBRID = "HYBRID"
}
export declare class LeaveQueryDto extends PaginationDto {
    status?: ApprovalStatus;
    leaveType?: LeaveType;
    userId?: string;
}
export declare class ApplyLeaveDto {
    leaveType: LeaveType;
    startDate: string;
    endDate: string;
    reason: string;
}
export declare class ApproveLeaveDto {
    approved: boolean;
    reason?: string;
    rejectionReason?: string;
}
export declare class ClockInDto {
    workMode?: WorkModeValue;
    locationLabel?: string;
    notes?: string;
    shiftId?: string;
}
export declare class ClockOutDto {
    notes?: string;
}
export declare class BreakActionDto {
    notes?: string;
}
export declare class AttendanceQueryDto extends PaginationDto {
    userId?: string;
    date?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    department?: string;
    workMode?: string;
}
export declare class TodayRosterQueryDto {
    date?: string;
    department?: string;
    status?: string;
    search?: string;
}
export declare class CalendarQueryDto {
    month?: number;
    year?: number;
    department?: string;
    userId?: string;
}
export declare class AnalyticsQueryDto {
    days?: number;
    department?: string;
}
export declare class MarkAttendanceDto {
    userId: string;
    date: string;
    status: AttendanceStatusValue;
    workMode?: WorkModeValue;
    checkIn?: string;
    checkOut?: string;
    totalBreakMinutes?: number;
    shiftId?: string;
    locationLabel?: string;
    notes?: string;
}
export declare class BulkMarkAttendanceDto {
    userIds: string[];
    date: string;
    status: AttendanceStatusValue;
    workMode?: WorkModeValue;
    checkIn?: string;
    checkOut?: string;
    notes?: string;
}
export declare class UpdateAttendanceDto {
    status?: AttendanceStatusValue;
    workMode?: WorkModeValue;
    checkIn?: string | null;
    checkOut?: string | null;
    totalBreakMinutes?: number;
    shiftId?: string | null;
    locationLabel?: string;
    notes?: string;
}
export declare class CreateShiftDto {
    code: string;
    name: string;
    startTime: string;
    endTime: string;
    graceMinutes?: number;
    breakMinutes?: number;
    workingDays?: number[];
    color?: string;
    isDefault?: boolean;
}
export declare class UpdateShiftDto {
    name?: string;
    startTime?: string;
    endTime?: string;
    graceMinutes?: number;
    breakMinutes?: number;
    workingDays?: number[];
    color?: string;
    isDefault?: boolean;
    isActive?: boolean;
}
export declare class AssignShiftDto {
    userIds: string[];
}
export declare class CorrectionQueryDto extends PaginationDto {
    status?: ApprovalStatus;
    userId?: string;
}
export declare class CreateCorrectionDto {
    date: string;
    requestedStatus: AttendanceStatusValue;
    requestedWorkMode?: WorkModeValue;
    requestedCheckIn?: string;
    requestedCheckOut?: string;
    reason: string;
}
export declare class ReviewCorrectionDto {
    approved: boolean;
    reviewNotes?: string;
}
