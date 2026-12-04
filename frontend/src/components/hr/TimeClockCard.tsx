import { useEffect, useState } from 'react';
import { Badge } from '../Modal';
import {
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  ShiftItem,
  formatDurationMinutes,
  formatTimeShort,
} from './hrTypes';

interface MyAttendanceStatusPayload {
  date: string;
  clockState: 'NOT_CLOCKED_IN' | 'CLOCKED_IN' | 'ON_BREAK' | 'CLOCKED_OUT' | 'ON_LEAVE';
  todayRecord: AttendanceRecord | null;
  assignedShift: ShiftItem | null;
  approvedLeaveToday: { requestNo: string; leaveType: string } | null;
  pendingCorrections: number;
  weekSummary: {
    daysLogged: number;
    workedHours: number;
    overtimeHours: number;
    lateCount: number;
  };
  recentRecords: AttendanceRecord[];
}

interface TimeClockCardProps {
  status: MyAttendanceStatusPayload | null;
  busy: boolean;
  onClockIn: (payload: { workMode: string; locationLabel: string; notes: string }) => Promise<void>;
  onClockOut: (notes: string) => Promise<void>;
  onStartBreak: () => Promise<void>;
  onEndBreak: () => Promise<void>;
  onRequestCorrection: () => void;
}

