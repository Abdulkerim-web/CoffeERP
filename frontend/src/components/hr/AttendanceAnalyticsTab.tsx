import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  exportAttendanceCsv,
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
  padding: '0.7rem 0.9rem',
  fontSize: '0.82rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

export interface AnalyticsPayload {
  periodDays: number;
  dailyTrend: Array<{
    date: string;
    label: string;
    present: number;
    late: number;
    remote: number;
    absent: number;
    onLeave: number;
  }>;
  statusDistribution: Array<{ status: string; count: number }>;
  departmentBreakdown: Array<{
    department: string;
    employees: number;
    present: number;
    late: number;
    absent: number;
    workedHours: number;
    attendanceRate: number;
  }>;
  leaderboard: Array<{
    userId: string;
    name: string;
    employeeId: string;
    department: string;
    presentDays: number;
    lateDays: number;
    workedHours: number;
    overtimeHours: number;
    punctualityPct: number;
  }>;
}

interface AttendanceAnalyticsTabProps {
  analytics: AnalyticsPayload | null;
  logs: AttendanceRecord[];
  isManager: boolean;
  onEditLog?: (rec: AttendanceRecord) => void;
  onDeleteLog?: (id: string) => Promise<void>;
}

export default function AttendanceAnalyticsTab({
  analytics,
  logs,
  isManager,
  onEditLog,
  onDeleteLog,
}: AttendanceAnalyticsTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {isManager && analytics && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '1rem',
          }}
        >
          {/* Daily Trend Bar Chart */}
          <div className="card" style={{ padding: '1rem 1.1rem' }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
              📊 {analytics.periodDays}-Day Attendance Trend
            </div>
            <div style={{ width: '100%', height: 230 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#9ca3bf" fontSize={10} />
                  <YAxis stroke="#9ca3bf" fontSize={10} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      background: '#141829',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="present" name="Present" stackId="a" fill="#10b981" />
                  <Bar dataKey="remote" name="Remote" stackId="a" fill="#06b6d4" />
                  <Bar dataKey="late" name="Late" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="onLeave" name="Leave" stackId="a" fill="#6366f1" />
                  <Bar dataKey="absent" name="Absent" stackId="a" fill="#f43f5e" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Department Rates & Punctuality Leaderboard */}
          <div className="card" style={{ padding: '1rem 1.1rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              🏭 Department Punctuality & Hours
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {analytics.departmentBreakdown.map((d) => (
                <div
                  key={d.department}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.05)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                    <span style={{ color: 'var(--text-primary)' }}>
                      {d.department} ({d.employees})
                    </span>
                    <span style={{ color: '#10b981' }}>
                      {d.attendanceRate}% · {d.workedHours}h
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: 5,
                      height: 5,
                      borderRadius: 99,
                      background: 'rgba(255,255,255,0.08)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, d.attendanceRate)}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg,#6366f1,#10b981)',
                      }}
                    />
                  </div>
                </div>
              ))}
              {analytics.departmentBreakdown.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                  No department metrics recorded in this period.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detailed Punch Logs Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            padding: '0.95rem 1.2rem',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            🕒 Time & Attendance Logs ({logs.length})
          </div>
          <button
            type="button"
            onClick={() => exportAttendanceCsv(logs)}
            style={{
              padding: '6px 14px',
              borderRadius: 8,
              border: '1px solid rgba(16,185,129,0.35)',
              background: 'rgba(16,185,129,0.12)',
              color: '#10b981',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            ⬇️ Export CSV
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          {logs.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No attendance punch logs recorded yet.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {[
                    'Date',
                    ...(isManager ? ['Employee'] : []),
                    'Shift',
                    'Status',
                    'Mode',
                    'In',
                    'Out',
                    'Worked',
                    'Late / OT',
                    'Notes',
                    ...(isManager ? ['Actions'] : []),
                  ].map((h) => (
                    <th key={h} style={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((r) => {
                  const meta =
                    ATTENDANCE_STATUS_META[r.status] ?? ATTENDANCE_STATUS_META.PRESENT;
                  return (
                    <tr key={r.id}>
                      <td style={{ ...td, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                        {new Date(r.date).toISOString().slice(0, 10)}
                      </td>
                      {isManager && (
                        <td style={td}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {r.users?.name || '—'}
                          </div>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                            {r.users?.employeeId} · {r.users?.department}
                          </div>
                        </td>
                      )}
                      <td style={{ ...td, fontSize: 11 }}>{r.shift?.name || 'Standard'}</td>
                      <td style={td}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: 99,
                            fontSize: 10,
                            fontWeight: 800,
                            background: meta.bg,
                            color: meta.color,
                            border: `1px solid ${meta.border}`,
                          }}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td style={{ ...td, fontSize: 11 }}>{r.workMode}</td>
                      <td style={{ ...td, color: '#10b981', fontWeight: 700 }}>
                        {formatTimeShort(r.checkIn)}
                      </td>
                      <td style={{ ...td, color: '#6366f1', fontWeight: 700 }}>
                        {formatTimeShort(r.checkOut)}
                      </td>
                      <td style={{ ...td, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {formatDurationMinutes(r.workedMinutes)}
                      </td>
                      <td style={{ ...td, fontSize: 11 }}>
                        {r.lateMinutes > 0 && (
                          <span style={{ color: '#f59e0b', marginRight: 6 }}>
                            +{r.lateMinutes}m late
                          </span>
                        )}
                        {r.overtimeMinutes > 0 && (
                          <span style={{ color: '#06b6d4' }}>+{r.overtimeMinutes}m OT</span>
                        )}
                        {r.lateMinutes === 0 && r.overtimeMinutes === 0 && '—'}
                      </td>
                      <td style={{ ...td, maxWidth: 180, fontSize: 11 }}>{r.notes || '—'}</td>
                      {isManager && (
                        <td style={td}>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {onEditLog && (
                              <button
                                type="button"
                                onClick={() => onEditLog(r)}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: 6,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  border: '1px solid rgba(99,102,241,0.4)',
                                  background: 'rgba(99,102,241,0.12)',
                                  color: '#818cf8',
                                }}
                              >
                                Edit
                              </button>
                            )}
                            {onDeleteLog && (
                              <button
                                type="button"
                                onClick={() => onDeleteLog(r.id)}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: 6,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  border: '1px solid rgba(244,63,94,0.4)',
                                  background: 'rgba(244,63,94,0.12)',
                                  color: '#f43f5e',
                                }}
                              >
                                🗑
                              </button>
                            )}
                          </div>
                        </td>
                      )}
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

