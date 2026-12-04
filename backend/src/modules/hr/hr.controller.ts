import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  AnalyticsQueryDto,
  ApplyLeaveDto,
  ApproveLeaveDto,
  AttendanceQueryDto,
  BreakActionDto,
  BulkMarkAttendanceDto,
  CalendarQueryDto,
  ClockInDto,
  ClockOutDto,
  CorrectionQueryDto,
  CreateCorrectionDto,
  CreateShiftDto,
  LeaveQueryDto,
  MarkAttendanceDto,
  ReviewCorrectionDto,
  TodayRosterQueryDto,
  UpdateAttendanceDto,
  UpdateShiftDto,
  AssignShiftDto,
} from './dto/hr.dto';
import { HrService } from './hr.service';

const ALL_INTERNAL_ROLES: UserRole[] = [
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

const HR_ADMIN_ROLES: UserRole[] = [
  UserRole.GENERAL_MANAGER,
  UserRole.OPERATIONS_MANAGER,
  UserRole.HR_MANAGER,
];

const HR_READ_ROLES: UserRole[] = [
  UserRole.GENERAL_MANAGER,
  UserRole.OPERATIONS_MANAGER,
  UserRole.HR_MANAGER,
  UserRole.ACCOUNTANT,
];

@ApiTags('HR')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'hr', version: '1' })
export class HrController {
  constructor(private readonly svc: HrService) {}

  @Get('summary')
  @Roles(...ALL_INTERNAL_ROLES)
  async getSummary() {
    return {
      success: true,
      data: await this.svc.getHrSummary(),
      message: 'HR summary retrieved',
    };
  }

  // ── Self-Service Time Clock ────────────────────────────────────────────────

  @Get('attendance/me/status')
  @Roles(...ALL_INTERNAL_ROLES)
  async getMyAttendanceStatus(@CurrentUser('id') uid: string) {
    return {
      success: true,
      data: await this.svc.getMyAttendanceStatus(uid),
      message: 'My attendance status retrieved',
    };
  }

  @Get('attendance/me/history')
  @Roles(...ALL_INTERNAL_ROLES)
  async getMyHistory(@CurrentUser('id') uid: string, @Query() q: CalendarQueryDto) {
    return {
      success: true,
      data: await this.svc.getMyHistory(uid, q),
      message: 'Personal attendance history retrieved',
    };
  }

  @Post('attendance/clock-in')
  @Roles(...ALL_INTERNAL_ROLES)
  async clockIn(@CurrentUser('id') uid: string, @Body() body: ClockInDto) {
    return {
      success: true,
      data: await this.svc.clockIn(uid, body),
      message: 'Clocked in successfully',
    };
  }

  @Post('attendance/clock-out')
  @Roles(...ALL_INTERNAL_ROLES)
  async clockOut(@CurrentUser('id') uid: string, @Body() body: ClockOutDto) {
    return {
      success: true,
      data: await this.svc.clockOut(uid, body),
      message: 'Clocked out successfully',
    };
  }

  @Post('attendance/break/start')
  @Roles(...ALL_INTERNAL_ROLES)
  async startBreak(@CurrentUser('id') uid: string, @Body() body: BreakActionDto) {
    return {
      success: true,
      data: await this.svc.startBreak(uid, body),
      message: 'Break started',
    };
  }

  @Post('attendance/break/end')
  @Roles(...ALL_INTERNAL_ROLES)
  async endBreak(@CurrentUser('id') uid: string, @Body() body: BreakActionDto) {
    return {
      success: true,
      data: await this.svc.endBreak(uid, body),
      message: 'Break ended',
    };
  }

  // ── Roster, Calendar & Analytics ───────────────────────────────────────────

  @Get('attendance')
  @Roles(...ALL_INTERNAL_ROLES)
  async getAttendance(
    @Query() q: AttendanceQueryDto,
    @CurrentUser() actor: { id: string; role: string },
  ) {
    return this.svc.getAttendance(q, actor);
  }

  @Get('attendance/today')
  @Roles(...HR_READ_ROLES)
  async getTodayRoster(@Query() q: TodayRosterQueryDto) {
    return {
      success: true,
      data: await this.svc.getTodayRoster(q),
      message: 'Today attendance roster retrieved',
    };
  }

  @Get('attendance/calendar')
  @Roles(...HR_READ_ROLES)
  async getMonthlyCalendar(@Query() q: CalendarQueryDto) {
    return {
      success: true,
      data: await this.svc.getMonthlyCalendar(q),
      message: 'Monthly attendance calendar retrieved',
    };
  }

  @Get('attendance/analytics')
  @Roles(...HR_READ_ROLES)
  async getAnalytics(@Query() q: AnalyticsQueryDto) {
    return {
      success: true,
      data: await this.svc.getAttendanceAnalytics(q),
      message: 'Attendance analytics retrieved',
    };
  }

  // ── HR Attendance Mutations ────────────────────────────────────────────────

