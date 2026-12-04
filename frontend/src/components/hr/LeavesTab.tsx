import { Badge } from '../Modal';
import { LeaveBalanceRow } from './hrTypes';

const th = {
  padding: '0.7rem 1rem',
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
  padding: '0.75rem 1rem',
  fontSize: '0.83rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.03)',
};

interface LeavesTabProps {
  leaves: any[];
  balances: LeaveBalanceRow[];
  currentUserId?: string;
  isManager: boolean;
  loading: boolean;
  onOpenApplyModal: () => void;
  onApproveLeave: (id: string, approved: boolean) => Promise<void>;
}

export default function LeavesTab({
  leaves,
  balances,
  currentUserId,
  isManager,
  loading,
  onOpenApplyModal,
  onApproveLeave,
}: LeavesTabProps) {
  const myBalance = balances.find((b) => b.userId === currentUserId) ?? balances[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Personal Leave Quota Cards */}
      {myBalance && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
          }}
        >
          <div className="card" style={{ padding: '1rem 1.1rem', borderTop: '3px solid #6366f1' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              🏖 Annual Leave Balance ({myBalance.year})
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', marginTop: 4 }}>
              {myBalance.annualRemaining}{' '}
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
                / {myBalance.annualAllowance} days left
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#818cf8', marginTop: 3 }}>
              {myBalance.annualUsed} used · {myBalance.annualPending} pending
            </div>
          </div>

          <div className="card" style={{ padding: '1rem 1.1rem', borderTop: '3px solid #10b981' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              🩺 Sick Leave Balance ({myBalance.year})
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', marginTop: 4 }}>
              {myBalance.sickRemaining}{' '}
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
                / {myBalance.sickAllowance} days left
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#10b981', marginTop: 3 }}>
              {myBalance.sickUsed} used · {myBalance.sickPending} pending
            </div>
          </div>

          <div
            className="card"
            style={{
              padding: '1rem 1.1rem',
              borderTop: '3px solid #f59e0b',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                📅 Other Approved Leaves
              </div>
              <div style={{ fontSize: 24, fontWeight: 900, color: 'var(--text-primary)', marginTop: 4 }}>
                {myBalance.otherUsed} days
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenApplyModal}
              style={{
                marginTop: 8,
                padding: '7px 14px',
                borderRadius: 8,
                background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                color: '#fff',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              + Apply for Leave
            </button>
          </div>
        </div>
      )}

      {/* Leave Requests Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            padding: '1rem 1.2rem',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            📋 Leave Requests ({leaves.length})
          </div>
          <button
            type="button"
            onClick={onOpenApplyModal}
            style={{
              padding: '6px 14px',
              background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
              borderRadius: 8,
              color: '#fff',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            + Apply Leave
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading leave requests...
            </div>
          ) : leaves.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No leave requests yet.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {[
                    'Ref No',
                    'Employee',
                    'Dept',
                    'Leave Type',
                    'From',
                    'To',
                    'Days',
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
                {leaves.map((l: any) => {
                  const emp = l.user || l.users_leave_requests_userIdTousers;
                  return (
                    <tr
                      key={l.id}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <td style={{ ...td, color: '#6366f1', fontWeight: 700, fontSize: '0.75rem' }}>
                        {l.requestNo}
                      </td>
                      <td style={{ ...td, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {emp?.name || '—'}
                      </td>
                      <td style={{ ...td, fontSize: '0.75rem' }}>{emp?.department || '—'}</td>
                      <td style={td}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: 20,
                            fontSize: 10,
                            fontWeight: 700,
                            background: 'rgba(99,102,241,.12)',
                            color: '#6366f1',
                          }}
                        >
                          {l.leaveType}
                        </span>
                      </td>
                      <td style={{ ...td, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        {l.startDate ? new Date(l.startDate).toISOString().slice(0, 10) : '—'}
                      </td>
                      <td style={{ ...td, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        {l.endDate ? new Date(l.endDate).toISOString().slice(0, 10) : '—'}
                      </td>
                      <td style={{ ...td, fontWeight: 700, color: '#f59e0b' }}>
                        {l.daysRequested}
                      </td>
                      <td style={{ ...td, maxWidth: 200 }}>
                        <div>{l.reason}</div>
                        {l.rejectionReason && (
                          <div style={{ fontSize: 11, color: '#f43f5e', marginTop: 2 }}>
                            Note: {l.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td style={td}>
                        <Badge status={l.status} />
                      </td>
                      {isManager && (
                        <td style={td}>
                          {l.status === 'PENDING' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => onApproveLeave(l.id, true)}
                                title="Approve Leave"
                                aria-label={`Approve leave ${l.requestNo}`}
                                style={{
                                  padding: '4px 9px',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  borderRadius: 6,
                                  border: '1px solid #10b981',
                                  background: 'rgba(16,185,129,.12)',
                                  color: '#10b981',
                                }}
                              >
                                ✅
                              </button>
                              <button
                                type="button"
                                onClick={() => onApproveLeave(l.id, false)}
                                title="Reject Leave"
                                aria-label={`Reject leave ${l.requestNo}`}
                                style={{
                                  padding: '4px 9px',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  borderRadius: 6,
                                  border: '1px solid #f43f5e',
                                  background: 'rgba(244,63,94,.12)',
                                  color: '#f43f5e',
                                }}
                              >
                                ❌
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {l.approvedBy?.name || 'Actioned'}
                            </span>
                          )}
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

