import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ApprovalStatus, LeaveType, UserRole } from '@prisma/client';
import { HrService } from './hr.service';
import { calculateShiftMetrics, normalizeUtcDate } from './hr.helpers';
import { AttendanceStatusValue, WorkModeValue } from './dto/hr.dto';

describe('HR & Modern Attendance System', () => {
  describe('hr.helpers', () => {
    it('normalizes YYYY-MM-DD strings to UTC midnight', () => {
      const d = normalizeUtcDate('2026-12-03');
      expect(d.toISOString()).toBe('2026-12-03T00:00:00.000Z');
    });

    it('marks employee PRESENT when clocking in within shift grace period and calculates overtime', () => {
      const checkIn = new Date(2026, 11, 3, 8, 10, 0); // 10 min after 08:00 (grace = 15)
      const checkOut = new Date(2026, 11, 3, 18, 30, 0); // 10.5h total - 1h break = 9.5h worked vs 8h shift

      const metrics = calculateShiftMetrics({
        checkIn,
        checkOut,
        totalBreakMinutes: 60,
        shift: { startTime: '08:00', endTime: '17:00', graceMinutes: 15, breakMinutes: 60 },
        workMode: 'ONSITE',
      });

      expect(metrics.status).toBe('PRESENT');
      expect(metrics.lateMinutes).toBe(0);
      expect(metrics.workedMinutes).toBe(560); // 9h 20m
      expect(metrics.overtimeMinutes).toBe(80); // 1h 20m overtime
      expect(metrics.earlyLeaveMinutes).toBe(0);
    });

    it('marks employee LATE when clocking in past grace period and records early leave', () => {
      const checkIn = new Date(2026, 11, 3, 8, 35, 0); // 35 min late (> 15m grace)
      const checkOut = new Date(2026, 11, 3, 16, 0, 0); // 60 min before 17:00

      const metrics = calculateShiftMetrics({
        checkIn,
        checkOut,
        totalBreakMinutes: 30,
        shift: { startTime: '08:00', endTime: '17:00', graceMinutes: 15, breakMinutes: 60 },
        workMode: 'ONSITE',
      });

      expect(metrics.status).toBe('LATE');
      expect(metrics.lateMinutes).toBe(35);
      expect(metrics.earlyLeaveMinutes).toBe(60);
      expect(metrics.workedMinutes).toBe(415);
      expect(metrics.overtimeMinutes).toBe(0);
    });

    it('throws BadRequestException if check-out is earlier than check-in', () => {
      expect(() =>
        calculateShiftMetrics({
          checkIn: new Date(2026, 11, 3, 10, 0),
          checkOut: new Date(2026, 11, 3, 9, 0),
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('HrService', () => {
    let service: HrService;
    let prismaMock: any;
    let notificationsMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        user: {
          findUnique: jest.fn(),
          findMany: jest.fn(),
          count: jest.fn(),
          updateMany: jest.fn(),
        },
        workShift: {
          findUnique: jest.fn(),
          findFirst: jest.fn(),
          findMany: jest.fn(),
          count: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn(),
        },
        attendanceRecord: {
          findFirst: jest.fn(),
          findUnique: jest.fn(),
          findMany: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          delete: jest.fn(),
          count: jest.fn(),
        },
        attendanceCorrectionRequest: {
          findUnique: jest.fn(),
          findMany: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          count: jest.fn(),
        },
        leaveRequest: {
          findFirst: jest.fn(),
          findUnique: jest.fn(),
          findMany: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          count: jest.fn(),
        },
        $transaction: jest.fn((cb: (tx: any) => Promise<any>) => cb(prismaMock)),
      };
      notificationsMock = {
        notifyRolesIdempotent: jest.fn().mockResolvedValue(undefined),
        resolveActionableNotifications: jest.fn().mockResolvedValue(undefined),
        create: jest.fn().mockResolvedValue(undefined),
      };
      auditMock = {
        log: jest.fn().mockResolvedValue(undefined),
      };

      service = new HrService(prismaMock, notificationsMock, auditMock);
    });

    it('prevents duplicate clock-in on the same day', async () => {
      prismaMock.attendanceRecord.findFirst.mockResolvedValue({
        id: 'att-1',
        userId: 'user-1',
        checkIn: new Date(),
      });

      await expect(
        service.clockIn('user-1', { workMode: WorkModeValue.ONSITE }),
      ).rejects.toThrow(ConflictException);
    });

    it('clocks in, closes active break during clock-out, and writes audit log', async () => {
      const defaultShift = {
        id: 'shift-1',
        code: 'SHIFT-DAY',
        name: 'Standard Day Shift',
        startTime: '08:00',
        endTime: '17:00',
        graceMinutes: 15,
        breakMinutes: 60,
        color: '#6366f1',
        isDefault: true,
      };
      prismaMock.attendanceRecord.findFirst.mockResolvedValueOnce(null);
      prismaMock.user.findUnique.mockResolvedValue({ shift: defaultShift });
      prismaMock.attendanceRecord.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'att-new', ...data }),
      );

      const clockedIn = await service.clockIn('user-1', { workMode: WorkModeValue.REMOTE });
      expect(clockedIn.status).toBe('REMOTE');
      expect(auditMock.log).toHaveBeenCalledTimes(1);

      const twoHoursAgo = new Date(Date.now() - 120 * 60000);
      const tenMinsAgo = new Date(Date.now() - 10 * 60000);
      prismaMock.attendanceRecord.findFirst.mockResolvedValueOnce({
        id: 'att-new',
        userId: 'user-1',
        shiftId: 'shift-1',
        status: 'REMOTE',
        workMode: 'REMOTE',
        checkIn: twoHoursAgo,
        checkOut: null,
        breakStart: tenMinsAgo,
        breakEnd: null,
        totalBreakMinutes: 5,
        notes: null,
      });
      prismaMock.workShift.findUnique.mockResolvedValue(defaultShift);
      prismaMock.attendanceRecord.update.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'att-new', ...data }),
      );

      const clockedOut = await service.clockOut('user-1', { notes: 'Wrapped daily roasting' });
      expect(clockedOut.totalBreakMinutes).toBeGreaterThanOrEqual(14);
      expect(clockedOut.workedMinutes).toBeGreaterThanOrEqual(100);
      expect(clockedOut.breakEnd).toBeInstanceOf(Date);
    });

    it('rejects non-HR user reviewing an attendance correction request', async () => {
      await expect(
        service.reviewCorrection(
          'corr-1',
          { approved: true },
          { id: 'u2', role: UserRole.HEAD_ROASTER },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('approves correction request atomically and updates AttendanceRecord', async () => {
      const targetDate = new Date('2026-12-01T00:00:00.000Z');
      prismaMock.attendanceCorrectionRequest.findUnique.mockResolvedValue({
        id: 'corr-1',
        requestNo: 'ACR-2026-001',
        userId: 'u-emp',
        date: targetDate,
        requestedStatus: AttendanceStatusValue.PRESENT,
        requestedWorkMode: WorkModeValue.ONSITE,
        requestedCheckIn: new Date(2026, 11, 1, 8, 5),
        requestedCheckOut: new Date(2026, 11, 1, 17, 5),
        reason: 'Forgot biometric punch',
        status: ApprovalStatus.PENDING,
        user: { id: 'u-emp', name: 'Abebe', employeeId: 'EMP-002', department: 'Roasting' },
      });
      prismaMock.attendanceCorrectionRequest.update.mockResolvedValue({
        id: 'corr-1',
        requestNo: 'ACR-2026-001',
        userId: 'u-emp',
        date: targetDate,
        status: ApprovalStatus.APPROVED,
      });
      prismaMock.attendanceRecord.findFirst.mockResolvedValue(null);
      prismaMock.user.findUnique.mockResolvedValue({ shift: null });
      prismaMock.workShift.findFirst.mockResolvedValue({
        id: 'shift-day',
        startTime: '08:00',
        endTime: '17:00',
        graceMinutes: 15,
        breakMinutes: 60,
      });
      prismaMock.attendanceRecord.create.mockResolvedValue({ id: 'att-created' });

      const reviewed = await service.reviewCorrection(
        'corr-1',
        { approved: true, reviewNotes: 'Verified with shift lead' },
        { id: 'u-hr', role: UserRole.HR_MANAGER },
      );

      expect(reviewed.status).toBe(ApprovalStatus.APPROVED);
      expect(prismaMock.attendanceRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'u-emp',
            status: 'PRESENT',
            source: 'CORRECTION',
          }),
        }),
      );
      expect(notificationsMock.resolveActionableNotifications).toHaveBeenCalledWith(
        'AttendanceCorrectionRequest',
        'corr-1',
      );
      expect(notificationsMock.create).toHaveBeenCalled();
    });

    it('rejects overlapping leave requests and creates ON_LEAVE attendance on approval', async () => {
      prismaMock.leaveRequest.findFirst.mockResolvedValue({
        id: 'lv-existing',
        requestNo: 'LV-2026-001',
        status: ApprovalStatus.APPROVED,
      });

      await expect(
        service.applyLeave(
          {
            leaveType: LeaveType.ANNUAL,
            startDate: '2026-12-10',
            endDate: '2026-12-12',
            reason: 'Family holiday',
          },
          'u-emp',
        ),
      ).rejects.toThrow(ConflictException);

      // Now test leave approval syncs 2 days of ON_LEAVE records
      prismaMock.leaveRequest.findUnique.mockResolvedValue({
        id: 'lv-2',
        requestNo: 'LV-2026-002',
        userId: 'u-emp',
        leaveType: LeaveType.ANNUAL,
        startDate: new Date('2026-12-15T00:00:00.000Z'),
        endDate: new Date('2026-12-16T00:00:00.000Z'),
        daysRequested: 2,
        status: ApprovalStatus.PENDING,
      });
      prismaMock.leaveRequest.update.mockResolvedValue({
        id: 'lv-2',
        requestNo: 'LV-2026-002',
        userId: 'u-emp',
        leaveType: LeaveType.ANNUAL,
        daysRequested: 2,
        status: ApprovalStatus.APPROVED,
        users_leave_requests_userIdTousers: {
          id: 'u-emp',
          name: 'Abebe',
          employeeId: 'EMP-002',
          department: 'Roasting',
        },
        users_leave_requests_approvedByIdTousers: { id: 'u-hr', name: 'HR Admin' },
      });
      prismaMock.attendanceRecord.findFirst.mockResolvedValue(null);
      prismaMock.attendanceRecord.create.mockResolvedValue({ id: 'att-lv' });

      const approved = await service.approveLeave('lv-2', { approved: true }, 'u-hr');
      expect(approved.status).toBe(ApprovalStatus.APPROVED);
      expect(prismaMock.attendanceRecord.create).toHaveBeenCalledTimes(2);
    });

    it('scopes attendance queries for non-HR staff strictly to their own userId', async () => {
      prismaMock.attendanceRecord.findMany.mockResolvedValue([]);
      prismaMock.attendanceRecord.count.mockResolvedValue(0);

      await service.getAttendance(
        { userId: 'someone-else', page: 1, limit: 20 },
        { id: 'driver-1', role: UserRole.DELIVERY_DRIVER },
      );

      expect(prismaMock.attendanceRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'driver-1' }),
        }),
      );
    });
  });
});
