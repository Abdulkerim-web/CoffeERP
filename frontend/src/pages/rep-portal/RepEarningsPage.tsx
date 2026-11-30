import React, { useState, useEffect } from 'react';
import api from '../../lib/api';

const fmtETB = (n: number) =>
  `ETB ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const thStyle: React.CSSProperties = {
  padding: '0.72rem 0.85rem',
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
  padding: '0.8rem 0.85rem',
  fontSize: '0.82rem',
  color: '#d1d5db',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

const STATUS_BADGES: Record<string, { bg: string; color: string; label: string }> = {
  UNPAID: { bg: 'rgba(245,158,11,0.16)', color: '#fbbf24', label: 'Unpaid' },
  PARTIALLY_PAID: { bg: 'rgba(59,130,246,0.16)', color: '#60a5fa', label: 'Partially Paid' },
  PAID: { bg: 'rgba(16,185,129,0.16)', color: '#34d399', label: 'Paid' },
  REVERSED: { bg: 'rgba(239,68,68,0.16)', color: '#f87171', label: 'Reversed' },
};

export default function RepEarningsPage() {
  const [tab, setTab] = useState<'ledger' | 'settlements'>('ledger');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadEarnings();
  }, [page, statusFilter, fromDate, toDate]);

  async function loadEarnings() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (statusFilter) params.set('status', statusFilter);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);

      const res = await api.get(`/rep-portal/earnings?${params.toString()}`);
      setData(res.data?.data ?? res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load commission earnings.');
    } finally {
      setLoading(false);
    }
  }

  const s = data?.summary || {};
  const ledgerRows = data?.ledger?.data || [];
  const ledgerTotal = data?.ledger?.meta?.total || 0;
  const settlements = data?.settlements || [];
  const totalPages = Math.max(1, Math.ceil(ledgerTotal / 20));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>My Earnings &amp; Commissions</h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#9ca3af' }}>
          Transparent view of your {s.commissionRatePercent ?? 4}% commission accruals and finance settlement payouts.
        </p>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', color: '#fca5a5', fontSize: '0.84rem' }}>
          {error}
        </div>
      )}

      {/* Earnings Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.9rem' }}>
        <StatCard label="Total Commission Earned" value={fmtETB(s.totalCommissionEarned || 0)} sub={`Rate: ${s.commissionRatePercent ?? 4}%`} accent="#60a5fa" />
        <StatCard label="Total Commission Paid" value={fmtETB(s.totalCommissionPaid || 0)} sub="Settled by Finance" accent="#34d399" />
        <StatCard label="Remaining Payable" value={fmtETB(s.outstandingCommission || 0)} sub="Outstanding balance" accent="#fbbf24" />
        <StatCard label="This Month Earned" value={fmtETB(s.currentPeriodCommission || 0)} sub="Current month accruals" accent="#e0a569" />
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 8 }}>
        <button
          onClick={() => setTab('ledger')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: 8,
            border: 'none',
            background: tab === 'ledger' ? 'rgba(200,127,61,0.22)' : 'transparent',
            color: tab === 'ledger' ? '#f8d2a7' : '#9ca3af',
            fontWeight: 700,
            fontSize: '0.84rem',
            cursor: 'pointer',
          }}
        >
          Commission Ledger ({ledgerTotal})
        </button>
        <button
          onClick={() => setTab('settlements')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: 8,
            border: 'none',
            background: tab === 'settlements' ? 'rgba(200,127,61,0.22)' : 'transparent',
            color: tab === 'settlements' ? '#f8d2a7' : '#9ca3af',
            fontWeight: 700,
            fontSize: '0.84rem',
            cursor: 'pointer',
          }}
        >
          Commission Payouts / Settlements ({settlements.length})
        </button>
      </div>

      {tab === 'ledger' ? (
        <>
          <div style={filterBarStyle}>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={selectStyle}>
              <option value="">All Statuses</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="REVERSED">Reversed</option>
            </select>
            <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} style={selectStyle} />
            <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} style={selectStyle} />
            {(statusFilter || fromDate || toDate) && (
              <button onClick={() => { setStatusFilter(''); setFromDate(''); setToDate(''); setPage(1); }} style={btnStyle}>
                Reset
              </button>
            )}
          </div>

          <div style={cardStyle}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Date Earned</th>
                    <th style={thStyle}>Commission Ref</th>
                    <th style={thStyle}>Customer</th>
                    <th style={thStyle}>Payment Ref</th>
                    <th style={thStyle}>Customer Paid</th>
                    <th style={thStyle}>Rate</th>
                    <th style={thStyle}>Earned</th>
                    <th style={thStyle}>Settled</th>
                    <th style={thStyle}>Remaining</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={10} style={{ ...tdStyle, textAlign: 'center', padding: '2rem' }}>Loading commission ledger...</td></tr>
                  ) : ledgerRows.length === 0 ? (
                    <tr><td colSpan={10} style={{ ...tdStyle, textAlign: 'center', padding: '2rem', color: '#8b92a5' }}>No commission records yet.</td></tr>
                  ) : (
                    ledgerRows.map((row: any) => {
                      const badge = STATUS_BADGES[row.status] || STATUS_BADGES.UNPAID;
                      return (
                        <tr key={row.id}>
                          <td style={tdStyle}>{new Date(row.paymentDate).toLocaleDateString()}</td>
                          <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#e0a569' }}>{row.commissionNo}</td>
                          <td style={{ ...tdStyle, color: '#fff', fontWeight: 600 }}>{row.customer?.name}</td>
                          <td style={{ ...tdStyle, fontFamily: 'monospace' }}>{row.payment_transaction?.paymentNo}</td>
                          <td style={tdStyle}>{fmtETB(row.paymentAmount)}</td>
                          <td style={tdStyle}>{(Number(row.commissionRate) * 100).toFixed(0)}%</td>
                          <td style={{ ...tdStyle, fontWeight: 700, color: '#fff' }}>{fmtETB(row.commissionAmount)}</td>
                          <td style={{ ...tdStyle, color: '#34d399' }}>{fmtETB(row.paidAmount)}</td>
                          <td style={{ ...tdStyle, color: row.outstandingAmount > 0 ? '#fbbf24' : '#9ca3af', fontWeight: 700 }}>
                            {fmtETB(row.outstandingAmount)}
                          </td>
                          <td style={tdStyle}>
                            <span style={{ padding: '3px 8px', borderRadius: 999, fontSize: '0.7rem', fontWeight: 700, background: badge.bg, color: badge.color }}>
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.8rem 1rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: '0.78rem', color: '#9ca3af' }}>Page {page} of {totalPages}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} style={btnStyle}>Prev</button>
                  <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} style={btnStyle}>Next</button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div style={cardStyle}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Settlement Date</th>
                  <th style={thStyle}>Settlement Ref</th>
                  <th style={thStyle}>Amount Paid</th>
                  <th style={thStyle}>Method</th>
                  <th style={thStyle}>Reference</th>
                  <th style={thStyle}>Allocated Commissions</th>
                  <th style={thStyle}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {settlements.length === 0 ? (
                  <tr><td colSpan={7} style={{ ...tdStyle, textAlign: 'center', padding: '2rem', color: '#8b92a5' }}>No commission settlements paid yet.</td></tr>
                ) : (
                  settlements.map((st: any) => (
                    <tr key={st.id}>
                      <td style={tdStyle}>{new Date(st.paymentDate).toLocaleDateString()}</td>
                      <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#34d399' }}>{st.settlementNo}</td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#34d399' }}>{fmtETB(st.totalAmount)}</td>
                      <td style={tdStyle}>{st.paymentMethod}</td>
                      <td style={tdStyle}>{st.reference || '—'}</td>
                      <td style={tdStyle}>
                        {st.allocations?.map((a: any) => (
                          <div key={a.id} style={{ fontSize: '0.76rem' }}>
                            <strong>{a.sales_commission?.commissionNo}</strong> ({a.sales_commission?.customer?.name}) — {fmtETB(a.allocatedAmount)}
                          </div>
                        ))}
                      </td>
                      <td style={tdStyle}>{st.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: string }) {
  return (
    <div style={{ padding: '0.95rem 1.05rem', borderRadius: 12, background: 'rgba(22, 25, 37, 0.88)', border: '1px solid rgba(255,255,255,0.08)' }}>
      <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: '#9ca3af' }}>{label}</div>
      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: accent || '#fff', margin: '5px 0 2px' }}>{value}</div>
      <div style={{ fontSize: '0.73rem', color: '#8b92a5' }}>{sub}</div>
    </div>
  );
}

const filterBarStyle: React.CSSProperties = {
  display: 'flex', gap: '0.7rem', flexWrap: 'wrap', alignItems: 'center',
  padding: '0.85rem 1rem', borderRadius: 12, background: 'rgba(22, 25, 37, 0.88)', border: '1px solid rgba(255,255,255,0.08)',
};
const cardStyle: React.CSSProperties = {
  background: 'rgba(22, 25, 37, 0.88)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, overflow: 'hidden',
};
const selectStyle: React.CSSProperties = {
  padding: '0.5rem 0.75rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.12)', background: '#161925', color: '#fff', fontSize: '0.83rem',
};
const btnStyle: React.CSSProperties = {
  padding: '0.5rem 0.9rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer',
};
