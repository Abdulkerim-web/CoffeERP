import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api from '../lib/api';
import Modal from '../components/Modal';
import { useAuthStore } from '../store/authStore';

const fmtETB = (n: number) =>
  `ETB ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const thStyle: React.CSSProperties = {
  padding: '0.7rem 0.9rem',
  textAlign: 'left',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.07em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.8rem 0.9rem',
  fontSize: '0.84rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

export default function SalesRepresentativeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'GENERAL_MANAGER' || user?.role === 'OPERATIONS_MANAGER';

  const [rep, setRep] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Secure ID document preview
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [docMime, setDocMime] = useState<string>('');
  const [docLoading, setDocLoading] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  useEffect(() => {
    loadProfile();
    return () => {
      if (docUrl) URL.revokeObjectURL(docUrl);
    };
  }, [id]);

  async function loadProfile() {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/sales-representatives/${id}`);
      setRep(res.data?.data ?? res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load representative profile.');
    } finally {
      setLoading(false);
    }
  }

  async function handleViewDocument(download = false) {
    if (!rep) return;
    setDocLoading(true);
    try {
      const res = await api.get(`/sales-representatives/${rep.id}/id-document${download ? '?download=true' : ''}`, {
        responseType: 'blob',
      });
      const mime = res.headers['content-type'] || rep.idDocumentMime || 'application/octet-stream';
      const blob = new Blob([res.data], { type: mime });
      const url = URL.createObjectURL(blob);

      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = rep.idDocumentName || `${rep.repCode}-id-document`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else {
        if (docUrl) URL.revokeObjectURL(docUrl);
        setDocUrl(url);
        setDocMime(mime);
        setDocModalOpen(true);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to retrieve identification document.');
    } finally {
      setDocLoading(false);
    }
  }

  async function handleUploadNewDoc(file: File | null) {
    if (!file || !rep) return;
    setUploadingDoc(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/sales-representatives/${rep.id}/id-document`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccess('Identification document uploaded.');
      await loadProfile();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to upload identification document.');
    } finally {
      setUploadingDoc(false);
    }
  }

  async function toggleStatus() {
    if (!rep) return;
    const nextStatus = rep.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/sales-representatives/${rep.id}/status`, { status: nextStatus });
      setSuccess(`Representative status changed to ${nextStatus}.`);
      await loadProfile();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to update status.');
    }
  }

  if (loading) {
    return <div style={{ padding: '2rem', color: 'var(--text-muted)' }}>Loading representative profile...</div>;
  }

  if (error && !rep) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button onClick={() => navigate('/sales-representatives')} style={btnStyle}>
          ← Back to Sales Representatives
        </button>
        <div style={{ padding: '1rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', color: '#fca5a5' }}>
          {error}
        </div>
      </div>
    );
  }

  if (!rep) return null;
  const p = rep.performance || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Top Nav & Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button onClick={() => navigate('/sales-representatives')} style={btnStyle}>
            ← Back
          </button>
          <span
            style={{
              padding: '4px 12px',
              borderRadius: 8,
              background: 'rgba(200,127,61,0.18)',
              border: '1px solid rgba(200,127,61,0.4)',
              color: '#f1b87e',
              fontWeight: 800,
              fontFamily: 'monospace',
              fontSize: '0.95rem',
            }}
          >
            {rep.repCode}
          </span>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {rep.fullName}
          </h1>
          <span
            style={{
              padding: '3px 10px',
              borderRadius: 999,
              fontSize: '0.74rem',
              fontWeight: 700,
              background: rep.status === 'ACTIVE' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
              color: rep.status === 'ACTIVE' ? '#34d399' : '#f87171',
            }}
          >
            {rep.status}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canManage && (
            <button
              onClick={toggleStatus}
              style={{
                ...btnStyle,
                color: rep.status === 'ACTIVE' ? '#fca5a5' : '#6ee7b7',
              }}
            >
              {rep.status === 'ACTIVE' ? 'Deactivate Representative' : 'Activate Representative'}
            </button>
          )}
          <button
            onClick={() => navigate(`/sales-commissions?repId=${rep.id}`)}
            style={{
              ...btnStyle,
              background: 'rgba(200,127,61,0.18)',
              borderColor: 'rgba(200,127,61,0.4)',
              color: '#f1b87e',
            }}
          >
            View in Commission Ledger →
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', color: '#fca5a5', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(16,185,129,0.12)', color: '#6ee7b7', fontSize: '0.85rem' }}>
          {success}
        </div>
      )}

      {/* Profile Overview & ID Document */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
        <div style={cardStyle}>
          <h3 style={cardTitleStyle}>Representative Details</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.84rem' }}>
            <InfoItem label="Sales Rep ID" value={rep.repCode} />
            <InfoItem label="Login Username" value={rep.username ? `@${rep.username}` : 'Not assigned'} />
            <InfoItem label="Account Status" value={rep.accountStatus || rep.status} />
            <InfoItem label="Phone Number" value={rep.phone} />
            <InfoItem label="Additional Contact" value={rep.additionalContact || '—'} />
            <InfoItem label="Registered Date" value={new Date(rep.registeredAt).toLocaleDateString()} />
            <InfoItem label="Address" value={rep.address || '—'} />
            <InfoItem label="Notes" value={rep.notes || '—'} />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={cardTitleStyle}>Identification Document (Access Restricted)</h3>
          {rep.hasIdDocument ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                File: <strong style={{ color: 'var(--text-primary)' }}>{rep.idDocumentName}</strong>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {canManage ? (
                  <>
                    <button onClick={() => handleViewDocument(false)} disabled={docLoading} style={btnStyle}>
                      {docLoading ? 'Loading...' : 'View Document'}
                    </button>
                    <button onClick={() => handleViewDocument(true)} disabled={docLoading} style={btnStyle}>
                      Download
                    </button>
                    <label style={{ ...btnStyle, display: 'inline-block' }}>
                      {uploadingDoc ? 'Uploading...' : 'Replace File'}
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.pdf"
                        style={{ display: 'none' }}
                        onChange={(e) => handleUploadNewDoc(e.target.files?.[0] || null)}
                      />
                    </label>
                  </>
                ) : (
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    ID document verified on file (view restricted to Management).
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                No identification document uploaded yet.
              </span>
              {canManage && (
                <label style={{ ...btnStyle, alignSelf: 'flex-start' }}>
                  {uploadingDoc ? 'Uploading...' : 'Upload ID Document'}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => handleUploadNewDoc(e.target.files?.[0] || null)}
                  />
                </label>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Performance Summary KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem' }}>
        <StatCard label="Customers Referred" value={String(p.totalCustomersReferred || 0)} sub={`${p.activeCustomers || 0} active / ${p.inactiveCustomers || 0} inactive`} />
        <StatCard label="Purchasing Customers" value={String(p.customersWithPurchases || 0)} sub={`${p.totalOrders || 0} total orders`} />
        <StatCard label="Attributed Sales" value={fmtETB(p.totalAttributedSales || 0)} sub="Order value" />
        <StatCard label="Payments Collected" value={fmtETB(p.totalPaymentsCollected || 0)} sub="Eligible cash received" />
        <StatCard label="Commission Earned (4%)" value={fmtETB(p.totalCommissionEarned || 0)} sub="Accrued from payments" accent="#34d399" />
        <StatCard label="Commission Paid" value={fmtETB(p.commissionPaid || 0)} sub="Settled to date" />
        <StatCard label="Outstanding Commission" value={fmtETB(p.outstandingCommission || 0)} sub="Payable balance" accent="#fbbf24" />
      </div>

      {/* Performance Charts */}
      {Array.isArray(rep.monthlyTrends) && rep.monthlyTrends.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
          <div style={cardStyle}>
            <h3 style={cardTitleStyle}>Monthly Attributed Revenue vs Payments Collected (ETB)</h3>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={rep.monthlyTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="month" stroke="#9ca3af" fontSize={12} />
                  <YAxis stroke="#9ca3af" fontSize={12} />
                  <Tooltip contentStyle={{ background: '#141722', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8 }} />
                  <Legend />
                  <Bar dataKey="attributedRevenue" name="Attributed Orders" fill="#c87f3d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="paymentsCollected" name="Payments Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={cardStyle}>
            <h3 style={cardTitleStyle}>Monthly Commission Earned & Customer Acquisition</h3>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <LineChart data={rep.monthlyTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="month" stroke="#9ca3af" fontSize={12} />
                  <YAxis yAxisId="left" stroke="#9ca3af" fontSize={12} />
                  <YAxis yAxisId="right" orientation="right" stroke="#9ca3af" fontSize={12} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: '#141722', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8 }} />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="commissionEarned" name="Commission Earned (ETB)" stroke="#34d399" strokeWidth={2.5} />
                  <Line yAxisId="right" type="monotone" dataKey="customersAcquired" name="New Customers" stroke="#60a5fa" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Customer Portfolio */}
      <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.15rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Customer Portfolio ({rep.customerPortfolio?.length || 0})
          </h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}>Customer</th>
                <th style={thStyle}>Registered</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>Orders</th>
                <th style={thStyle}>Total Sales</th>
                <th style={thStyle}>Payments Collected</th>
                <th style={thStyle}>Last Activity</th>
              </tr>
            </thead>
            <tbody>
              {!rep.customerPortfolio || rep.customerPortfolio.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...tdStyle, textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    No customers attributed to this representative yet.
                  </td>
                </tr>
              ) : (
                rep.customerPortfolio.map((c: any) => (
                  <tr
                    key={c.id}
                    onClick={() => navigate(`/customers?search=${encodeURIComponent(c.customerId)}`)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.025)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={{ ...tdStyle, color: 'var(--text-primary)', fontWeight: 600 }}>
                      <div>{c.name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{c.customerId} · {c.city || c.phone}</div>
                    </td>
                    <td style={tdStyle}>{new Date(c.registrationDate).toLocaleDateString()}</td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: c.isActive ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
                          color: c.isActive ? '#34d399' : '#f87171',
                        }}
                      >
                        {c.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td style={tdStyle}>{c.orderCount}</td>
                    <td style={tdStyle}>{fmtETB(c.totalSales)}</td>
                    <td style={{ ...tdStyle, color: '#6ee7b7', fontWeight: 600 }}>{fmtETB(c.totalPaymentsCollected)}</td>
                    <td style={tdStyle}>
                      {c.lastActivityDate ? new Date(c.lastActivityDate).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Commission Payment History */}
      <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.15rem', borderBottom: '1px solid var(--border-subtle)' }}>
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Commission Settlement History ({rep.paymentHistory?.length || 0})
          </h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}>Settlement Ref</th>
                <th style={thStyle}>Date</th>
                <th style={thStyle}>Amount</th>
                <th style={thStyle}>Method</th>
                <th style={thStyle}>Reference</th>
                <th style={thStyle}>Recorded By</th>
                <th style={thStyle}>Notes</th>
              </tr>
            </thead>
            <tbody>
              {!rep.paymentHistory || rep.paymentHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...tdStyle, textAlign: 'center', padding: '1.8rem', color: 'var(--text-muted)' }}>
                    No commission payments recorded yet.
                  </td>
                </tr>
              ) : (
                rep.paymentHistory.map((p: any) => (
                  <tr key={p.id}>
                    <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#f1b87e' }}>{p.settlementNo}</td>
                    <td style={tdStyle}>{new Date(p.paymentDate).toLocaleDateString()}</td>
                    <td style={{ ...tdStyle, color: '#34d399', fontWeight: 700 }}>{fmtETB(p.totalAmount)}</td>
                    <td style={tdStyle}>{p.paymentMethod}</td>
                    <td style={tdStyle}>{p.reference || '—'}</td>
                    <td style={tdStyle}>{p.recorded_by?.name || '—'}</td>
                    <td style={tdStyle}>{p.notes || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Secure ID Document Modal */}
      {docModalOpen && docUrl && (
        <Modal
          open={docModalOpen}
          title={`Identification Document — ${rep.repCode}`}
          onClose={() => setDocModalOpen(false)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {docMime.includes('pdf') ? (
              <iframe src={docUrl} title="ID Document" style={{ width: '100%', height: 480, border: 'none', borderRadius: 8 }} />
            ) : (
              <img src={docUrl} alt="ID Document" style={{ maxWidth: '100%', maxHeight: 480, objectFit: 'contain', borderRadius: 8 }} />
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => handleViewDocument(true)} style={btnStyle}>
                Download File
              </button>
              <button onClick={() => setDocModalOpen(false)} style={btnStyle}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
      <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{value}</div>
    </div>
  );
}

function StatCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: string }) {
  return (
    <div style={{ padding: '0.9rem 1rem', borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--border-subtle)' }}>
      <div style={{ fontSize: '0.71rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>{label}</div>
      <div style={{ fontSize: '1.2rem', fontWeight: 800, color: accent || 'var(--text-primary)', margin: '4px 0 2px' }}>{value}</div>
      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{sub}</div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  padding: '1.1rem 1.2rem',
  borderRadius: 14,
  background: 'var(--bg-card)',
  border: '1px solid var(--border-subtle)',
};

const cardTitleStyle: React.CSSProperties = {
  margin: '0 0 0.85rem',
  fontSize: '0.95rem',
  fontWeight: 700,
  color: 'var(--text-primary)',
};

const btnStyle: React.CSSProperties = {
  padding: '0.48rem 0.9rem',
  borderRadius: 8,
  border: '1px solid var(--border-subtle)',
  background: 'rgba(255,255,255,0.05)',
  color: 'var(--text-primary)',
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
};
