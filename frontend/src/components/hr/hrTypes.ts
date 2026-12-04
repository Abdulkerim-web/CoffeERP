export interface ShiftItem {
  id: string;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  breakMinutes: number;
  workingDays?: number[];
  color: string;
  isDefault: boolean;
  isActive?: boolean;
  _count?: { users: number };
}

export interface AttendanceUser {
  id: string;
  name: string;
  employeeId: string;
  department: string;
  role: string;
  avatarColor?: string;
  shiftId?: string | null;
  shift?: ShiftItem | null;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  shiftId?: string | null;
  date: string;
  status: string;
  workMode: string;
  checkIn?: string | null;
  checkOut?: string | null;
  breakStart?: string | null;
  breakEnd?: string | null;
  totalBreakMinutes: number;
  workedMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  locationLabel?: string | null;
  source: string;
  notes?: string | null;
  users?: AttendanceUser;
  shift?: ShiftItem | null;
}

export interface RosterRow {
  user: AttendanceUser;
  record: AttendanceRecord | null;
  leave: { id: string; requestNo: string; leaveType: string } | null;
  effectiveStatus: string;
}

export interface LeaveBalanceRow {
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
}

export interface CorrectionRequestRow {
  id: string;
  requestNo: string;
  userId: string;
  date: string;
  requestedStatus: string;
  requestedWorkMode: string;
  requestedCheckIn?: string | null;
  requestedCheckOut?: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNotes?: string | null;
  createdAt: string;
  user?: AttendanceUser;
  reviewer?: { id: string; name: string } | null;
}

export const ATTENDANCE_STATUS_META: Record<
  string,
  { label: string; short: string; color: string; bg: string; border: string }
> = {
  PRESENT: { label: 'Present', short: 'P', color: '#10b981', bg: 'rgba(16,185,129,0.16)', border: 'rgba(16,185,129,0.4)' },
  LATE: { label: 'Late', short: 'L', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.4)' },
  REMOTE: { label: 'Remote', short: 'R', color: '#06b6d4', bg: 'rgba(6,182,212,0.16)', border: 'rgba(6,182,212,0.4)' },
  HALF_DAY: { label: 'Half Day', short: 'HD', color: '#a855f7', bg: 'rgba(168,85,247,0.16)', border: 'rgba(168,85,247,0.4)' },
  ON_LEAVE: { label: 'On Leave', short: 'LV', color: '#6366f1', bg: 'rgba(99,102,241,0.16)', border: 'rgba(99,102,241,0.4)' },
  ABSENT: { label: 'Absent', short: 'A', color: '#f43f5e', bg: 'rgba(244,63,94,0.16)', border: 'rgba(244,63,94,0.4)' },
  ON_BREAK: { label: 'On Break', short: 'BR', color: '#fb923c', bg: 'rgba(251,146,60,0.16)', border: 'rgba(251,146,60,0.4)' },
  NOT_CHECKED_IN: { label: 'Not Checked In', short: '—', color: '#94a3b8', bg: 'rgba(148,163,184,0.10)', border: 'rgba(148,163,184,0.25)' },
  HOLIDAY: { label: 'Holiday', short: 'H', color: '#3b82f6', bg: 'rgba(59,130,246,0.16)', border: 'rgba(59,130,246,0.4)' },
};

export const HR_MANAGER_ROLE_SET = new Set([
  'GENERAL_MANAGER',
  'OPERATIONS_MANAGER',
  'HR_MANAGER',
]);

export function formatTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDurationMinutes(minutes?: number | null): string {
  const mins = Math.max(0, Math.round(minutes ?? 0));
  if (mins === 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function toTimeInputValue(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function exportAttendanceCsv(records: AttendanceRecord[], filename = 'attendance-logs.csv') {
  const headers = [
    'Date',
    'Employee ID',
    'Employee Name',
    'Department',
    'Shift',
    'Status',
    'Work Mode',
    'Check In',
    'Check Out',
    'Break (min)',
    'Worked (hrs)',
    'Overtime (min)',
    'Late (min)',
    'Location',
    'Source',
    'Notes',
  ];

  const escapeCell = (val: unknown) => {
    const s = String(val ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };

  const rows = records.map((r) => [
    r.date ? new Date(r.date).toISOString().slice(0, 10) : '',
    r.users?.employeeId || '',
    r.users?.name || '',
    r.users?.department || '',
    r.shift?.name || 'Standard',
    r.status,
    r.workMode,
    formatTimeShort(r.checkIn),
    formatTimeShort(r.checkOut),
    r.totalBreakMinutes ?? 0,
    ((r.workedMinutes ?? 0) / 60).toFixed(2),
    r.overtimeMinutes ?? 0,
    r.lateMinutes ?? 0,
    r.locationLabel || '',
    r.source || '',
    r.notes || '',
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}


