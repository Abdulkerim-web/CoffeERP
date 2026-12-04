import { ATTENDANCE_STATUS_META, AttendanceUser, formatTimeShort } from './hrTypes';

export interface CalendarCellData {
  id?: string;
  status: string;
  workMode?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  workedMinutes?: number;
  lateMinutes?: number;
  overtimeMinutes?: number;
  notes?: string | null;
}

export interface CalendarRowData {
  user: AttendanceUser;
  days: Record<number, CalendarCellData>;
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
}

interface AttendanceCalendarTabProps {
  month: number;
  year: number;
  daysInMonth: number;
  rows: CalendarRowData[];
  loading: boolean;
  canEdit: boolean;
  onMonthChange: (month: number, year: number) => void;
  onCellClick: (user: AttendanceUser, day: number, existing?: CalendarCellData) => void;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export default function AttendanceCalendarTab({
  month,
  year,
  daysInMonth,
  rows,
  loading,
  canEdit,
  onMonthChange,
  onCellClick,
}: AttendanceCalendarTabProps) {
  const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  function prevMonth() {
    if (month === 1) onMonthChange(12, year - 1);
    else onMonthChange(month - 1, year);
  }

  function nextMonth() {
    if (month === 12) onMonthChange(1, year + 1);
    else onMonthChange(month + 1, year);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Header & Legend */}
      <div
        className="card"
        style={{
          padding: '0.9rem 1.1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.06)',
              color: 'var(--text-primary)',
              fontWeight: 800,
            }}
          >
            ◀
          </button>
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', minWidth: 150, textAlign: 'center' }}>
            {MONTHS[month - 1]} {year}
          </div>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.06)',
              color: 'var(--text-primary)',
              fontWeight: 800,
            }}
          >
            ▶
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['PRESENT', 'LATE', 'REMOTE', 'HALF_DAY', 'ON_LEAVE', 'ABSENT'] as const).map((k) => {
            const m = ATTENDANCE_STATUS_META[k];
            return (
              <span
                key={k}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 8px',
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  background: m.bg,
                  color: m.color,
                  border: `1px solid ${m.border}`,
                }}
              >
                <strong>{m.short}</strong> {m.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Heatmap Matrix */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading monthly attendance matrix...
            </div>
          ) : rows.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No attendance matrix data found.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 960 }}>
              <thead>
                <tr>
                  <th
                    style={{
                      padding: '0.65rem 0.9rem',
                      textAlign: 'left',
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      borderBottom: '1px solid var(--border-subtle)',
                      position: 'sticky',
                      left: 0,
                      background: 'var(--bg-card)',
                      zIndex: 2,
                      minWidth: 180,
                    }}
                  >
                    EMPLOYEE
                  </th>
                  {dayNumbers.map((d) => {
                    const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
                    const isSunday = dow === 0;
                    return (
                      <th
                        key={d}
                        style={{
                          padding: '0.45rem 2px',
                          textAlign: 'center',
                          fontSize: 10,
                          fontWeight: 800,
                          color: isSunday ? '#f43f5e' : 'var(--text-muted)',
                          borderBottom: '1px solid var(--border-subtle)',
                          minWidth: 28,
                        }}
                      >
                        {d}
                      </th>
                    );
                  })}
                  <th
                    style={{
                      padding: '0.65rem 0.7rem',
                      textAlign: 'right',
                      fontSize: 10,
                      fontWeight: 800,
                      color: 'var(--text-muted)',
                      borderBottom: '1px solid var(--border-subtle)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    HRS / OT
                  </th>
                  <th
                    style={{
                      padding: '0.65rem 0.7rem',
                      textAlign: 'right',
                      fontSize: 10,
                      fontWeight: 800,
                      color: 'var(--text-muted)',
                      borderBottom: '1px solid var(--border-subtle)',
                    }}
                  >
                    RATE
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.user.id}>
                    <td
                      style={{
                        padding: '0.55rem 0.9rem',
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        position: 'sticky',
                        left: 0,
                        background: 'var(--bg-card)',
                        zIndex: 1,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {r.user.name}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        {r.user.department}
                      </div>
                    </td>
                    {dayNumbers.map((d) => {
                      const cell = r.days[d];
                      const meta = cell
                        ? ATTENDANCE_STATUS_META[cell.status] ?? ATTENDANCE_STATUS_META.PRESENT
                        : null;
                      const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
                      const isSunday = dow === 0;
                      const tooltip = cell
                        ? `${r.user.name} · Day ${d}: ${meta?.label} (${formatTimeShort(cell.checkIn)}–${formatTimeShort(cell.checkOut)})`
                        : canEdit
                          ? `Click to mark ${r.user.name} for Day ${d}`
                          : `Day ${d}: No entry`;

                      return (
                        <td
                          key={d}
                          style={{
                            padding: '3px 2px',
                            textAlign: 'center',
                            borderBottom: '1px solid rgba(255,255,255,0.04)',
                            background: isSunday ? 'rgba(244,63,94,0.03)' : 'transparent',
                          }}
                        >
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => canEdit && onCellClick(r.user, d, cell)}
                            title={tooltip}
                            aria-label={tooltip}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 6,
                              fontSize: 9,
                              fontWeight: 800,
                              background: meta ? meta.bg : 'rgba(255,255,255,0.03)',
                              color: meta ? meta.color : 'rgba(255,255,255,0.2)',
                              border: meta
                                ? `1px solid ${meta.border}`
                                : '1px solid rgba(255,255,255,0.04)',
                              cursor: canEdit ? 'pointer' : 'default',
                            }}
                          >
                            {meta ? meta.short : '·'}
                          </button>
                        </td>
                      );
                    })}
                    <td
                      style={{
                        padding: '0.55rem 0.7rem',
                        textAlign: 'right',
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {r.stats.workedHours}h
                      {r.stats.overtimeHours > 0 && (
                        <span style={{ color: '#06b6d4', marginLeft: 4 }}>
                          +{r.stats.overtimeHours}h
                        </span>
                      )}
                    </td>
                    <td
                      style={{
                        padding: '0.55rem 0.7rem',
                        textAlign: 'right',
                        fontSize: 12,
                        fontWeight: 800,
                        color:
                          r.stats.attendancePct >= 90
                            ? '#10b981'
                            : r.stats.attendancePct >= 75
                              ? '#f59e0b'
                              : '#f43f5e',
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                      }}
                    >
                      {r.stats.attendancePct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