export default function TimeClockCard({
  status,
  busy,
  onClockIn,
  onClockOut,
  onStartBreak,
  onEndBreak,
  onRequestCorrection,
}: TimeClockCardProps) {
  const [now, setNow] = useState(() => new Date());
  const [workMode, setWorkMode] = useState<'ONSITE' | 'REMOTE' | 'FIELD'>('ONSITE');
  const [locationLabel, setLocationLabel] = useState('Flavor Roastery HQ');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(iv);
  }, []);

  const state = status?.clockState ?? 'NOT_CLOCKED_IN';
  const rec = status?.todayRecord;
  const shift = status?.assignedShift;

  // Live elapsed timer when clocked in
  let elapsedText = '00:00:00';
  if (rec?.checkIn && !rec?.checkOut) {
    const checkInMs = new Date(rec.checkIn).getTime();
    const breakOffsetMs = (rec.totalBreakMinutes || 0) * 60000;
    const activeBreakMs =
      rec.breakStart && !rec.breakEnd
        ? Math.max(0, now.getTime() - new Date(rec.breakStart).getTime())
        : 0;
    const elapsedSec = Math.max(
      0,
      Math.floor((now.getTime() - checkInMs - breakOffsetMs - activeBreakMs) / 1000),
    );
    const hh = String(Math.floor(elapsedSec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, '0');
    const ss = String(elapsedSec % 60).padStart(2, '0');
    elapsedText = `${hh}:${mm}:${ss}`;
  } else if (rec?.workedMinutes) {
    const hh = String(Math.floor(rec.workedMinutes / 60)).padStart(2, '0');
    const mm = String(rec.workedMinutes % 60).padStart(2, '0');
    elapsedText = `${hh}:${mm}:00`;
  }

  const stateBadge =
    state === 'CLOCKED_IN'
      ? { label: 'LIVE · WORKING', color: '#10b981', bg: 'rgba(16,185,129,0.18)' }
      : state === 'ON_BREAK'
        ? { label: 'ON BREAK', color: '#f59e0b', bg: 'rgba(245,158,11,0.18)' }
        : state === 'CLOCKED_OUT'
          ? { label: 'SHIFT COMPLETED', color: '#6366f1', bg: 'rgba(99,102,241,0.18)' }
          : state === 'ON_LEAVE'
            ? { label: 'ON APPROVED LEAVE', color: '#8b5cf6', bg: 'rgba(139,92,246,0.18)' }
            : { label: 'READY TO CLOCK IN', color: '#94a3b8', bg: 'rgba(148,163,184,0.14)' };

  return (
    <div
      className="card"
      style={{
        padding: '1.35rem',
        background:
          'linear-gradient(135deg, rgba(99,102,241,0.11) 0%, rgba(16,185,129,0.06) 55%, rgba(20,24,41,0.95) 100%)',
        border: '1px solid rgba(99,102,241,0.28)',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1.25rem',
          alignItems: 'center',
        }}
      >
        {/* Left: Live Digital Clock & Shift Tag */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 800,
                background: stateBadge.bg,
                color: stateBadge.color,
                letterSpacing: '0.06em',
              }}
            >
              ● {stateBadge.label}
            </span>
            {shift && (
              <span
                style={{
                  padding: '3px 10px',
                  borderRadius: 99,
                  fontSize: 11,
                  fontWeight: 700,
                  background: 'rgba(255,255,255,0.06)',
                  color: 'var(--text-secondary)',
                  border: `1px solid ${shift.color || '#6366f1'}44`,
                }}
              >
                🕒 {shift.name} ({shift.startTime}–{shift.endTime})
              </span>
            )}
          </div>

          <div
            style={{
              fontSize: '2.1rem',
              fontWeight: 900,
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)',
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1.1,
            }}
          >
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 4 }}>
            {now.toLocaleDateString(undefined, {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </div>

          {/* Punch Summary Strip */}
          <div style={{ display: 'flex', gap: 16, marginTop: 14, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                In Time
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#10b981' }}>
                {formatTimeShort(rec?.checkIn)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Out Time
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#6366f1' }}>
                {formatTimeShort(rec?.checkOut)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Elapsed / Worked
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {elapsedText}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Break
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#f59e0b' }}>
                {formatDurationMinutes(rec?.totalBreakMinutes)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                7-Day Hours
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#06b6d4' }}>
                {status?.weekSummary?.workedHours ?? 0}h
              </div>
            </div>
          </div>
        </div>

        {/* Center/Right: Interactive Punch Terminal Controls */}
        <div
          style={{
            background: 'rgba(15,17,32,0.75)',
            borderRadius: 12,
            padding: '1rem',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {(state === 'NOT_CLOCKED_IN' || state === 'ON_LEAVE') && (
            <>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(
                  [
                    ['ONSITE', '🏭 Onsite', 'Flavor Roastery HQ'],
                    ['REMOTE', '💻 Remote', 'Remote Workspace'],
                    ['FIELD', '🚚 Field / Route', 'Field / Delivery Route'],
                  ] as const
                ).map(([mode, lbl, defaultLoc]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setWorkMode(mode);
                      setLocationLabel(defaultLoc);
                    }}
                    style={{
                      flex: 1,
                      minWidth: 90,
                      padding: '6px 10px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      border:
                        workMode === mode
                          ? '1px solid #6366f1'
                          : '1px solid rgba(255,255,255,0.08)',
                      background:
                        workMode === mode ? 'rgba(99,102,241,0.22)' : 'rgba(255,255,255,0.03)',
                      color: workMode === mode ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="modal-input"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="Location / Station (e.g. Roastery Floor)"
                  aria-label="Work location"
                  style={{ flex: 1, minWidth: 150, padding: '7px 10px', fontSize: 12 }}
                />
                <input
                  className="modal-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional shift note..."
                  aria-label="Shift note"
                  style={{ flex: 1, minWidth: 150, padding: '7px 10px', fontSize: 12 }}
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onClockIn({ workMode, locationLabel, notes });
                  setNotes('');
                }}
                style={{
                  padding: '11px 18px',
                  borderRadius: 9,
                  background: 'linear-gradient(135deg,#10b981,#059669)',
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: busy ? 'wait' : 'pointer',
                  opacity: busy ? 0.7 : 1,
                  boxShadow: '0 4px 16px rgba(16,185,129,0.32)',
                }}
              >
                {busy ? 'Recording Punch...' : '⏱️ Clock In Now'}
              </button>
            </>
          )}

          {(state === 'CLOCKED_IN' || state === 'ON_BREAK') && (
            <>
              <input
                className="modal-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Handover / end-of-shift note (optional)..."
                aria-label="Clock out note"
                style={{ padding: '7px 10px', fontSize: 12 }}
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {state === 'CLOCKED_IN' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onStartBreak}
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: 9,
                      border: '1px solid rgba(245,158,11,0.45)',
                      background: 'rgba(245,158,11,0.16)',
                      color: '#f59e0b',
                      fontSize: 13,
                      fontWeight: 800,
                    }}
                  >
                    ☕ Take Break
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onEndBreak}
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: 9,
                      border: '1px solid rgba(16,185,129,0.45)',
                      background: 'rgba(16,185,129,0.18)',
                      color: '#10b981',
                      fontSize: 13,
                      fontWeight: 800,
                    }}
                  >
                    ▶ Resume Shift
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await onClockOut(notes);
                    setNotes('');
                  }}
                  style={{
                    flex: 1.4,
                    padding: '10px 16px',
                    borderRadius: 9,
                    background: 'linear-gradient(135deg,#f43f5e,#e11d48)',
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 800,
                    boxShadow: '0 4px 16px rgba(244,63,94,0.3)',
                  }}
                >
                  {busy ? 'Saving...' : '⏹ Clock Out'}
                </button>
              </div>
            </>
          )}

          {state === 'CLOCKED_OUT' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
                ✅ Shift completed for today ·{' '}
                <strong style={{ color: '#10b981' }}>
                  {formatDurationMinutes(rec?.workedMinutes)}
                </strong>{' '}
                worked
                {(rec?.overtimeMinutes ?? 0) > 0 && (
                  <span style={{ color: '#06b6d4', marginLeft: 8 }}>
                    (+{formatDurationMinutes(rec?.overtimeMinutes)} OT)
                  </span>
                )}
              </div>
              {rec?.status && <Badge status={rec.status} />}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              paddingTop: 8,
              marginTop: 2,
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(status?.recentRecords ?? []).slice(0, 5).map((r) => {
                const meta = ATTENDANCE_STATUS_META[r.status] ?? ATTENDANCE_STATUS_META.PRESENT;
                return (
                  <span
                    key={r.id}
                    title={`${new Date(r.date).toISOString().slice(0, 10)}: ${meta.label}`}
                    style={{
                      padding: '2px 7px',
                      borderRadius: 6,
                      fontSize: 10,
                      fontWeight: 800,
                      background: meta.bg,
                      color: meta.color,
                      border: `1px solid ${meta.border}`,
                    }}
                  >
                    {new Date(r.date).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}:{' '}
                    {meta.short}
                  </span>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onRequestCorrection}
              style={{
                padding: '4px 10px',
                borderRadius: 7,
                background: 'rgba(99,102,241,0.14)',
                border: '1px solid rgba(99,102,241,0.35)',
                color: '#818cf8',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              🛠 Missed Punch / Correction
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

