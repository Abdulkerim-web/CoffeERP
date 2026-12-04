import { useState } from 'react';
import {
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  RosterRow,
  formatDurationMinutes,
  formatTimeShort,
} from './hrTypes';

const th = {
  padding: '0.7rem 0.9rem',
  textAlign: 'left' as const,
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.08em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap' as const,
};
const td = {
  padding: '0.72rem 0.9rem',
  fontSize: '0.82rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

interface TodayRosterTabProps {
  rosterDate: string;
  onRosterDateChange: (date: string) => void;
  roster: RosterRow[];
  departments: string[];
  loading: boolean;
  onQuickMark: (userId: string, status: string, checkIn?: string, checkOut?: string) => Promise<void>;
  onBulkMark: (userIds: string[], status: string) => Promise<void>;
  onEditRecord: (row: RosterRow) => void;
}

export default function TodayRosterTab({
  rosterDate,
  onRosterDateChange,
  roster,
  departments,
  loading,
  onQuickMark,
  onBulkMark,
  onEditRecord,
}: TodayRosterTabProps) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState('PRESENT');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = roster.filter((row) => {
    if (deptFilter !== 'ALL' && row.user.department !== deptFilter) return false;
    if (statusFilter !== 'ALL' && row.effectiveStatus !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (
        !row.user.name.toLowerCase().includes(q) &&
        !row.user.employeeId.toLowerCase().includes(q) &&
        !row.user.department.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const unmarkedIds = filtered
    .filter((r) => r.effectiveStatus === 'NOT_CHECKED_IN')
    .map((r) => r.user.id);

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleAllVisible() {
    if (selectedIds.length === filtered.length && filtered.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((r) => r.user.id));
    }
  }

  async function quickAction(userId: string, status: string, rec?: AttendanceRecord | null) {
    setBusyId(userId);
    try {
      const nowTime = new Date().toTimeString().slice(0, 5);
      if (status === 'CLOCK_OUT_NOW' && rec) {
        await onQuickMark(userId, rec.status, undefined, nowTime);
      } else {
        await onQuickMark(
          userId,
          status,
          status === 'PRESENT' || status === 'LATE' || status === 'REMOTE'
            ? rec?.checkIn
              ? undefined
              : nowTime
            : undefined,
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  const filterChips = [
    ['ALL', 'All Staff'],
    ['PRESENT', 'Present'],
    ['LATE', 'Late'],
    ['REMOTE', 'Remote'],
    ['ON_BREAK', 'On Break'],
    ['ON_LEAVE', 'On Leave'],
    ['ABSENT', 'Absent'],
    ['NOT_CHECKED_IN', 'Unmarked'],
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Toolbar */}
      <div
        className="card"
        style={{
          padding: '0.9rem 1rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <input
            type="date"
            className="modal-input"
            value={rosterDate}
            onChange={(e) => onRosterDateChange(e.target.value)}
            aria-label="Roster date"
            style={{ width: 150, padding: '6px 10px', fontSize: 12 }}
          />
          <select
            className="modal-input modal-select"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            style={{ width: 165, padding: '6px 10px', fontSize: 12 }}
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            className="modal-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or EMP ID..."
            aria-label="Search roster"
            style={{ width: 200, padding: '6px 10px', fontSize: 12 }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {selectedIds.length > 0 ? (
            <>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#818cf8' }}>
                {selectedIds.length} selected
              </span>
              <select
                className="modal-input modal-select"
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value)}
                aria-label="Bulk status"
                style={{ width: 130, padding: '6px 10px', fontSize: 12 }}
              >
                <option value="PRESENT">Present</option>
                <option value="REMOTE">Remote</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ABSENT">Absent</option>
              </select>
              <button
                type="button"
                onClick={async () => {
                  await onBulkMark(selectedIds, bulkStatus);
                  setSelectedIds([]);
                }}
                style={{
                  padding: '6px 14px',
                  borderRadius: 8,
                  background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                ✓ Apply to Selected
              </button>
            </>
          ) : (
            unmarkedIds.length > 0 && (
              <button
                type="button"
                onClick={() => onBulkMark(unmarkedIds, 'PRESENT')}
                style={{
                  padding: '6px 14px',
                  borderRadius: 8,
                  border: '1px solid rgba(16,185,129,0.4)',
                  background: 'rgba(16,185,129,0.14)',
                  color: '#10b981',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                ✅ Mark {unmarkedIds.length} Unmarked Present
              </button>
            )
          )}
        </div>
      </div>

      {/* Status filter pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {filterChips.map(([key, label]) => {
          const count =
            key === 'ALL'
              ? roster.length
              : roster.filter((r) => r.effectiveStatus === key).length;
          const active = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              style={{
                padding: '5px 12px',
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 700,
                border: active
                  ? '1px solid #6366f1'
                  : '1px solid rgba(255,255,255,0.08)',
                background: active ? 'rgba(99,102,241,0.2)' : 'rgba(255,255,255,0.03)',
                color: active ? '#fff' : 'var(--text-secondary)',
              }}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      {/* Roster Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading live roster...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No employees match the current filter.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ ...th, width: 36 }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filtered.length && filtered.length > 0}
                      onChange={toggleAllVisible}
                      aria-label="Select all visible employees"
                    />
                  </th>
                  {['Employee', 'Department / Shift', 'Status', 'Mode', 'Check In', 'Check Out', 'Worked / Late', 'Quick Roll-Call'].map(
                    (h) => (
                      <th key={h} style={th}>
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const rec = row.record;
                  const meta =
                    ATTENDANCE_STATUS_META[row.effectiveStatus] ??
                    ATTENDANCE_STATUS_META.NOT_CHECKED_IN;
                  const shift = rec?.shift ?? row.user.shift;
                  const isBusy = busyId === row.user.id;

                  return (
                    <tr
                      key={row.user.id}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.025)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <td style={td}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.user.id)}
                          onChange={() => toggleSelect(row.user.id)}
                          aria-label={`Select ${row.user.name}`}
                        />
                      </td>
                      <td style={td}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          {row.user.name}
                        </div>
                        <div style={{ fontSize: 11, color: '#818cf8', fontWeight: 600 }}>
                          {row.user.employeeId} · {row.user.role.replace(/_/g, ' ')}
                        </div>
                      </td>
                      <td style={td}>
                        <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                          {row.user.department}
                        </div>
                        {shift && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            🕒 {shift.name} ({shift.startTime}–{shift.endTime})
                          </div>
                        )}
                      </td>
                      <td style={td}>
                        <span
                          style={{
                            padding: '3px 9px',
                            borderRadius: 99,
                            fontSize: 10,
                            fontWeight: 800,
                            background: meta.bg,
                            color: meta.color,
                            border: `1px solid ${meta.border}`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td style={{ ...td, fontSize: 11 }}>
                        {rec?.workMode || (row.leave ? 'LEAVE' : '—')}
                      </td>
                      <td style={{ ...td, fontWeight: 700, color: '#10b981' }}>
                        {formatTimeShort(rec?.checkIn)}
                      </td>
                      <td style={{ ...td, fontWeight: 700, color: '#6366f1' }}>
                        {formatTimeShort(rec?.checkOut)}
                      </td>
                      <td style={td}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          {rec?.workedMinutes ? formatDurationMinutes(rec.workedMinutes) : '—'}
                        </div>
                        {(rec?.lateMinutes ?? 0) > 0 && (
                          <div style={{ fontSize: 10, color: '#f59e0b', fontWeight: 700 }}>
                            +{rec?.lateMinutes}m late
                          </div>
                        )}
                        {(rec?.overtimeMinutes ?? 0) > 0 && (
                          <div style={{ fontSize: 10, color: '#06b6d4', fontWeight: 700 }}>
                            +{rec?.overtimeMinutes}m OT
                          </div>
                        )}
                      </td>
                      <td style={td}>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => quickAction(row.user.id, 'PRESENT', rec)}
                            title="Mark Present"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 10,
                              fontWeight: 700,
                              border: '1px solid rgba(16,185,129,0.45)',
                              background: 'rgba(16,185,129,0.12)',
                              color: '#10b981',
                            }}
                          >
                            P
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => quickAction(row.user.id, 'LATE', rec)}
                            title="Mark Late"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 10,
                              fontWeight: 700,
                              border: '1px solid rgba(245,158,11,0.45)',
                              background: 'rgba(245,158,11,0.12)',
                              color: '#f59e0b',
                            }}
                          >
                            L
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => quickAction(row.user.id, 'REMOTE', rec)}
                            title="Mark Remote"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 10,
                              fontWeight: 700,
                              border: '1px solid rgba(6,182,212,0.45)',
                              background: 'rgba(6,182,212,0.12)',
                              color: '#06b6d4',
                            }}
                          >
                            R
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => quickAction(row.user.id, 'ABSENT', rec)}
                            title="Mark Absent"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 10,
                              fontWeight: 700,
                              border: '1px solid rgba(244,63,94,0.45)',
                              background: 'rgba(244,63,94,0.12)',
                              color: '#f43f5e',
                            }}
                          >
                            A
                          </button>
                          {rec?.checkIn && !rec?.checkOut && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => quickAction(row.user.id, 'CLOCK_OUT_NOW', rec)}
                              title="Clock Out Now"
                              style={{
                                padding: '4px 8px',
                                borderRadius: 6,
                                fontSize: 10,
                                fontWeight: 700,
                                border: '1px solid rgba(99,102,241,0.45)',
                                background: 'rgba(99,102,241,0.14)',
                                color: '#818cf8',
                              }}
                            >
                              Out
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditRecord(row)}
                            title="Detailed Edit"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 10,
                              fontWeight: 700,
                              border: '1px solid rgba(255,255,255,0.14)',
                              background: 'rgba(255,255,255,0.04)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            ✏️
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

