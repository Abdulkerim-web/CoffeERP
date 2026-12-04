import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import Modal, { SubmitBtn } from '../components/Modal';
import TimeClockCard from '../components/hr/TimeClockCard';
import TodayRosterTab from '../components/hr/TodayRosterTab';
import AttendanceCalendarTab, { CalendarRowData } from '../components/hr/AttendanceCalendarTab';
import AttendanceAnalyticsTab, { AnalyticsPayload } from '../components/hr/AttendanceAnalyticsTab';
import ShiftsAndCorrectionsTab from '../components/hr/ShiftsAndCorrectionsTab';
import LeavesTab from '../components/hr/LeavesTab';
import {
  AttendanceRecord,
  AttendanceUser,
  CorrectionRequestRow,
  HR_MANAGER_ROLE_SET,
  LeaveBalanceRow,
  RosterRow,
  ShiftItem,
  toTimeInputValue,
} from '../components/hr/hrTypes';

const LEAVE_TYPES = ['ANNUAL', 'SICK', 'MATERNITY', 'PATERNITY', 'UNPAID', 'OTHER'];
const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'REMOTE', 'HALF_DAY', 'ON_LEAVE', 'ABSENT', 'HOLIDAY'];
const WORK_MODES = ['ONSITE', 'REMOTE', 'FIELD', 'HYBRID'];

type HrTab = 'clock' | 'calendar' | 'analytics' | 'shifts' | 'leaves';

