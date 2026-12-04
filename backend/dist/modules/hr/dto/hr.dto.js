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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReviewCorrectionDto = exports.CreateCorrectionDto = exports.CorrectionQueryDto = exports.AssignShiftDto = exports.UpdateShiftDto = exports.CreateShiftDto = exports.UpdateAttendanceDto = exports.BulkMarkAttendanceDto = exports.MarkAttendanceDto = exports.AnalyticsQueryDto = exports.CalendarQueryDto = exports.TodayRosterQueryDto = exports.AttendanceQueryDto = exports.BreakActionDto = exports.ClockOutDto = exports.ClockInDto = exports.ApproveLeaveDto = exports.ApplyLeaveDto = exports.LeaveQueryDto = exports.WorkModeValue = exports.AttendanceStatusValue = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const client_1 = require("@prisma/client");
const pagination_dto_1 = require("../../../common/dto/pagination.dto");
var AttendanceStatusValue;
(function (AttendanceStatusValue) {
    AttendanceStatusValue["PRESENT"] = "PRESENT";
    AttendanceStatusValue["LATE"] = "LATE";
    AttendanceStatusValue["ABSENT"] = "ABSENT";
    AttendanceStatusValue["HALF_DAY"] = "HALF_DAY";
    AttendanceStatusValue["ON_LEAVE"] = "ON_LEAVE";
    AttendanceStatusValue["REMOTE"] = "REMOTE";
    AttendanceStatusValue["HOLIDAY"] = "HOLIDAY";
})(AttendanceStatusValue || (exports.AttendanceStatusValue = AttendanceStatusValue = {}));
var WorkModeValue;
(function (WorkModeValue) {
    WorkModeValue["ONSITE"] = "ONSITE";
    WorkModeValue["REMOTE"] = "REMOTE";
    WorkModeValue["FIELD"] = "FIELD";
    WorkModeValue["HYBRID"] = "HYBRID";
})(WorkModeValue || (exports.WorkModeValue = WorkModeValue = {}));
class LeaveQueryDto extends pagination_dto_1.PaginationDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { status: { required: false, enum: ["PENDING", "APPROVED", "REJECTED"] }, leaveType: { required: false, enum: ["UNPAID", "OTHER", "ANNUAL", "SICK", "MATERNITY", "PATERNITY"] }, userId: { required: false, type: () => String } };
    }
}
exports.LeaveQueryDto = LeaveQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.ApprovalStatus),
    __metadata("design:type", String)
], LeaveQueryDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.LeaveType),
    __metadata("design:type", String)
], LeaveQueryDto.prototype, "leaveType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], LeaveQueryDto.prototype, "userId", void 0);
class ApplyLeaveDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { leaveType: { required: true, enum: ["UNPAID", "OTHER", "ANNUAL", "SICK", "MATERNITY", "PATERNITY"] }, startDate: { required: true, type: () => String }, endDate: { required: true, type: () => String }, reason: { required: true, type: () => String, minLength: 3, maxLength: 500 } };
    }
}
exports.ApplyLeaveDto = ApplyLeaveDto;
__decorate([
    (0, class_validator_1.IsEnum)(client_1.LeaveType),
    __metadata("design:type", String)
], ApplyLeaveDto.prototype, "leaveType", void 0);
__decorate([
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], ApplyLeaveDto.prototype, "startDate", void 0);
__decorate([
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], ApplyLeaveDto.prototype, "endDate", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(3),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ApplyLeaveDto.prototype, "reason", void 0);
class ApproveLeaveDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { approved: { required: true, type: () => Boolean }, reason: { required: false, type: () => String, maxLength: 500 }, rejectionReason: { required: false, type: () => String, maxLength: 500 } };
    }
}
exports.ApproveLeaveDto = ApproveLeaveDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ApproveLeaveDto.prototype, "approved", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ApproveLeaveDto.prototype, "reason", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ApproveLeaveDto.prototype, "rejectionReason", void 0);
class ClockInDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { workMode: { required: false, enum: require("./hr.dto").WorkModeValue }, locationLabel: { required: false, type: () => String, maxLength: 120 }, notes: { required: false, type: () => String, maxLength: 300 }, shiftId: { required: false, type: () => String } };
    }
}
exports.ClockInDto = ClockInDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(WorkModeValue),
    __metadata("design:type", String)
], ClockInDto.prototype, "workMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], ClockInDto.prototype, "locationLabel", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], ClockInDto.prototype, "notes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ClockInDto.prototype, "shiftId", void 0);
class ClockOutDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { notes: { required: false, type: () => String, maxLength: 300 } };
    }
}
exports.ClockOutDto = ClockOutDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], ClockOutDto.prototype, "notes", void 0);
class BreakActionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { notes: { required: false, type: () => String, maxLength: 200 } };
    }
}
exports.BreakActionDto = BreakActionDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], BreakActionDto.prototype, "notes", void 0);
class AttendanceQueryDto extends pagination_dto_1.PaginationDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { userId: { required: false, type: () => String }, date: { required: false, type: () => String }, startDate: { required: false, type: () => String }, endDate: { required: false, type: () => String }, status: { required: false, type: () => String }, department: { required: false, type: () => String }, workMode: { required: false, type: () => String } };
    }
}
exports.AttendanceQueryDto = AttendanceQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AttendanceQueryDto.prototype, "userId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AttendanceQueryDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AttendanceQueryDto.prototype, "startDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AttendanceQueryDto.prototype, "endDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AttendanceQueryDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AttendanceQueryDto.prototype, "department", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AttendanceQueryDto.prototype, "workMode", void 0);
class TodayRosterQueryDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { date: { required: false, type: () => String }, department: { required: false, type: () => String }, status: { required: false, type: () => String }, search: { required: false, type: () => String } };
    }
}
exports.TodayRosterQueryDto = TodayRosterQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], TodayRosterQueryDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], TodayRosterQueryDto.prototype, "department", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], TodayRosterQueryDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], TodayRosterQueryDto.prototype, "search", void 0);
class CalendarQueryDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { month: { required: false, type: () => Number, minimum: 1, maximum: 12 }, year: { required: false, type: () => Number, minimum: 2020, maximum: 2100 }, department: { required: false, type: () => String }, userId: { required: false, type: () => String } };
    }
}
exports.CalendarQueryDto = CalendarQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(12),
    __metadata("design:type", Number)
], CalendarQueryDto.prototype, "month", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(2020),
    (0, class_validator_1.Max)(2100),
    __metadata("design:type", Number)
], CalendarQueryDto.prototype, "year", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CalendarQueryDto.prototype, "department", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CalendarQueryDto.prototype, "userId", void 0);
class AnalyticsQueryDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { days: { required: false, type: () => Number, minimum: 7, maximum: 90 }, department: { required: false, type: () => String } };
    }
}
exports.AnalyticsQueryDto = AnalyticsQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(7),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], AnalyticsQueryDto.prototype, "days", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AnalyticsQueryDto.prototype, "department", void 0);
class MarkAttendanceDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { userId: { required: true, type: () => String }, date: { required: true, type: () => String }, status: { required: true, enum: require("./hr.dto").AttendanceStatusValue }, workMode: { required: false, enum: require("./hr.dto").WorkModeValue }, checkIn: { required: false, type: () => String }, checkOut: { required: false, type: () => String }, totalBreakMinutes: { required: false, type: () => Number, minimum: 0, maximum: 480 }, shiftId: { required: false, type: () => String }, locationLabel: { required: false, type: () => String, maxLength: 120 }, notes: { required: false, type: () => String, maxLength: 500 } };
    }
}
exports.MarkAttendanceDto = MarkAttendanceDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "userId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(AttendanceStatusValue),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(WorkModeValue),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "workMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "checkIn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "checkOut", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(480),
    __metadata("design:type", Number)
], MarkAttendanceDto.prototype, "totalBreakMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "shiftId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "locationLabel", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], MarkAttendanceDto.prototype, "notes", void 0);
class BulkMarkAttendanceDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { userIds: { required: true, type: () => [String], minItems: 1, maxItems: 200 }, date: { required: true, type: () => String }, status: { required: true, enum: require("./hr.dto").AttendanceStatusValue }, workMode: { required: false, enum: require("./hr.dto").WorkModeValue }, checkIn: { required: false, type: () => String }, checkOut: { required: false, type: () => String }, notes: { required: false, type: () => String, maxLength: 500 } };
    }
}
exports.BulkMarkAttendanceDto = BulkMarkAttendanceDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(200),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], BulkMarkAttendanceDto.prototype, "userIds", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], BulkMarkAttendanceDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(AttendanceStatusValue),
    __metadata("design:type", String)
], BulkMarkAttendanceDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(WorkModeValue),
    __metadata("design:type", String)
], BulkMarkAttendanceDto.prototype, "workMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], BulkMarkAttendanceDto.prototype, "checkIn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], BulkMarkAttendanceDto.prototype, "checkOut", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], BulkMarkAttendanceDto.prototype, "notes", void 0);
class UpdateAttendanceDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { status: { required: false, enum: require("./hr.dto").AttendanceStatusValue }, workMode: { required: false, enum: require("./hr.dto").WorkModeValue }, checkIn: { required: false, type: () => String, nullable: true }, checkOut: { required: false, type: () => String, nullable: true }, totalBreakMinutes: { required: false, type: () => Number, minimum: 0, maximum: 480 }, shiftId: { required: false, type: () => String, nullable: true }, locationLabel: { required: false, type: () => String, maxLength: 120 }, notes: { required: false, type: () => String, maxLength: 500 } };
    }
}
exports.UpdateAttendanceDto = UpdateAttendanceDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(AttendanceStatusValue),
    __metadata("design:type", String)
], UpdateAttendanceDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(WorkModeValue),
    __metadata("design:type", String)
], UpdateAttendanceDto.prototype, "workMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateAttendanceDto.prototype, "checkIn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateAttendanceDto.prototype, "checkOut", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(480),
    __metadata("design:type", Number)
], UpdateAttendanceDto.prototype, "totalBreakMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateAttendanceDto.prototype, "shiftId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], UpdateAttendanceDto.prototype, "locationLabel", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], UpdateAttendanceDto.prototype, "notes", void 0);
class CreateShiftDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { code: { required: true, type: () => String, minLength: 2, maxLength: 20 }, name: { required: true, type: () => String, minLength: 2, maxLength: 80 }, startTime: { required: true, type: () => String, pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" }, endTime: { required: true, type: () => String, pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" }, graceMinutes: { required: false, type: () => Number, minimum: 0, maximum: 120 }, breakMinutes: { required: false, type: () => Number, minimum: 0, maximum: 240 }, workingDays: { required: false, type: () => [Number] }, color: { required: false, type: () => String, maxLength: 20 }, isDefault: { required: false, type: () => Boolean } };
    }
}
exports.CreateShiftDto = CreateShiftDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], CreateShiftDto.prototype, "code", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], CreateShiftDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'startTime must be HH:mm format' }),
    __metadata("design:type", String)
], CreateShiftDto.prototype, "startTime", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'endTime must be HH:mm format' }),
    __metadata("design:type", String)
], CreateShiftDto.prototype, "endTime", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(120),
    __metadata("design:type", Number)
], CreateShiftDto.prototype, "graceMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(240),
    __metadata("design:type", Number)
], CreateShiftDto.prototype, "breakMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsInt)({ each: true }),
    __metadata("design:type", Array)
], CreateShiftDto.prototype, "workingDays", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], CreateShiftDto.prototype, "color", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateShiftDto.prototype, "isDefault", void 0);
class UpdateShiftDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { name: { required: false, type: () => String, minLength: 2, maxLength: 80 }, startTime: { required: false, type: () => String, pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" }, endTime: { required: false, type: () => String, pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" }, graceMinutes: { required: false, type: () => Number, minimum: 0, maximum: 120 }, breakMinutes: { required: false, type: () => Number, minimum: 0, maximum: 240 }, workingDays: { required: false, type: () => [Number] }, color: { required: false, type: () => String, maxLength: 20 }, isDefault: { required: false, type: () => Boolean }, isActive: { required: false, type: () => Boolean } };
    }
}
exports.UpdateShiftDto = UpdateShiftDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], UpdateShiftDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'startTime must be HH:mm format' }),
    __metadata("design:type", String)
], UpdateShiftDto.prototype, "startTime", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'endTime must be HH:mm format' }),
    __metadata("design:type", String)
], UpdateShiftDto.prototype, "endTime", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(120),
    __metadata("design:type", Number)
], UpdateShiftDto.prototype, "graceMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(240),
    __metadata("design:type", Number)
], UpdateShiftDto.prototype, "breakMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsInt)({ each: true }),
    __metadata("design:type", Array)
], UpdateShiftDto.prototype, "workingDays", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], UpdateShiftDto.prototype, "color", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateShiftDto.prototype, "isDefault", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateShiftDto.prototype, "isActive", void 0);
class AssignShiftDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { userIds: { required: true, type: () => [String], minItems: 1, maxItems: 200 } };
    }
}
exports.AssignShiftDto = AssignShiftDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(200),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], AssignShiftDto.prototype, "userIds", void 0);
class CorrectionQueryDto extends pagination_dto_1.PaginationDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { status: { required: false, enum: ["PENDING", "APPROVED", "REJECTED"] }, userId: { required: false, type: () => String } };
    }
}
exports.CorrectionQueryDto = CorrectionQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.ApprovalStatus),
    __metadata("design:type", String)
], CorrectionQueryDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CorrectionQueryDto.prototype, "userId", void 0);
class CreateCorrectionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { date: { required: true, type: () => String }, requestedStatus: { required: true, enum: require("./hr.dto").AttendanceStatusValue }, requestedWorkMode: { required: false, enum: require("./hr.dto").WorkModeValue }, requestedCheckIn: { required: false, type: () => String }, requestedCheckOut: { required: false, type: () => String }, reason: { required: true, type: () => String, minLength: 5, maxLength: 500 } };
    }
}
exports.CreateCorrectionDto = CreateCorrectionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(AttendanceStatusValue),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "requestedStatus", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(WorkModeValue),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "requestedWorkMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "requestedCheckIn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "requestedCheckOut", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(5),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "reason", void 0);
class ReviewCorrectionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { approved: { required: true, type: () => Boolean }, reviewNotes: { required: false, type: () => String, maxLength: 500 } };
    }
}
exports.ReviewCorrectionDto = ReviewCorrectionDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ReviewCorrectionDto.prototype, "approved", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ReviewCorrectionDto.prototype, "reviewNotes", void 0);
//# sourceMappingURL=hr.dto.js.map