  @Post('attendance/mark')
  @Roles(...HR_ADMIN_ROLES)
  async markAttendance(@Body() body: MarkAttendanceDto, @CurrentUser('id') uid: string) {
    return {
      success: true,
      data: await this.svc.markAttendance(body, uid),
      message: 'Attendance recorded',
    };
  }

  @Post('attendance/bulk-mark')
  @Roles(...HR_ADMIN_ROLES)
  async bulkMarkAttendance(@Body() body: BulkMarkAttendanceDto, @CurrentUser('id') uid: string) {
    return {
      success: true,
      data: await this.svc.bulkMarkAttendance(body, uid),
      message: 'Bulk attendance updated',
    };
  }

  @Put('attendance/:id')
  @Roles(...HR_ADMIN_ROLES)
  async updateAttendance(
    @Param('id') id: string,
    @Body() body: UpdateAttendanceDto,
    @CurrentUser('id') uid: string,
  ) {
    return {
      success: true,
      data: await this.svc.updateAttendance(id, body, uid),
      message: 'Attendance updated',
    };
  }

  @Delete('attendance/:id')
  @Roles(...HR_ADMIN_ROLES)
  async deleteAttendance(@Param('id') id: string, @CurrentUser('id') uid: string) {
    return {
      success: true,
      data: await this.svc.deleteAttendance(id, uid),
      message: 'Attendance record deleted',
    };
  }

  // ── Work Shifts ────────────────────────────────────────────────────────────

  @Get('shifts')
  @Roles(...ALL_INTERNAL_ROLES)
  async listShifts() {
    return {
      success: true,
      data: await this.svc.listShifts(),
      message: 'Work shifts retrieved',
    };
  }

  @Post('shifts')
  @Roles(...HR_ADMIN_ROLES)
  async createShift(@Body() body: CreateShiftDto, @CurrentUser('id') uid: string) {
    return {
      success: true,
      data: await this.svc.createShift(body, uid),
      message: 'Work shift created',
    };
  }

  @Put('shifts/:id')
  @Roles(...HR_ADMIN_ROLES)
  async updateShift(
    @Param('id') id: string,
    @Body() body: UpdateShiftDto,
    @CurrentUser('id') uid: string,
  ) {
    return {
      success: true,
      data: await this.svc.updateShift(id, body, uid),
      message: 'Work shift updated',
    };
  }

  @Post('shifts/:id/assign')
  @Roles(...HR_ADMIN_ROLES)
  async assignShift(
    @Param('id') id: string,
    @Body() body: AssignShiftDto,
    @CurrentUser('id') uid: string,
  ) {
    return {
      success: true,
      data: await this.svc.assignShift(id, body.userIds, uid),
      message: 'Employees assigned to shift',
    };
  }

  // ── Attendance Correction Requests ─────────────────────────────────────────

  @Get('corrections')
  @Roles(...ALL_INTERNAL_ROLES)
  async findCorrections(
    @Query() q: CorrectionQueryDto,
    @CurrentUser() actor: { id: string; role: string },
  ) {
    return this.svc.findCorrections(q, actor);
  }

  @Post('corrections')
  @Roles(...ALL_INTERNAL_ROLES)
  async createCorrection(@Body() body: CreateCorrectionDto, @CurrentUser('id') uid: string) {
    return {
      success: true,
      data: await this.svc.createCorrection(body, uid),
      message: 'Correction request submitted',
    };
  }

  @Put('corrections/:id/review')
  @Roles(...HR_ADMIN_ROLES)
  async reviewCorrection(
    @Param('id') id: string,
    @Body() body: ReviewCorrectionDto,
    @CurrentUser() reviewer: { id: string; role: string },
  ) {
    return {
      success: true,
      data: await this.svc.reviewCorrection(id, body, reviewer),
      message: 'Correction request reviewed',
    };
  }

  // ── Leave Management ───────────────────────────────────────────────────────

  @Get('leaves')
  @Roles(...ALL_INTERNAL_ROLES)
  async findLeaves(
    @Query() q: LeaveQueryDto,
    @CurrentUser() actor: { id: string; role: string },
  ) {
    return this.svc.findAllLeaves(q, actor);
  }

  @Get('leaves/balances')
  @Roles(...ALL_INTERNAL_ROLES)
  async getLeaveBalances(
    @CurrentUser() actor: { id: string; role: string },
    @Query('userId') userId?: string,
  ) {
    return {
      success: true,
      data: await this.svc.getLeaveBalances(actor, userId),
      message: 'Leave balances retrieved',
    };
  }

  @Post('leaves')
  @Roles(...ALL_INTERNAL_ROLES)
  async applyLeave(@Body() body: ApplyLeaveDto, @CurrentUser('id') uid: string) {
    return {
      success: true,
      data: await this.svc.applyLeave(body, uid),
      message: 'Applied',
    };
  }

  @Put('leaves/:id/approve')
  @Roles(...HR_ADMIN_ROLES)
  async approveLeave(
    @Param('id') id: string,
    @Body() body: ApproveLeaveDto,
    @CurrentUser('id') uid: string,
  ) {
    return {
      success: true,
      data: await this.svc.approveLeave(id, body, uid),
      message: 'Updated',
    };
  }
}