import React, { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal from '../components/Modal';

const thStyle: React.CSSProperties = {
  padding: '0.75rem 1rem',
  textAlign: 'left',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.85rem 1rem',
  fontSize: '0.83rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

export default function CustomerRegistrationsPage() {
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'DENIED'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const [confirmAction, setConfirmAction] = useState<'APPROVE' | 'DENY' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    loadApplications();
  }, [statusFilter]);

  async function loadApplications() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      const res = await api.get(`/customer-registrations?${params.toString()}`);
      setApplications(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to load registration requests.');
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }

  async function executeReview() {
    if (!selectedApp || !confirmAction) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const endpoint =
        confirmAction === 'APPROVE'
          ? `/customer-registrations/${selectedApp.id}/approve`
          : `/customer-registrations/${selectedApp.id}/deny`;

      await api.post(endpoint, { notes: reviewNotes.trim() || undefined });
      setSuccessMsg(
        confirmAction === 'APPROVE'
          ? `Approved ${selectedApp.businessName} (${selectedApp.referenceNo}). Customer portal account is now active.`
          : `Denied ${selectedApp.businessName} (${selectedApp.referenceNo}).`,
      );
      setConfirmAction(null);
      setSelectedApp(null);
      setReviewNotes('');
      await loadApplications();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Action failed. Please try again.');
    } finally {
      setActionLoading(false);
    }
  }

  const filtered = applications.filter((a) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      a.businessName?.toLowerCase().includes(q) ||
      a.contactName?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      a.referenceNo?.toLowerCase().includes(q)
    );
  });

  const pendingCount = applications.filter((a) => a.status === 'PENDING').length;
  const approvedCount = applications.filter((a) => a.status === 'APPROVED').length;
  const deniedCount = applications.filter((a) => a.status === 'DENIED').length;

  const statusPill = (status: string) => {
    if (status === 'PENDING') return { bg: 'rgba(245,158,11,0.16)', color: '#fbbf24', label: 'PENDING' };
    if (status === 'APPROVED') return { bg: 'rgba(16,185,129,0.16)', color: '#10b981', label: 'APPROVED' };
    return { bg: 'rgba(239,68,68,0.15)', color: '#ef4444', label: 'DENIED' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 1350, margin: '0 auto', width: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 28 }}>📝</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Customer Registration Requests
              </h1>
              {pendingCount > 0 && (
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: 'rgba(245,158,11,0.2)',
                    border: '1px solid rgba(245,158,11,0.45)',
                    color: '#fbbf24',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                  }}
                >
                  {pendingCount} Pending
                </span>
              )}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
              Review, approve, or deny self-registered commercial customer applications
            </p>
          </div>
        </div>
        <button
          onClick={loadApplications}
          style={{
            padding: '8px 16px',
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 8,
            color: 'var(--text-primary)',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          🔄 Refresh
        </button>
      </div>

      {successMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: 'rgba(16,185,129,0.14)',
            border: '1px solid rgba(16,185,129,0.4)',
            color: '#34d399',
            fontSize: '0.88rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>✅ {successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} style={{ background: 'none', border: 'none', color: '#34d399', cursor: 'pointer', fontWeight: 700 }}>✕</button>
        </div>
      )}

      {errorMsg && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#f87171', fontSize: '0.88rem' }}>
          ⚠️ {errorMsg}
        </div>
      )}

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        <div className="card" style={{ padding: '1.1rem', borderTop: '4px solid #f59e0b' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pending Review</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#fbbf24', marginTop: 6 }}>{pendingCount}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Awaiting manager decision</div>
        </div>
        <div className="card" style={{ padding: '1.1rem', borderTop: '4px solid #10b981' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Approved</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#10b981', marginTop: 6 }}>{approvedCount}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Active portal accounts</div>
        </div>
        <div className="card" style={{ padding: '1.1rem', borderTop: '4px solid #ef4444' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Denied</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#ef4444', marginTop: 6 }}>{deniedCount}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Access declined</div>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '1rem', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['ALL', 'PENDING', 'APPROVED', 'DENIED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                border: statusFilter === st ? '1px solid #6366f1' : '1px solid rgba(255,255,255,0.1)',
                background: statusFilter === st ? 'rgba(99,102,241,0.18)' : 'rgba(255,255,255,0.03)',
                color: statusFilter === st ? '#a5b4fc' : 'var(--text-muted)',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {st}
            </button>
          ))}
        </div>

        <input
          type="text"
          className="modal-input"
          placeholder="🔍 Search business, applicant, email, or ref..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ minWidth: 260, flex: '1 1 260px', maxWidth: 380, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
        />
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>⏳ Loading registration requests...</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>No registration applications found.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Reference</th>
                  <th style={thStyle}>Business</th>
                  <th style={thStyle}>Applicant & Contact</th>
                  <th style={thStyle}>Location</th>
                  <th style={thStyle}>Source / Sales Rep</th>
                  <th style={thStyle}>Submitted</th>
                  <th style={thStyle}>Status</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((app) => {
                  const pill = statusPill(app.status);
                  const isPending = app.status === 'PENDING';
                  return (
                    <tr
                      key={app.id}
                      style={{
                        background: isPending ? 'rgba(245,158,11,0.04)' : 'transparent',
                        borderLeft: isPending ? '3px solid #f59e0b' : '3px solid transparent',
                      }}
                    >
                      <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#818cf8' }}>
                        {app.referenceNo}
                      </td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{app.businessName}</div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                          {app.businessType} {app.tinNumber ? `· TIN: ${app.tinNumber}` : ''}
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{app.contactName}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{app.email} · {app.phone}</div>
                      </td>
                      <td style={tdStyle}>
                        <div>{app.city}</div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {app.address}
                        </div>
                      </td>
                      <td style={tdStyle}>
                        {app.sales_representative ? (
                          <div>
                            <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#f1b87e', fontSize: '0.76rem' }}>
                              {app.sales_representative.repCode}
                            </span>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-primary)' }}>
                              {app.sales_representative.fullName}
                            </div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Direct Customer</span>
                        )}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.76rem' }}>
                        {new Date(app.submittedAt).toLocaleDateString()}
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {new Date(app.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: 20,
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            background: pill.bg,
                            color: pill.color,
                          }}
                        >
                          {pill.label}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => { setSelectedApp(app); setReviewNotes(''); setConfirmAction(null); }}
                            style={{
                              padding: '6px 12px',
                              borderRadius: 6,
                              background: 'rgba(99,102,241,0.14)',
                              border: '1px solid rgba(99,102,241,0.3)',
                              color: '#a5b4fc',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            👁️ Review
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

      {/* Detail & Review Modal */}
      <Modal
        open={Boolean(selectedApp)}
        onClose={() => { setSelectedApp(null); setConfirmAction(null); setReviewNotes(''); }}
        title={`Registration: ${selectedApp?.referenceNo ?? ''}`}
        icon="📝"
        width={680}
      >
        {selectedApp && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <DetailItem label="Business Name" value={selectedApp.businessName} />
              <DetailItem label="Business Type" value={selectedApp.businessType} />
              <DetailItem label="TIN Number" value={selectedApp.tinNumber || 'Not provided'} />
              <DetailItem label="City" value={selectedApp.city} />
              <DetailItem label="Address" value={selectedApp.address} />
              <DetailItem label="Status" value={selectedApp.status} />
              <DetailItem label="Contact Person" value={selectedApp.contactName} />
              <DetailItem label="Email" value={selectedApp.email} />
              <DetailItem label="Phone" value={selectedApp.phone} />
              <DetailItem label="Alternate Phone" value={selectedApp.alternatePhone || '—'} />
            </div>

            {selectedApp.message && (
              <div style={{ padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Applicant Message
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>{selectedApp.message}</div>
              </div>
            )}

            {selectedApp.status !== 'PENDING' && (
              <div style={{ padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Reviewed on {selectedApp.reviewedAt ? new Date(selectedApp.reviewedAt).toLocaleString() : '—'}
                {selectedApp.reviewed_by?.name ? ` by ${selectedApp.reviewed_by.name}` : ''}
                {selectedApp.reviewNotes ? ` · Notes: ${selectedApp.reviewNotes}` : ''}
              </div>
            )}

            {selectedApp.status === 'PENDING' && !confirmAction && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label className="modal-label">Internal Manager Notes (Optional)</label>
                  <textarea
                    className="modal-input"
                    rows={2}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Optional internal verification notes (not shown to applicant)..."
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    onClick={() => setConfirmAction('DENY')}
                    style={{
                      padding: '9px 20px',
                      borderRadius: 8,
                      background: 'rgba(239,68,68,0.14)',
                      border: '1px solid rgba(239,68,68,0.4)',
                      color: '#f87171',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    ✖ Deny Application
                  </button>
                  <button
                    onClick={() => setConfirmAction('APPROVE')}
                    style={{
                      padding: '9px 22px',
                      borderRadius: 8,
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      border: 'none',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    ✓ Approve & Activate Portal
                  </button>
                </div>
              </div>
            )}

            {/* Confirmation Dialog */}
            {confirmAction && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  background: confirmAction === 'APPROVE' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                  border: `1px solid ${confirmAction === 'APPROVE' ? '#10b981' : '#ef4444'}`,
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: 6 }}>
                  {confirmAction === 'APPROVE'
                    ? `Confirm Approval for ${selectedApp.businessName}?`
                    : `Confirm Denial for ${selectedApp.businessName}?`}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
                  {confirmAction === 'APPROVE'
                    ? 'This will create/link the ERP Customer record, activate the CUSTOMER portal account, and allow them to log in immediately.'
                    : 'This will mark the registration as DENIED and prevent the applicant from logging in.'}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    disabled={actionLoading}
                    onClick={() => setConfirmAction(null)}
                    style={{ padding: '7px 16px', borderRadius: 7, background: 'rgba(255,255,255,0.08)', border: 'none', color: 'var(--text-primary)', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    disabled={actionLoading}
                    onClick={executeReview}
                    style={{
                      padding: '7px 18px',
                      borderRadius: 7,
                      border: 'none',
                      background: confirmAction === 'APPROVE' ? '#10b981' : '#ef4444',
                      color: '#fff',
                      fontWeight: 700,
                      cursor: actionLoading ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {actionLoading ? 'Processing...' : confirmAction === 'APPROVE' ? 'Yes, Approve Customer' : 'Yes, Deny Application'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{value}</div>
    </div>
  );
}
