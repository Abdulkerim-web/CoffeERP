import React, { useState, useEffect } from 'react';
import api from '../../lib/api';
import Modal from '../../components/Modal';

const fmtETB = (n: number) =>
  `ETB ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const thStyle: React.CSSProperties = {
  padding: '0.72rem 0.9rem',
  textAlign: 'left',
  fontSize: '0.7rem',
  fontWeight: 700,
  color: '#9ca3af',
  textTransform: 'uppercase',
  letterSpacing: '0.07em',
  borderBottom: '1px solid rgba(255,255,255,0.08)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.8rem 0.9rem',
  fontSize: '0.83rem',
  color: '#d1d5db',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

export default function RepCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    loadCustomers();
  }, [page, statusFilter, sortBy, order]);

  async function loadCustomers(customSearch?: string) {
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

      const res = await api.get(`/rep-portal/customers?${params.toString()}`);
      setCustomers(Array.isArray(res.data?.data) ? res.data.data : []);
      setTotal(res.data?.meta?.total ?? 0);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load your customers.');
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }

  async function openCustomerDetail(id: string) {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await api.get(`/rep-portal/customers/${id}`);
      setDetail(res.data?.data ?? res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load customer detail.');
      setDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>My Customers</h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#9ca3af' }}>
          Customers attributed to your Sales Representative ID. Click any customer to view their order history and payment status.
        </p>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', color: '#fca5a5', fontSize: '0.84rem' }}>
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div style={filterBarStyle}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setPage(1);
              loadCustomers(search);
            }
          }}
          placeholder="Search customer name, code, city, phone..."
          style={inputStyle}
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as any);
            setPage(1);
          }}
          style={selectStyle}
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
          style={selectStyle}
        >
          <option value="createdAt:desc">Newest Registered</option>
          <option value="name:asc">Name (A-Z)</option>
          <option value="customerId:asc">Code (A-Z)</option>
        </select>
        <button
          onClick={() => {
            setPage(1);
            loadCustomers(search);
          }}
          style={btnStyle}
        >
          Search
        </button>
      </div>

      {/* Customers Table */}
      <div style={tableCardStyle}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thStyle}>Customer</th>
                <th style={thStyle}>Contact</th>
                <th style={thStyle}>Registered</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>Orders</th>
                <th style={thStyle}>Total Sales</th>
                <th style={thStyle}>Paid</th>
                <th style={thStyle}>Last Order</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem' }}>
                    Loading your customer portfolio...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem', color: '#8b92a5' }}>
                    No attributed customers yet. Share your Sales Rep ID with prospective customers when they register.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openCustomerDetail(c.id)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={{ ...tdStyle, color: '#fff', fontWeight: 600 }}>
                      <div>{c.name}</div>
                      <div style={{ fontSize: '0.72rem', color: '#e0a569', fontFamily: 'monospace' }}>
                        {c.customerId} {c.businessType ? `· ${c.businessType}` : ''}
                      </div>
                    </td>
                    <td style={tdStyle}>
                      <div>{c.phone}</div>
                      <div style={{ fontSize: '0.73rem', color: '#9ca3af' }}>{c.city || '—'}</div>
                    </td>
                    <td style={tdStyle}>{new Date(c.registrationDate).toLocaleDateString()}</td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: c.isActive ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                          color: c.isActive ? '#34d399' : '#f87171',
                        }}
                      >
                        {c.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td style={tdStyle}>{c.orderCount}</td>
                    <td style={{ ...tdStyle, fontWeight: 600, color: '#fff' }}>{fmtETB(c.totalSales)}</td>
                    <td style={{ ...tdStyle, color: '#34d399', fontWeight: 600 }}>{fmtETB(c.totalPaid)}</td>
                    <td style={tdStyle}>
                      {c.mostRecentOrderDate ? new Date(c.mostRecentOrderDate).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.8rem 1rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <span style={{ fontSize: '0.78rem', color: '#9ca3af' }}>
              Page {page} of {totalPages} ({total} customers)
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} style={btnStyle}>
                Prev
              </button>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} style={btnStyle}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Customer Detail Modal */}
      {detailModalOpen && (
        <Modal
          open={detailModalOpen}
          title={detail ? `${detail.name} (${detail.customerId})` : 'Customer Details'}
          onClose={() => setDetailModalOpen(false)}
        >
          {detailLoading ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#9ca3af' }}>Loading customer portfolio...</div>
          ) : detail ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.84rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, padding: '0.75rem', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                <div><span style={{ color: '#9ca3af' }}>Contact:</span> <strong>{detail.contactPerson || '—'}</strong></div>
                <div><span style={{ color: '#9ca3af' }}>Phone:</span> <strong>{detail.phone}</strong></div>
                <div><span style={{ color: '#9ca3af' }}>City:</span> <strong>{detail.city || '—'}</strong></div>
                <div><span style={{ color: '#9ca3af' }}>Registered:</span> <strong>{new Date(detail.registrationDate).toLocaleDateString()}</strong></div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                <div style={miniStatStyle}>
                  <div style={{ fontSize: '0.68rem', color: '#9ca3af' }}>TOTAL ORDERS</div>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#fff' }}>{detail.summary?.totalOrders ?? 0}</div>
                </div>
                <div style={miniStatStyle}>
                  <div style={{ fontSize: '0.68rem', color: '#9ca3af' }}>TOTAL SALES</div>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#e0a569' }}>{fmtETB(detail.summary?.totalSales ?? 0)}</div>
                </div>
                <div style={miniStatStyle}>
                  <div style={{ fontSize: '0.68rem', color: '#9ca3af' }}>PAID</div>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#34d399' }}>{fmtETB(detail.summary?.totalPaid ?? 0)}</div>
                </div>
              </div>

              <div>
                <div style={{ fontWeight: 700, marginBottom: 6, color: '#fff' }}>Order History</div>
                {!detail.orders?.length ? (
                  <div style={{ color: '#9ca3af', fontSize: '0.82rem' }}>No orders placed yet.</div>
                ) : (
                  <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {detail.orders.map((o: any) => (
                      <div key={o.id} style={{ padding: '0.55rem 0.7rem', borderRadius: 8, background: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#fff' }}>{o.orderNo} · {o.status}</div>
                          <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                            {new Date(o.orderDate).toLocaleDateString()} · Payment: {o.paymentStatus}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, color: '#e0a569' }}>{fmtETB(o.totalAmount)}</div>
                          <div style={{ fontSize: '0.72rem', color: '#34d399' }}>Paid: {fmtETB(o.paidAmount)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </Modal>
      )}
    </div>
  );
}

const filterBarStyle: React.CSSProperties = {
  display: 'flex',
  gap: '0.7rem',
  flexWrap: 'wrap',
  alignItems: 'center',
  padding: '0.85rem 1rem',
  borderRadius: 12,
  background: 'rgba(22, 25, 37, 0.88)',
  border: '1px solid rgba(255,255,255,0.08)',
};

const tableCardStyle: React.CSSProperties = {
  background: 'rgba(22, 25, 37, 0.88)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 14,
  overflow: 'hidden',
};

const inputStyle: React.CSSProperties = {
  flex: '1 1 220px',
  padding: '0.5rem 0.8rem',
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'rgba(255,255,255,0.04)',
  color: '#fff',
  fontSize: '0.84rem',
};

const selectStyle: React.CSSProperties = {
  padding: '0.5rem 0.75rem',
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.12)',
  background: '#161925',
  color: '#fff',
  fontSize: '0.83rem',
};

const btnStyle: React.CSSProperties = {
  padding: '0.5rem 0.9rem',
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.06)',
  color: '#fff',
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const miniStatStyle: React.CSSProperties = {
  padding: '0.6rem 0.75rem',
  borderRadius: 8,
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.06)',
};