export default function HrPage() {
  const user = useAuthStore((s) => s.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const isManager = Boolean(user?.role && HR_MANAGER_ROLE_SET.has(user.role));
  const isReadAll = isManager || user?.role === 'ACCOUNTANT';

  const initialTab = (searchParams.get('tab') as HrTab) || 'clock';
  const [activeTab, setActiveTab] = useState<HrTab>(initialTab);

  const [summary, setSummary] = useState<any>(null);
  const [myStatus, setMyStatus] = useState<any>(null);
  const [clockBusy, setClockBusy] = useState(false);

  const [rosterDate, setRosterDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);

  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getUTCMonth() + 1);
  const [calYear, setCalYear] = useState(now.getUTCFullYear());
  const [calDaysInMonth, setCalDaysInMonth] = useState(31);
  const [calRows, setCalRows] = useState<CalendarRowData[]>([]);

  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [logs, setLogs] = useState<AttendanceRecord[]>([]);
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRequestRow[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Modals
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [savingLeave, setSavingLeave] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'ANNUAL',
    startDate: '',
    endDate: '',
    reason: '',
  });

  const [markModalOpen, setMarkModalOpen] = useState(false);
  const [savingMark, setSavingMark] = useState(false);
  const [markForm, setMarkForm] = useState({
    recordId: '' as string,
    userId: '',
    employeeName: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'PRESENT',
    workMode: 'ONSITE',
    checkIn: '08:00',
    checkOut: '17:00',
    totalBreakMinutes: 60,
    shiftId: '',
    notes: '',
  });

  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [correctionForm, setCorrectionForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    requestedStatus: 'PRESENT',
    requestedWorkMode: 'ONSITE',
    requestedCheckIn: '08:00',
    requestedCheckOut: '17:00',
    reason: '',
  });

  function showToast(text: string, tone: 'ok' | 'err' = 'ok') {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3500);
  }

  function selectTab(tab: HrTab) {
    setActiveTab(tab);
    setSearchParams(tab === 'clock' ? {} : { tab });
  }

  useEffect(() => {
    loadAll();
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (isReadAll && user?.id) {
      loadRoster(rosterDate);
    }
  }, [rosterDate, isReadAll, user?.id]);

  useEffect(() => {
    if (isReadAll && user?.id) {
      loadCalendar(calMonth, calYear);
    }
  }, [calMonth, calYear, isReadAll, user?.id]);

  async function loadAll() {
    if (!user?.id) return;
    setLoading(true);
    try {
      const baseRequests: Promise<any>[] = [
        api.get('/hr/summary'),
        api.get('/hr/attendance/me/status'),
        api.get('/hr/attendance', { params: { limit: 100 } }),
        api.get('/hr/shifts'),
        api.get('/hr/corrections', { params: { limit: 50 } }),
        api.get('/hr/leaves', { params: { limit: 50 } }),
        api.get('/hr/leaves/balances'),
      ];

      if (isReadAll) {
        baseRequests.push(api.get('/hr/attendance/today', { params: { date: rosterDate } }));
        baseRequests.push(
          api.get('/hr/attendance/calendar', { params: { month: calMonth, year: calYear } }),
        );
        baseRequests.push(api.get('/hr/attendance/analytics', { params: { days: 14 } }));
      }

      const results = await Promise.all(baseRequests);
      setSummary(results[0].data?.data ?? null);
      setMyStatus(results[1].data?.data ?? null);
      setLogs(Array.isArray(results[2].data?.data) ? results[2].data.data : []);
      setShifts(Array.isArray(results[3].data?.data) ? results[3].data.data : []);
      setCorrections(Array.isArray(results[4].data?.data) ? results[4].data.data : []);
      setLeaves(Array.isArray(results[5].data?.data) ? results[5].data.data : []);
      setBalances(Array.isArray(results[6].data?.data) ? results[6].data.data : []);

      if (isReadAll) {
        const rData = results[7]?.data?.data;
        setRoster(Array.isArray(rData?.roster) ? rData.roster : []);
        setDepartments(Array.isArray(rData?.departments) ? rData.departments : []);

        const cData = results[8]?.data?.data;
        setCalDaysInMonth(cData?.daysInMonth ?? 31);
        setCalRows(Array.isArray(cData?.rows) ? cData.rows : []);

        setAnalytics(results[9]?.data?.data ?? null);
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to load HR & Attendance data', 'err');
    } finally {
      setLoading(false);
    }
  }

  async function loadRoster(date: string) {
    try {
      const r = await api.get('/hr/attendance/today', { params: { date } });
      setRoster(Array.isArray(r.data?.data?.roster) ? r.data.data.roster : []);
      setDepartments(Array.isArray(r.data?.data?.departments) ? r.data.data.departments : []);
    } catch {}
  }

  async function loadCalendar(month: number, year: number) {
    try {
      const r = await api.get('/hr/attendance/calendar', { params: { month, year } });
      setCalDaysInMonth(r.data?.data?.daysInMonth ?? 31);
      setCalRows(Array.isArray(r.data?.data?.rows) ? r.data.data.rows : []);
    } catch {}
  }

  // ── Clock Actions ──────────────────────────────────────────────────────────

  async function handleClockIn(payload: { workMode: string; locationLabel: string; notes: string }) {
    setClockBusy(true);
    try {
      await api.post('/hr/attendance/clock-in', payload);
      showToast('✅ Clocked in successfully!');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Clock-in failed', 'err');
    } finally {
      setClockBusy(false);
    }
  }

  async function handleClockOut(notes: string) {
    setClockBusy(true);
    try {
      await api.post('/hr/attendance/clock-out', { notes: notes || undefined });
      showToast('✅ Shift completed & clocked out!');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Clock-out failed', 'err');
    } finally {
      setClockBusy(false);
    }
  }

  async function handleStartBreak() {
    setClockBusy(true);
    try {
      await api.post('/hr/attendance/break/start', {});
      showToast('☕ Break started');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Could not start break', 'err');
    } finally {
      setClockBusy(false);
    }
  }

  async function handleEndBreak() {
    setClockBusy(true);
    try {
      await api.post('/hr/attendance/break/end', {});
      showToast('▶ Break ended, shift resumed');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Could not end break', 'err');
    } finally {
      setClockBusy(false);
    }
  }

  // ── HR Roster & Manual Marks ───────────────────────────────────────────────

  async function handleQuickMark(
    userId: string,
    status: string,
    checkIn?: string,
    checkOut?: string,
  ) {
    try {
      await api.post('/hr/attendance/mark', {
        userId,
        date: rosterDate,
        status,
        ...(checkIn ? { checkIn } : {}),
        ...(checkOut ? { checkOut } : {}),
      });
      showToast(`✅ Updated attendance (${status})`);
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to mark attendance', 'err');
    }
  }

  async function handleBulkMark(userIds: string[], status: string) {
    try {
      const nowTime = new Date().toTimeString().slice(0, 5);
      await api.post('/hr/attendance/bulk-mark', {
        userIds,
        date: rosterDate,
        status,
        ...(status === 'PRESENT' || status === 'REMOTE' ? { checkIn: nowTime } : {}),
      });
      showToast(`✅ Marked ${userIds.length} employee(s) as ${status}`);
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Bulk mark failed', 'err');
    }
  }

  function openMarkModal(params: {
    user?: AttendanceUser;
    date?: string;
    record?: Partial<AttendanceRecord> | null;
  }) {
    const rec = params.record;
    const emp = params.user ?? rec?.users;
    setMarkForm({
      recordId: rec?.id || '',
      userId: emp?.id || roster[0]?.user.id || '',
      employeeName: emp?.name || '',
      date:
        params.date ||
        (rec?.date ? new Date(rec.date).toISOString().slice(0, 10) : rosterDate),
      status: rec?.status || 'PRESENT',
      workMode: rec?.workMode || 'ONSITE',
      checkIn: toTimeInputValue(rec?.checkIn) || '08:00',
      checkOut: toTimeInputValue(rec?.checkOut) || '',
      totalBreakMinutes: rec?.totalBreakMinutes ?? 60,
      shiftId: rec?.shiftId || emp?.shiftId || '',
      notes: rec?.notes || '',
    });
    setMarkModalOpen(true);
  }

  async function submitMarkModal(e: React.FormEvent) {
    e.preventDefault();
    setSavingMark(true);
    try {
      const payload = {
        userId: markForm.userId,
        date: markForm.date,
        status: markForm.status,
        workMode: markForm.workMode,
        checkIn: markForm.checkIn || undefined,
        checkOut: markForm.checkOut || undefined,
        totalBreakMinutes: Number(markForm.totalBreakMinutes) || 0,
        shiftId: markForm.shiftId || undefined,
        notes: markForm.notes || undefined,
      };
      if (markForm.recordId) {
        const { userId: _u, date: _d, ...updatePayload } = payload;
        await api.put(`/hr/attendance/${markForm.recordId}`, updatePayload);
        showToast('✅ Attendance record updated');
      } else {
        await api.post('/hr/attendance/mark', payload);
        showToast('✅ Attendance recorded');
      }
      setMarkModalOpen(false);
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to save attendance record', 'err');
    } finally {
      setSavingMark(false);
    }
  }

  async function handleDeleteLog(id: string) {
    if (!confirm('Delete this attendance record?')) return;
    try {
      await api.delete(`/hr/attendance/${id}`);
      showToast('🗑 Record deleted');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Delete failed', 'err');
    }
  }

  // ── Shifts & Corrections ───────────────────────────────────────────────────

  async function handleCreateShift(payload: any) {
    try {
      await api.post('/hr/shifts', payload);
      showToast('✅ Work shift created');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to create shift', 'err');
    }
  }

  async function handleAssignShift(shiftId: string, userIds: string[]) {
    try {
      await api.post(`/hr/shifts/${shiftId}/assign`, { userIds });
      showToast(`✅ Assigned ${userIds.length} employee(s) to shift`);
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Shift assignment failed', 'err');
    }
  }

  async function submitCorrection(e: React.FormEvent) {
    e.preventDefault();
    setSavingCorrection(true);
    try {
      await api.post('/hr/corrections', {
        date: correctionForm.date,
        requestedStatus: correctionForm.requestedStatus,
        requestedWorkMode: correctionForm.requestedWorkMode,
        requestedCheckIn: correctionForm.requestedCheckIn || undefined,
        requestedCheckOut: correctionForm.requestedCheckOut || undefined,
        reason: correctionForm.reason,
      });
      setCorrectionModalOpen(false);
      setCorrectionForm({
        date: new Date().toISOString().slice(0, 10),
        requestedStatus: 'PRESENT',
        requestedWorkMode: 'ONSITE',
        requestedCheckIn: '08:00',
        requestedCheckOut: '17:00',
        reason: '',
      });
      showToast('✅ Correction request submitted for HR review');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to submit correction', 'err');
    } finally {
      setSavingCorrection(false);
    }
  }

  async function handleReviewCorrection(id: string, approved: boolean, reviewNotes: string) {
    try {
      await api.put(`/hr/corrections/${id}/review`, { approved, reviewNotes });
      showToast(approved ? '✅ Correction approved & applied' : '❌ Correction rejected');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to review correction', 'err');
    }
  }

  // ── Leave Actions ──────────────────────────────────────────────────────────

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setSavingLeave(true);
    try {
      await api.post('/hr/leaves', {
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        reason: leaveForm.reason,
      });
      setLeaveModalOpen(false);
      setLeaveForm({ leaveType: 'ANNUAL', startDate: '', endDate: '', reason: '' });
      showToast('✅ Leave request submitted');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to submit leave request', 'err');
    } finally {
      setSavingLeave(false);
    }
  }

  async function handleApproveLeave(id: string, approved: boolean) {
    try {
      const reason = approved
        ? 'Approved by manager'
        : prompt('Rejection reason (optional):') || 'Rejected by manager';
      await api.put(`/hr/leaves/${id}/approve`, {
        approved,
        ...(approved ? { reason } : { rejectionReason: reason }),
      });
      showToast(approved ? '✅ Leave approved & synced to calendar' : '❌ Leave rejected');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to update leave', 'err');
    }
  }

  const daysRequestedPreview =
    leaveForm.startDate && leaveForm.endDate
      ? Math.max(
          0,
          Math.ceil(
            (new Date(leaveForm.endDate).getTime() - new Date(leaveForm.startDate).getTime()) /
              86400000,
          ) + 1,
        )
      : 0;

  const employees = roster.map((r) => r.user);

  const tabs: Array<{ id: HrTab; label: string; icon: string; badge?: number }> = [
    { id: 'clock', label: isReadAll ? 'Time Clock & Live Roster' : 'My Time Clock', icon: '⏱️' },
    ...(isReadAll
      ? [
          { id: 'calendar' as HrTab, label: 'Monthly Calendar', icon: '🗓️' },
        ]
      : []),
    { id: 'analytics', label: isReadAll ? 'Logs & Analytics' : 'My Time Logs', icon: '📊' },
    {
      id: 'shifts',
      label: 'Shifts & Corrections',
      icon: '🛠',
      badge: summary?.pendingCorrections || undefined,
    },
    {
      id: 'leaves',
      label: 'Leave Management',
      icon: '🏖️',
      badge: summary?.pendingLeaves || undefined,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 1200,
            padding: '10px 18px',
            borderRadius: 10,
            fontWeight: 700,
            fontSize: 13,
            background: toast.tone === 'ok' ? '#065f46' : '#881337',
            color: '#fff',
            border: `1px solid ${toast.tone === 'ok' ? '#10b981' : '#f43f5e'}`,
            boxShadow: '0 8px 30px rgba(0,0,0,0.45)',
          }}
        >
          {toast.text}
        </div>
      )}

      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            🕒 Smart Attendance & HR Workspace
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
            {summary?.totalEmployees || 0} active staff ·{' '}
            {summary?.currentlyClockedIn || 0} clocked in now ·{' '}
            {summary?.attendanceRateToday || 0}% today attendance
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {isManager && (
            <button
              type="button"
              onClick={() => openMarkModal({})}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: '1px solid rgba(16,185,129,0.4)',
                background: 'rgba(16,185,129,0.14)',
                color: '#10b981',
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              + Mark Attendance
            </button>
          )}
          <button
            type="button"
            onClick={() => setCorrectionModalOpen(true)}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid rgba(99,102,241,0.4)',
              background: 'rgba(99,102,241,0.12)',
              color: '#818cf8',
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            🛠 Request Correction
          </button>
          <button
            type="button"
            onClick={() => setLeaveModalOpen(true)}
            style={{
              padding: '8px 18px',
              background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
              borderRadius: 8,
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            + Apply Leave
          </button>
        </div>
      </div>

      {/* KPI Ribbon */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 10,
        }}
      >
        {[
          ['Present Today', summary?.presentToday ?? 0, '✅', '#10b981', `${summary?.attendanceRateToday ?? 0}% rate`],
          ['Live Clocked In', summary?.currentlyClockedIn ?? 0, '⏱️', '#06b6d4', `${summary?.onBreakNow ?? 0} on break`],
          ['Late Arrivals', summary?.lateToday ?? 0, '⏰', '#f59e0b', `${summary?.punctualityRateToday ?? 100}% on time`],
          ['On Leave Today', summary?.activeLeaves ?? 0, '🏖️', '#6366f1', `${summary?.pendingLeaves ?? 0} pending`],
          ['Pending Fixes', summary?.pendingCorrections ?? 0, '🛠', '#f43f5e', 'punch requests'],
          ['Avg Shift Hours', `${summary?.avgWorkedHoursToday ?? 0}h`, '📈', '#8b5cf6', `${summary?.shiftsCount ?? 0} active shifts`],
        ].map(([label, val, icon, color, sub]) => (
          <div
            key={label as string}
            className="card"
            style={{
              padding: '0.85rem 1rem',
              borderTop: `3px solid ${color}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
                {label}
              </span>
              <span style={{ fontSize: 16 }}>{icon}</span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 900, color: 'var(--text-primary)' }}>{val}</div>
            <div style={{ fontSize: 11, color: color as string, fontWeight: 600 }}>{sub}</div>
          </div>
        ))}
      </div>

      {/* Personal Live Time Clock Terminal */}
      <TimeClockCard
        status={myStatus}
        busy={clockBusy}
        onClockIn={handleClockIn}
        onClockOut={handleClockOut}
        onStartBreak={handleStartBreak}
        onEndBreak={handleEndBreak}
        onRequestCorrection={() => setCorrectionModalOpen(true)}
      />

      {/* Modern Navigation Tabs */}
      <div
        role="tablist"
        aria-label="HR and Attendance views"
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: 10,
        }}
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => selectTab(t.id)}
              style={{
                padding: '8px 15px',
                borderRadius: 9,
                fontSize: 13,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                background: active ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'rgba(255,255,255,0.04)',
                color: active ? '#fff' : 'var(--text-secondary)',
                border: active ? '1px solid transparent' : '1px solid rgba(255,255,255,0.07)',
              }}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
              {t.badge ? (
                <span
                  style={{
                    padding: '1px 7px',
                    borderRadius: 99,
                    fontSize: 10,
                    fontWeight: 800,
                    background: active ? 'rgba(255,255,255,0.24)' : 'rgba(244,63,94,0.22)',
                    color: active ? '#fff' : '#f43f5e',
                  }}
                >
                  {t.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'clock' && isReadAll && (
        <TodayRosterTab
          rosterDate={rosterDate}
          onRosterDateChange={setRosterDate}
          roster={roster}
          departments={departments}
          loading={loading}
          onQuickMark={handleQuickMark}
          onBulkMark={handleBulkMark}
          onEditRecord={(row) =>
            openMarkModal({ user: row.user, date: rosterDate, record: row.record })
          }
        />
      )}

      {activeTab === 'clock' && !isReadAll && (
        <AttendanceAnalyticsTab analytics={null} logs={logs} isManager={false} />
      )}

      {activeTab === 'calendar' && isReadAll && (
        <AttendanceCalendarTab
          month={calMonth}
          year={calYear}
          daysInMonth={calDaysInMonth}
          rows={calRows}
          loading={loading}
          canEdit={isManager}
          onMonthChange={(m, y) => {
            setCalMonth(m);
            setCalYear(y);
          }}
          onCellClick={(emp, day, cell) => {
            const iso = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            openMarkModal({
              user: emp,
              date: iso,
              record: cell ? { ...cell, date: iso, users: emp } : null,
            });
          }}
        />
      )}

      {activeTab === 'analytics' && (
        <AttendanceAnalyticsTab
          analytics={analytics}
          logs={logs}
          isManager={isManager}
          onEditLog={(rec) => openMarkModal({ user: rec.users, record: rec })}
          onDeleteLog={handleDeleteLog}
        />
      )}

      {activeTab === 'shifts' && (
        <ShiftsAndCorrectionsTab
          shifts={shifts}
          corrections={corrections}
          employees={employees}
          isManager={isManager}
          onCreateShift={handleCreateShift}
          onAssignShift={handleAssignShift}
          onReviewCorrection={handleReviewCorrection}
          onOpenCorrectionModal={() => setCorrectionModalOpen(true)}
        />
      )}

      {activeTab === 'leaves' && (
        <LeavesTab
          leaves={leaves}
          balances={balances}
          currentUserId={user?.id}
          isManager={isManager}
          loading={loading}
          onOpenApplyModal={() => setLeaveModalOpen(true)}
          onApproveLeave={handleApproveLeave}
        />
      )}

      {/* Modal 1: Apply Leave */}
      <Modal
        open={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        title="Apply for Leave"
        icon="🏖️"
        width={500}
      >
        <form onSubmit={submitLeave}>
          <div className="modal-field">
            <label className="modal-label">Leave Type *</label>
            <select
              className="modal-input modal-select"
              value={leaveForm.leaveType}
              onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))}
            >
              {LEAVE_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Start Date *</label>
              <input
                className="modal-input"
                type="date"
                required
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">End Date *</label>
              <input
                className="modal-input"
                type="date"
                required
                value={leaveForm.endDate}
                min={leaveForm.startDate}
                onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))}
              />
            </div>
          </div>
          {daysRequestedPreview > 0 && (
            <div
              style={{
                padding: '10px 14px',
                background: 'rgba(99,102,241,.1)',
                borderRadius: 8,
                fontSize: 13,
                color: '#818cf8',
                fontWeight: 700,
                marginBottom: 12,
              }}
            >
              📅 Duration: {daysRequestedPreview} day{daysRequestedPreview !== 1 ? 's' : ''}
            </div>
          )}
          <div className="modal-field">
            <label className="modal-label">Reason *</label>
            <textarea
              className="modal-input"
              required
              minLength={3}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))}
              rows={3}
              style={{ resize: 'vertical' }}
              placeholder="Please describe the reason for leave..."
            />
          </div>
          <SubmitBtn
            loading={savingLeave}
            label="Submit Leave Request"
            onCancel={() => setLeaveModalOpen(false)}
          />
        </form>
      </Modal>

      {/* Modal 2: Mark / Edit Employee Attendance */}
      <Modal
        open={markModalOpen}
        onClose={() => setMarkModalOpen(false)}
        title={markForm.recordId ? 'Edit Attendance Record' : 'Mark Employee Attendance'}
        icon="📝"
        width={540}
      >
        <form onSubmit={submitMarkModal}>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Employee *</label>
              <select
                className="modal-input modal-select"
                required
                disabled={Boolean(markForm.recordId)}
                value={markForm.userId}
                onChange={(e) => setMarkForm((p) => ({ ...p, userId: e.target.value }))}
              >
                <option value="">Select employee...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.employeeId})
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Date *</label>
              <input
                type="date"
                className="modal-input"
                required
                disabled={Boolean(markForm.recordId)}
                value={markForm.date}
                onChange={(e) => setMarkForm((p) => ({ ...p, date: e.target.value }))}
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Status *</label>
              <select
                className="modal-input modal-select"
                value={markForm.status}
                onChange={(e) => setMarkForm((p) => ({ ...p, status: e.target.value }))}
              >
                {ATTENDANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Work Mode</label>
              <select
                className="modal-input modal-select"
                value={markForm.workMode}
                onChange={(e) => setMarkForm((p) => ({ ...p, workMode: e.target.value }))}
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Check In</label>
              <input
                type="time"
                className="modal-input"
                value={markForm.checkIn}
                onChange={(e) => setMarkForm((p) => ({ ...p, checkIn: e.target.value }))}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Check Out</label>
              <input
                type="time"
                className="modal-input"
                value={markForm.checkOut}
                onChange={(e) => setMarkForm((p) => ({ ...p, checkOut: e.target.value }))}
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Shift</label>
              <select
                className="modal-input modal-select"
                value={markForm.shiftId}
                onChange={(e) => setMarkForm((p) => ({ ...p, shiftId: e.target.value }))}
              >
                <option value="">Default Shift</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.startTime}–{s.endTime})
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Break Minutes</label>
              <input
                type="number"
                min={0}
                max={480}
                className="modal-input"
                value={markForm.totalBreakMinutes}
                onChange={(e) =>
                  setMarkForm((p) => ({ ...p, totalBreakMinutes: Number(e.target.value) }))
                }
              />
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Notes</label>
            <textarea
              className="modal-input"
              rows={2}
              value={markForm.notes}
              onChange={(e) => setMarkForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Optional HR remarks..."
            />
          </div>

          <SubmitBtn
            loading={savingMark}
            label={markForm.recordId ? 'Save Attendance Changes' : 'Save Attendance'}
            onCancel={() => setMarkModalOpen(false)}
          />
        </form>
      </Modal>

      {/* Modal 3: Missed Punch / Time Correction Request */}
      <Modal
        open={correctionModalOpen}
        onClose={() => setCorrectionModalOpen(false)}
        title="Request Attendance Correction"
        icon="🛠"
        width={500}
      >
        <form onSubmit={submitCorrection}>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Date *</label>
              <input
                type="date"
                className="modal-input"
                required
                max={new Date().toISOString().slice(0, 10)}
                value={correctionForm.date}
                onChange={(e) => setCorrectionForm((p) => ({ ...p, date: e.target.value }))}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Requested Status *</label>
              <select
                className="modal-input modal-select"
                value={correctionForm.requestedStatus}
                onChange={(e) =>
                  setCorrectionForm((p) => ({ ...p, requestedStatus: e.target.value }))
                }
              >
                {['PRESENT', 'REMOTE', 'LATE', 'HALF_DAY'].map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Check In Time</label>
              <input
                type="time"
                className="modal-input"
                value={correctionForm.requestedCheckIn}
                onChange={(e) =>
                  setCorrectionForm((p) => ({ ...p, requestedCheckIn: e.target.value }))
                }
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Check Out Time</label>
              <input
                type="time"
                className="modal-input"
                value={correctionForm.requestedCheckOut}
                onChange={(e) =>
                  setCorrectionForm((p) => ({ ...p, requestedCheckOut: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="modal-field">
            <label className="modal-label">Reason *</label>
            <textarea
              className="modal-input"
              required
              minLength={5}
              rows={3}
              value={correctionForm.reason}
              onChange={(e) => setCorrectionForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Explain missed punch, field assignment, or schedule adjustment..."
            />
          </div>
          <SubmitBtn
            loading={savingCorrection}
            label="Submit Correction Request"
            onCancel={() => setCorrectionModalOpen(false)}
          />
        </form>
      </Modal>
    </div>
  );
}
