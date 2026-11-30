import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import Modal from '../components/Modal';
import { useAuthStore } from '../store/authStore';

interface SalesRepRow {
  id: string;
  repCode: string;
  fullName: string;
  phone: string;
  additionalContact?: string | null;
  address?: string | null;
  notes?: string | null;
  hasIdDocument: boolean;
  idDocumentName?: string | null;
  username?: string | null;
  accountStatus?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  registeredAt: string;
  customerCount: number;
  totalAttributedSales: number;
  totalPaymentsCollected: number;
  commissionEarned: number;
  commissionPaid: number;
  outstandingCommission: number;
}

const fmtETB = (n: number) =>
  `ETB ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const thStyle: React.CSSProperties = {
  padding: '0.75rem 0.9rem',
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
  padding: '0.85rem 0.9rem',
  fontSize: '0.84rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

export default function SalesRepresentativesPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'GENERAL_MANAGER' || user?.role === 'OPERATIONS_MANAGER';

  const [reps, setReps] = useState<SalesRepRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  // Create / Edit Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingRep, setEditingRep] = useState<SalesRepRow | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [additionalContact, setAdditionalContact] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [idFile, setIdFile] = useState<File | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    loadReps();
  }, [page, statusFilter, sortBy, order]);

  async function loadReps(customSearch?: string) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
        sortBy,
        order,
      });
      const q = customSearch !== undefined ? customSearch : search;
      if (q.trim()) params.set('search', q.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await api.get(`/sales-representatives?${params.toString()}`);
      const payload = res.data;
      setReps(Array.isArray(payload?.data) ? payload.data : []);
      setTotal(payload?.meta?.total ?? payload?.data?.length ?? 0);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load sales representatives.');
      setReps([]);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setEditingRep(null);
    setFullName('');
    setPhone('');
    setAdditionalContact('');
    setAddress('');
    setNotes('');
    setIdFile(null);
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFormError(null);
    setShowFormModal(true);
  }

  function openEditModal(rep: SalesRepRow, e: React.MouseEvent) {
    e.stopPropagation();
    setEditingRep(rep);
    setFullName(rep.fullName);
    setPhone(rep.phone);
    setAdditionalContact(rep.additionalContact || '');
    setAddress(rep.address || '');
    setNotes(rep.notes || '');
    setIdFile(null);
    setFormError(null);
    setShowFormModal(true);
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!fullName.trim() || !phone.trim()) {
      setFormError('Full name and phone number are required.');
      return;
    }

    if (!editingRep) {
      const cleanUser = username.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 3 || cleanUser.length > 40) {
        setFormError('Username must be between 3 and 40 characters.');
        return;
      }
      if (!/^[a-z0-9._-]+$/.test(cleanUser)) {
        setFormError('Username may only contain letters, numbers, dots, underscores, and hyphens.');
        return;
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setFormError('Password must be at least 8 characters and include at least one letter and one number.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Password and confirmation password do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingRep) {
        await api.put(`/sales-representatives/${editingRep.id}`, {
          fullName: fullName.trim(),
          phone: phone.trim(),
          additionalContact: additionalContact.trim() || null,
          address: address.trim() || null,
          notes: notes.trim() || null,
        });
        if (idFile) {
          const fd = new FormData();
          fd.append('file', idFile);
          await api.post(`/sales-representatives/${editingRep.id}/id-document`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        }
        setSuccess(`Updated ${editingRep.repCode} (${fullName.trim()}).`);
      } else {
        const fd = new FormData();
        fd.append('fullName', fullName.trim());
        fd.append('phone', phone.trim());
        fd.append('username', username.trim().toLowerCase());
        fd.append('password', password);
        fd.append('confirmPassword', confirmPassword);
        if (additionalContact.trim()) fd.append('additionalContact', additionalContact.trim());
        if (address.trim()) fd.append('address', address.trim());
        if (notes.trim()) fd.append('notes', notes.trim());
        if (idFile) fd.append('idDocument', idFile);

        const res = await api.post('/sales-representatives', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const created = res.data?.data;
        setSuccess(`Registered ${created?.repCode ?? 'new representative'} — ${fullName.trim()} (Username: ${created?.username ?? username.trim().toLowerCase()}).`);
      }

      setShowFormModal(false);
      await loadReps();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setFormError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to save sales representative.');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(rep: SalesRepRow, e: React.MouseEvent) {
    e.stopPropagation();
    const nextStatus = rep.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/sales-representatives/${rep.id}/status`, { status: nextStatus });
      setSuccess(`${rep.repCode} (${rep.fullName}) is now ${nextStatus}.`);
      await loadReps();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to update status.');
    }
  }

  const activeCount = reps.filter((r) => r.status === 'ACTIVE').length;
  const totalCustomers = reps.reduce((s, r) => s + r.customerCount, 0);
  const totalEarned = reps.reduce((s, r) => s + r.commissionEarned, 0);
  const totalOutstanding = reps.reduce((s, r) => s + r.outstandingCommission, 0);
  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Sales Representatives
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Manage external sales representatives, ID verification, customer portfolios, and 4% commission standings.
          </p>
        </div>
        {canManage && (
          <button
            onClick={openCreateModal}
            style={{
              padding: '0.65rem 1.2rem',
              borderRadius: 10,
              border: 'none',
              background: 'linear-gradient(135deg, #c87f3d, #9d5b24)',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.86rem',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(200,127,61,0.3)',
            }}
          >
            + Register Sales Representative
          </button>
        )}
      </div>

      {error && (
        <div style={{ padding: '0.8rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#fca5a5', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ padding: '0.8rem 1rem', borderRadius: 10, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#6ee7b7', fontSize: '0.85rem' }}>
          {success}
        </div>
      )}

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.9rem' }}>
        <KpiCard label="Total Representatives" value={String(total)} sub={`${activeCount} active on page`} />
        <KpiCard label="Attributed Customers" value={String(totalCustomers)} sub="Across listed reps" />
        <KpiCard label="Commission Earned (4%)" value={fmtETB(totalEarned)} sub="From collected payments" accent="#34d399" />
        <KpiCard label="Outstanding Commission" value={fmtETB(totalOutstanding)} sub="Payable balance" accent="#fbbf24" />
      </div>

      {/* Filters */}
      <div
        style={{
          display: 'flex',
          gap: '0.75rem',
          flexWrap: 'wrap',
          alignItems: 'center',
          padding: '0.9rem 1rem',
          borderRadius: 12,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setPage(1);
              loadReps(search);
            }
          }}
          placeholder="Search by ID (SR-001), name, or phone..."
          style={{
            flex: '1 1 240px',
            padding: '0.55rem 0.85rem',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'rgba(255,255,255,0.04)',
            color: 'var(--text-primary)',
            fontSize: '0.85rem',
          }}
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as any);
            setPage(1);
          }}
          style={{
            padding: '0.55rem 0.85rem',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: '#181b26',
            color: 'var(--text-primary)',
            fontSize: '0.84rem',
          }}
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>
        <select
          value={`${sortBy}:${order}`}
          onChange={(e) => {
            const [s, o] = e.target.value.split(':');
            setSortBy(s);
            setOrder(o as 'asc' | 'desc');
          }}
          style={{
            padding: '0.55rem 0.85rem',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: '#181b26',
            color: 'var(--text-primary)',
            fontSize: '0.84rem',
          }}
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="repCode:asc">Rep ID (A-Z)</option>
          <option value="fullName:asc">Name (A-Z)</option>
        </select>
        <button
          onClick={() => {
            setPage(1);
            loadReps(search);
          }}
          style={{
            padding: '0.55rem 1rem',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'rgba(255,255,255,0.06)',
            color: 'var(--text-primary)',
            fontSize: '0.84rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Search
        </button>
      </div>

      {/* Table */}
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 14,
          overflow: 'hidden',
        }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}>Sales Rep ID</th>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Phone</th>
                <th style={thStyle}>Customers</th>
                <th style={thStyle}>Attributed Sales</th>
                <th style={thStyle}>Commission Earned</th>
                <th style={thStyle}>Paid</th>
                <th style={thStyle}>Outstanding</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem' }}>
                    Loading sales representatives...
                  </td>
                </tr>
              ) : reps.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                    No sales representatives found. Click "Register Sales Representative" to add one.
                  </td>
                </tr>
              ) : (
                reps.map((rep) => (
                  <tr
                    key={rep.id}
                    onClick={() => navigate(`/sales-representatives/${rep.id}`)}
                    style={{ cursor: 'pointer', transition: 'background 0.15s' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.025)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '3px 9px',
                          borderRadius: 6,
                          background: 'rgba(200,127,61,0.16)',
                          border: '1px solid rgba(200,127,61,0.35)',
                          color: '#f1b87e',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          fontFamily: 'monospace',
                        }}
                      >
                        {rep.repCode}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 600, color: 'var(--text-primary)' }}>
                      <div>{rep.fullName}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {rep.username ? `@${rep.username}` : 'No login'}
                        {rep.hasIdDocument ? ' · ID Verified' : ''}
                      </div>
                    </td>
                    <td style={tdStyle}>{rep.phone}</td>
                    <td style={tdStyle}>{rep.customerCount}</td>
                    <td style={tdStyle}>{fmtETB(rep.totalAttributedSales)}</td>
                    <td style={{ ...tdStyle, color: '#6ee7b7', fontWeight: 600 }}>
                      {fmtETB(rep.commissionEarned)}
                    </td>
                    <td style={tdStyle}>{fmtETB(rep.commissionPaid)}</td>
                    <td style={{ ...tdStyle, color: rep.outstandingCommission > 0 ? '#fbbf24' : 'var(--text-muted)', fontWeight: 700 }}>
                      {fmtETB(rep.outstandingCommission)}
                    </td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: rep.status === 'ACTIVE' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                          color: rep.status === 'ACTIVE' ? '#34d399' : '#f87171',
                        }}
                      >
                        {rep.status}
                      </span>
                    </td>
                    <td style={tdStyle} onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => navigate(`/sales-representatives/${rep.id}`)}
                          style={actionBtnStyle}
                        >
                          Profile
                        </button>
                        {canManage && (
                          <>
                            <button onClick={(e) => openEditModal(rep, e)} style={actionBtnStyle}>
                              Edit
                            </button>
                            <button
                              onClick={(e) => toggleStatus(rep, e)}
                              style={{
                                ...actionBtnStyle,
                                color: rep.status === 'ACTIVE' ? '#fca5a5' : '#6ee7b7',
                              }}
                            >
                              {rep.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.8rem 1rem', borderTop: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} ({total} total)
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} style={actionBtnStyle}>
                Prev
              </button>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} style={actionBtnStyle}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Register / Edit Modal */}
      {showFormModal && (
        <Modal
          open={showFormModal}
          title={editingRep ? `Edit ${editingRep.repCode} — ${editingRep.fullName}` : 'Register Sales Representative'}
          onClose={() => setShowFormModal(false)}
        >
          <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {formError && (
              <div style={{ padding: '0.65rem 0.85rem', borderRadius: 8, background: 'rgba(239,68,68,0.14)', color: '#fca5a5', fontSize: '0.82rem' }}>
                {formError}
              </div>
            )}
            {!editingRep && (
              <div style={{ padding: '0.6rem 0.85rem', borderRadius: 8, background: 'rgba(200,127,61,0.1)', border: '1px solid rgba(200,127,61,0.25)', fontSize: '0.8rem', color: '#f1b87e' }}>
                A unique Sales Representative ID (e.g. <strong>SR-001</strong>) and portal login account will be created together.
              </div>
            )}
            <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#f1b87e', textTransform: 'uppercase', letterSpacing: '0.07em', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 4 }}>
              Section A — Representative Information
            </div>
            <div>
              <label style={modalLabelStyle}>Full Name *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Hana Mohammed"
                style={modalInputStyle}
              />
            </div>
            <div>
              <label style={modalLabelStyle}>Phone Number *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+251 91 122 3344"
                style={modalInputStyle}
              />
            </div>
            <div>
              <label style={modalLabelStyle}>
                Identification Card / Document {editingRep ? '(Upload to replace)' : '(JPEG, PNG, WEBP, PDF — max 5MB)'}
              </label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                onChange={(e) => setIdFile(e.target.files?.[0] || null)}
                style={{ ...modalInputStyle, padding: '0.45rem' }}
              />
            </div>
            <div>
              <label style={modalLabelStyle}>Additional Contact (Optional)</label>
              <input
                value={additionalContact}
                onChange={(e) => setAdditionalContact(e.target.value)}
                placeholder="Alternate phone or email"
                style={modalInputStyle}
              />
            </div>
            <div>
              <label style={modalLabelStyle}>Address (Optional)</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Sub-city, Woreda, City"
                style={modalInputStyle}
              />
            </div>
            <div>
              <label style={modalLabelStyle}>Notes (Optional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Territory or internal notes"
                style={modalInputStyle}
              />
            </div>

            {!editingRep && (
              <>
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '0.07em', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 4, marginTop: 4 }}>
                  Section B — Login Account Credentials
                </div>
                <div>
                  <label style={modalLabelStyle}>Username * (min 3 chars, letters/numbers/._-)</label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="e.g. hana.rep"
                    autoComplete="off"
                    style={modalInputStyle}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={modalLabelStyle}>Initial Password *</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        required
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 chars, letter + number"
                        autoComplete="new-password"
                        style={{ ...modalInputStyle, paddingRight: 48 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        style={{
                          position: 'absolute',
                          right: 6,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label style={modalLabelStyle}>Confirm Password *</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        required
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        autoComplete="new-password"
                        style={{ ...modalInputStyle, paddingRight: 48 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        style={{
                          position: 'absolute',
                          right: 6,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {showConfirmPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                </div>
                {confirmPassword && password !== confirmPassword && (
                  <div style={{ fontSize: '0.76rem', color: '#fca5a5' }}>
                    Passwords do not match.
                  </div>
                )}
              </>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                style={{ ...actionBtnStyle, padding: '0.55rem 1rem' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: '0.55rem 1.25rem',
                  borderRadius: 8,
                  border: 'none',
                  background: 'linear-gradient(135deg, #c87f3d, #9d5b24)',
                  color: '#fff',
                  fontWeight: 700,
                  cursor: submitting ? 'wait' : 'pointer',
                }}
              >
                {submitting ? 'Saving...' : editingRep ? 'Save Changes' : 'Register Representative'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: string }) {
  return (
    <div style={{ padding: '1rem 1.1rem', borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--border-subtle)' }}>
      <div style={{ fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: accent || 'var(--text-primary)', margin: '6px 0 2px' }}>
        {value}
      </div>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{sub}</div>
    </div>
  );
}

const actionBtnStyle: React.CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  border: '1px solid var(--border-subtle)',
  background: 'rgba(255,255,255,0.04)',
  color: 'var(--text-primary)',
  fontSize: '0.76rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const modalLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'var(--text-secondary)',
  marginBottom: 4,
};

const modalInputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '0.55rem 0.75rem',
  borderRadius: 8,
  border: '1px solid var(--border-subtle)',
  background: 'rgba(255,255,255,0.04)',
  color: 'var(--text-primary)',
  fontSize: '0.85rem',
};
