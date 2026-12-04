import { useState } from 'react';
import { Badge } from '../Modal';
import {
  AttendanceUser,
  CorrectionRequestRow,
  ShiftItem,
  formatTimeShort,
} from './hrTypes';

const th = {
  padding: '0.65rem 0.9rem',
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

interface ShiftsAndCorrectionsTabProps {
  shifts: ShiftItem[];
  corrections: CorrectionRequestRow[];
  employees: AttendanceUser[];
  isManager: boolean;
  onCreateShift: (payload: {
    code: string;
    name: string;
    startTime: string;
    endTime: string;
    graceMinutes: number;
    breakMinutes: number;
    color: string;
    isDefault: boolean;
  }) => Promise<void>;
  onAssignShift: (shiftId: string, userIds: string[]) => Promise<void>;
  onReviewCorrection: (id: string, approved: boolean, reviewNotes: string) => Promise<void>;
  onOpenCorrectionModal: () => void;
}

export default function ShiftsAndCorrectionsTab({
  shifts,
  corrections,
  employees,
  isManager,
  onCreateShift,
  onAssignShift,
  onReviewCorrection,
  onOpenCorrectionModal,
}: ShiftsAndCorrectionsTabProps) {
  const [shiftForm, setShiftForm] = useState({
    code: '',
    name: '',
    startTime: '08:00',
    endTime: '17:00',
    graceMinutes: 15,
    breakMinutes: 60,
    color: '#6366f1',
    isDefault: false,
  });
  const [savingShift, setSavingShift] = useState(false);
  const [assignTargetShift, setAssignTargetShift] = useState('');
  const [assignUserIds, setAssignUserIds] = useState<string[]>([]);

  async function submitShift(e: React.FormEvent) {
    e.preventDefault();
    setSavingShift(true);
    try {
      await onCreateShift(shiftForm);
      setShiftForm({
        code: '',
        name: '',
        startTime: '08:00',
        endTime: '17:00',
        graceMinutes: 15,
        breakMinutes: 60,
        color: '#6366f1',
        isDefault: false,
      });
    } finally {
      setSavingShift(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Missed Punch & Regularization Queue */}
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
          <div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              🛠 Missed Punch & Time Correction Requests
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Employees can submit time regularization requests; HR approval updates the official log.
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCorrectionModal}
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
              color: '#fff',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            + Request Correction
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {corrections.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No attendance correction requests yet.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {[
                    'Ref No',
                    'Employee',
                    'Date',
                    'Requested Status',
                    'Requested In / Out',
                    'Reason',
                    'Status',
                    ...(isManager ? ['Actions'] : []),
                  ].map((h) => (
                    <th key={h} style={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corrections.map((c) => (
                  <tr key={c.id}>
                    <td style={{ ...td, color: '#818cf8', fontWeight: 700, fontSize: 12 }}>
                      {c.requestNo}
                    </td>
                    <td style={td}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {c.user?.name || '—'}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        {c.user?.department}
                      </div>
                    </td>
                    <td style={{ ...td, fontWeight: 700 }}>
                      {new Date(c.date).toISOString().slice(0, 10)}
                    </td>
                    <td style={td}>
                      <Badge status={c.requestedStatus} />
                    </td>
                    <td style={{ ...td, fontSize: 12 }}>
                      {formatTimeShort(c.requestedCheckIn)} – {formatTimeShort(c.requestedCheckOut)}
                    </td>
                    <td style={{ ...td, maxWidth: 220 }}>{c.reason}</td>
                    <td style={td}>
                      <Badge status={c.status} />
                    </td>
                    {isManager && (
                      <td style={td}>
                        {c.status === 'PENDING' ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              onClick={() =>
                                onReviewCorrection(c.id, true, 'Verified by HR / Manager')
                              }
                              style={{
                                padding: '4px 10px',
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 700,
                                border: '1px solid #10b981',
                                background: 'rgba(16,185,129,0.14)',
                                color: '#10b981',
                              }}
                            >
                              ✅ Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const note = prompt('Rejection reason (optional):') ?? '';
                                onReviewCorrection(c.id, false, note || 'Rejected by manager');
                              }}
                              style={{
                                padding: '4px 10px',
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 700,
                                border: '1px solid #f43f5e',
                                background: 'rgba(244,63,94,0.14)',
                                color: '#f43f5e',
                              }}
                            >
                              ❌ Reject
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {c.reviewer?.name || 'Reviewed'}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Work Shifts Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1rem',
        }}
      >
        <div className="card" style={{ padding: '1rem 1.15rem' }}>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
            🕒 Active Work Shifts ({shifts.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {shifts.map((s) => (
              <div
                key={s.id}
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  borderLeft: `4px solid ${s.color || '#6366f1'}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>
                    {s.name}{' '}
                    {s.isDefault && (
                      <span
                        style={{
                          fontSize: 10,
                          padding: '1px 6px',
                          borderRadius: 99,
                          background: 'rgba(99,102,241,0.2)',
                          color: '#818cf8',
                          marginLeft: 6,
                        }}
                      >
                        DEFAULT
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {s.code} · {s.startTime} – {s.endTime} · Grace {s.graceMinutes}m · Break{' '}
                    {s.breakMinutes}m
                  </div>
                </div>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#10b981' }}>
                  {s._count?.users ?? 0} staff
                </div>
              </div>
            ))}
          </div>
        </div>

        {isManager && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Create New Shift */}
            <form onSubmit={submitShift} className="card" style={{ padding: '1rem 1.15rem' }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>
                ➕ Create New Shift Template
              </div>
              <div className="modal-row">
                <div className="modal-field">
                  <label className="modal-label">Code *</label>
                  <input
                    className="modal-input"
                    required
                    value={shiftForm.code}
                    onChange={(e) => setShiftForm((p) => ({ ...p, code: e.target.value }))}
                    placeholder="SHIFT-NIGHT"
                  />
                </div>
                <div className="modal-field">
                  <label className="modal-label">Shift Name *</label>
                  <input
                    className="modal-input"
                    required
                    value={shiftForm.name}
                    onChange={(e) => setShiftForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Night Roasting Shift"
                  />
                </div>
              </div>
              <div className="modal-row">
                <div className="modal-field">
                  <label className="modal-label">Start *</label>
                  <input
                    type="time"
                    className="modal-input"
                    required
                    value={shiftForm.startTime}
                    onChange={(e) => setShiftForm((p) => ({ ...p, startTime: e.target.value }))}
                  />
                </div>
                <div className="modal-field">
                  <label className="modal-label">End *</label>
                  <input
                    type="time"
                    className="modal-input"
                    required
                    value={shiftForm.endTime}
                    onChange={(e) => setShiftForm((p) => ({ ...p, endTime: e.target.value }))}
                  />
                </div>
              </div>
              <div className="modal-row">
                <div className="modal-field">
                  <label className="modal-label">Grace (min)</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    className="modal-input"
                    value={shiftForm.graceMinutes}
                    onChange={(e) =>
                      setShiftForm((p) => ({ ...p, graceMinutes: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="modal-field">
                  <label className="modal-label">Break (min)</label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    className="modal-input"
                    value={shiftForm.breakMinutes}
                    onChange={(e) =>
                      setShiftForm((p) => ({ ...p, breakMinutes: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingShift}
                style={{
                  width: '100%',
                  padding: '9px 14px',
                  borderRadius: 8,
                  background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {savingShift ? 'Creating...' : '+ Save Shift'}
              </button>
            </form>

            {/* Assign Employees to Shift */}
            <div className="card" style={{ padding: '1rem 1.15rem' }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
                👥 Assign Staff to Shift
              </div>
              <select
                className="modal-input modal-select"
                value={assignTargetShift}
                onChange={(e) => setAssignTargetShift(e.target.value)}
                aria-label="Target shift"
                style={{ marginBottom: 8 }}
              >
                <option value="">Select shift...</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.startTime}–{s.endTime})
                  </option>
                ))}
              </select>
              <div
                style={{
                  maxHeight: 150,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  padding: 6,
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  marginBottom: 10,
                }}
              >
                {employees.map((emp) => (
                  <label
                    key={emp.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={assignUserIds.includes(emp.id)}
                      onChange={() =>
                        setAssignUserIds((prev) =>
                          prev.includes(emp.id)
                            ? prev.filter((id) => id !== emp.id)
                            : [...prev, emp.id],
                        )
                      }
                    />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {emp.name}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      ({emp.department})
                    </span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={!assignTargetShift || assignUserIds.length === 0}
                onClick={async () => {
                  await onAssignShift(assignTargetShift, assignUserIds);
                  setAssignUserIds([]);
                }}
                style={{
                  width: '100%',
                  padding: '8px 14px',
                  borderRadius: 8,
                  background: 'rgba(16,185,129,0.16)',
                  border: '1px solid rgba(16,185,129,0.4)',
                  color: '#10b981',
                  fontSize: 12,
                  fontWeight: 700,
                  opacity: !assignTargetShift || assignUserIds.length === 0 ? 0.5 : 1,
                }}
              >
                Assign {assignUserIds.length} Employee(s)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

