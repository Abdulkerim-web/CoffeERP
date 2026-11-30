import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import Modal from '../components/Modal';
import { useAuthStore } from '../store/authStore';

const fmtETB = (n: number) =>
  `ETB ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const thStyle: React.CSSProperties = {
  padding: '0.72rem 0.85rem',
  textAlign: 'left',
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.07em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.8rem 0.85rem',
  fontSize: '0.82rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

const STATUS_BADGES: Record<string, { bg: string; color: string; label: string }> = {
  UNPAID: { bg: 'rgba(245,158,11,0.16)', color: '#fbbf24', label: 'UNPAID' },
  PARTIALLY_PAID: { bg: 'rgba(59,130,246,0.16)', color: '#60a5fa', label: 'PARTIALLY PAID' },
  PAID: { bg: 'rgba(16,185,129,0.16)', color: '#34d399', label: 'PAID' },
  REVERSED: { bg: 'rgba(239,68,68,0.16)', color: '#f87171', label: 'REVERSED' },
};

export default function SalesCommissionsPage() {
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const canPay = user?.role === 'GENERAL_MANAGER' || user?.role === 'ACCOUNTANT';

  const [tab, setTab] = useState<'ledger' | 'history'>('ledger');
  const [dashboard, setDashboard] = useState<any>(null);
  const [reps, setReps] = useState<any[]>([]);

  // Ledger state
  const [ledger, setLedger] = useState<any[]>([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [repFilter, setRepFilter] = useState(searchParams.get('repId') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // History state
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentsTotal, setPaymentsTotal] = useState(0);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsLoading, setPaymentsLoading] = useState(false);

  // Detail modals
  const [selectedCommission, setSelectedCommission] = useState<any>(null);
  const [selectedSettlement, setSelectedSettlement] = useState<any>(null);

  // Pay Commission Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payRepId, setPayRepId] = useState('');
  const [repOutstandingList, setRepOutstandingList] = useState<any[]>([]);
  const [repTotalOutstanding, setRepTotalOutstanding] = useState(0);
  const [loadingOutstanding, setLoadingOutstanding] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payReference, setPayReference] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadDashboard();
    loadRepsList();
  }, []);

  useEffect(() => {
    if (tab === 'ledger') loadLedger();
    else loadPayments();
  }, [tab, ledgerPage, paymentsPage, repFilter, statusFilter, fromDate, toDate]);

  async function loadDashboard() {
    try {
      const res = await api.get('/sales-commissions/dashboard');
      setDashboard(res.data?.data ?? res.data);
    } catch {
      // handled gracefully
    }
  }

  async function loadRepsList() {
    try {
      const res = await api.get('/sales-representatives?limit=100');
      setReps(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setReps([]);
    }
  }

  async function loadLedger(customSearch?: string) {
    setLedgerLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(ledgerPage),
        limit: '20',
      });
      const q = customSearch !== undefined ? customSearch : search;
      if (q.trim()) params.set('search', q.trim());
      if (repFilter) params.set('salesRepresentativeId', repFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);

      const res = await api.get(`/sales-commissions/ledger?${params.toString()}`);
      setLedger(Array.isArray(res.data?.data) ? res.data.data : []);
      setLedgerTotal(res.data?.meta?.total ?? 0);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load commission ledger.');
      setLedger([]);
    } finally {
      setLedgerLoading(false);
    }
  }

  async function loadPayments() {
    setPaymentsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(paymentsPage),
        limit: '20',
      });
      if (repFilter) params.set('salesRepresentativeId', repFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await api.get(`/sales-commissions/payments?${params.toString()}`);
      setPayments(Array.isArray(res.data?.data) ? res.data.data : []);
      setPaymentsTotal(res.data?.meta?.total ?? 0);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load commission payment history.');
      setPayments([]);
    } finally {
      setPaymentsLoading(false);
    }
  }

  async function openPayModal(preselectedRepId?: string) {
    setPayError(null);
    setPayAmount('');
    setPayMethod('BANK_TRANSFER');
    setPayReference('');
    setPayNotes('');
    setSelectedIds([]);
    setRepOutstandingList([]);
    setRepTotalOutstanding(0);
    const initialRep = preselectedRepId || repFilter || '';
    setPayRepId(initialRep);
    setPayModalOpen(true);
    if (initialRep) {
      await fetchRepOutstanding(initialRep);
    }
  }

  async function fetchRepOutstanding(rid: string) {
    if (!rid) {
      setRepOutstandingList([]);
      setRepTotalOutstanding(0);
      setSelectedIds([]);
      return;
    }
    setLoadingOutstanding(true);
    setPayError(null);
    try {
      const res = await api.get(`/sales-commissions/representatives/${rid}/outstanding`);
      const d = res.data?.data ?? res.data;
      const list = Array.isArray(d?.commissions) ? d.commissions : [];
      setRepOutstandingList(list);
      setRepTotalOutstanding(Number(d?.totalOutstanding || 0));
      setSelectedIds(list.map((c: any) => c.id));
      setPayAmount(d?.totalOutstanding ? String(d.totalOutstanding) : '');
    } catch (err: any) {
      setPayError(err?.response?.data?.message ?? 'Failed to load outstanding commissions.');
    } finally {
      setLoadingOutstanding(false);
    }
  }

  function toggleCommissionSelection(cid: string) {
    setSelectedIds((prev) => {
      const next = prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid];
      const sum = repOutstandingList
        .filter((c) => next.includes(c.id))
        .reduce((s, c) => s + Number(c.outstandingAmount), 0);
      setPayAmount(sum > 0 ? sum.toFixed(2) : '');
      return next;
    });
  }

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (paying) return;
    setPayError(null);

    const amt = Number(payAmount);
    if (!payRepId) {
      setPayError('Please select a sales representative.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Payment amount must be greater than zero.');
      return;
    }

    const selectedRows = repOutstandingList.filter((c) => selectedIds.includes(c.id));
    const maxForSelection =
      selectedRows.length > 0
        ? selectedRows.reduce((s, c) => s + Number(c.outstandingAmount), 0)
        : repTotalOutstanding;

    if (amt > maxForSelection + 0.01) {
      setPayError(`Amount (ETB ${amt.toFixed(2)}) exceeds selected outstanding commission (ETB ${maxForSelection.toFixed(2)}).`);
      return;
    }

    // Build explicit allocations across selected rows FIFO
    let allocations: Array<{ salesCommissionId: string; amount: number }> | undefined;
    if (selectedRows.length > 0) {
      let remaining = Math.round(amt * 100);
      allocations = [];
      for (const row of selectedRows) {
        if (remaining <= 0) break;
        const rowOutCents = Math.round(Number(row.outstandingAmount) * 100);
        const takeCents = Math.min(remaining, rowOutCents);
        if (takeCents > 0) {
          allocations.push({ salesCommissionId: row.id, amount: takeCents / 100 });
          remaining -= takeCents;
        }
      }
    }

    setPaying(true);
    try {
      const res = await api.post('/sales-commissions/pay', {
        salesRepresentativeId: payRepId,
        totalAmount: Number(amt.toFixed(2)),
        paymentMethod: payMethod,
        reference: payReference.trim() || undefined,
        notes: payNotes.trim() || undefined,
        allocations,
      });
      const created = res.data?.data;
      setSuccess(`Recorded commission payment ${created?.settlementNo ?? ''} for ${fmtETB(amt)}.`);
      setPayModalOpen(false);
      await Promise.all([loadDashboard(), loadLedger(), loadPayments()]);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setPayError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to record commission payment.');
    } finally {
      setPaying(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Sales Commission Management
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Track {dashboard?.commissionRatePercent ?? 4}% commissions accrued on collected customer payments and manage settlements.
          </p>
        </div>
        {canPay && (
          <button
            onClick={() => openPayModal()}
            style={{
              padding: '0.65rem 1.25rem',
              borderRadius: 10,
              border: 'none',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.86rem',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(16,185,129,0.28)',
            }}
          >
            + Pay Commission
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

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.9rem' }}>
        <KpiCard
          label="Attributed Customer Sales"
          value={fmtETB(dashboard?.totalAttributedCustomerSales || 0)}
          sub={`${dashboard?.attributedCustomersCount ?? 0} attributed customers`}
        />
        <KpiCard
          label="Attributed Payments Collected"
          value={fmtETB(dashboard?.totalAttributedPaymentsCollected || 0)}
          sub="Eligible cash received"
        />
        <KpiCard
          label={`Commission Accrued (${dashboard?.commissionRatePercent ?? 4}%)`}
          value={fmtETB(dashboard?.totalCommissionAccrued || 0)}
          sub="Earned on payments"
          accent="#60a5fa"
        />
        <KpiCard
          label="Commission Paid"
          value={fmtETB(dashboard?.totalCommissionPaid || 0)}
          sub="Settled to representatives"
          accent="#34d399"
        />
        <KpiCard
          label="Outstanding Commission"
          value={fmtETB(dashboard?.totalCommissionOutstanding || 0)}
          sub={`${dashboard?.repsWithOutstandingBalance ?? 0} reps with balance`}
          accent="#fbbf24"
        />
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
        <button
          onClick={() => setTab('ledger')}
          style={{
            padding: '0.5rem 1.05rem',
            borderRadius: 8,
            border: 'none',
            background: tab === 'ledger' ? 'rgba(200,127,61,0.22)' : 'transparent',
            color: tab === 'ledger' ? '#f1b87e' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
          }}
        >
          Commission Ledger ({ledgerTotal})
        </button>
        <button
          onClick={() => setTab('history')}
          style={{
            padding: '0.5rem 1.05rem',
            borderRadius: 8,
            border: 'none',
            background: tab === 'history' ? 'rgba(200,127,61,0.22)' : 'transparent',
            color: tab === 'history' ? '#f1b87e' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
          }}
        >
          Settlement Payment History ({paymentsTotal})
        </button>
      </div>

      {/* Filter Bar */}
      <div
        style={{
          display: 'flex',
          gap: '0.7rem',
          flexWrap: 'wrap',
          alignItems: 'center',
          padding: '0.85rem 1rem',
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
              setLedgerPage(1);
              if (tab === 'ledger') loadLedger(search);
              else loadPayments();
            }
          }}
          placeholder="Search ref, rep ID, customer, payment, invoice..."
          style={filterInputStyle}
        />
        <select
          value={repFilter}
          onChange={(e) => {
            setRepFilter(e.target.value);
            setLedgerPage(1);
            setPaymentsPage(1);
          }}
          style={filterSelectStyle}
        >
          <option value="">All Representatives</option>
          {reps.map((r) => (
            <option key={r.id} value={r.id}>
              {r.repCode} — {r.fullName}
            </option>
          ))}
        </select>
        {tab === 'ledger' && (
          <>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setLedgerPage(1);
              }}
              style={filterSelectStyle}
            >
              <option value="">All Statuses</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="REVERSED">Reversed</option>
            </select>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={filterSelectStyle} />
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} style={filterSelectStyle} />
          </>
        )}
        <button
          onClick={() => {
            if (tab === 'ledger') loadLedger(search);
            else loadPayments();
          }}
          style={btnStyle}
        >
          Apply
        </button>
      </div>

      {/* Ledger Table */}
      {tab === 'ledger' ? (
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 14, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Commission Ref</th>
                  <th style={thStyle}>Rep ID</th>
                  <th style={thStyle}>Sales Rep</th>
                  <th style={thStyle}>Customer</th>
                  <th style={thStyle}>Payment Ref</th>
                  <th style={thStyle}>Invoice Ref</th>
                  <th style={thStyle}>Payment Date</th>
                  <th style={thStyle}>Payment Amt</th>
                  <th style={thStyle}>Rate</th>
                  <th style={thStyle}>Commission</th>
                  <th style={thStyle}>Paid</th>
                  <th style={thStyle}>Outstanding</th>
                  <th style={thStyle}>Status</th>
                </tr>
              </thead>
              <tbody>
                {ledgerLoading ? (
                  <tr>
                    <td colSpan={13} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem' }}>
                      Loading commission ledger...
                    </td>
                  </tr>
                ) : ledger.length === 0 ? (
                  <tr>
                    <td colSpan={13} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                      No commission accruals found. Commissions are automatically generated when attributed customers make payments.
                    </td>
                  </tr>
                ) : (
                  ledger.map((row) => {
                    const badge = STATUS_BADGES[row.status] || STATUS_BADGES.UNPAID;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedCommission(row)}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.025)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#f1b87e' }}>{row.commissionNo}</td>
                        <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700 }}>{row.sales_representative?.repCode}</td>
                        <td style={{ ...tdStyle, color: 'var(--text-primary)', fontWeight: 600 }}>{row.sales_representative?.fullName}</td>
                        <td style={tdStyle}>{row.customer?.name}</td>
                        <td style={{ ...tdStyle, fontFamily: 'monospace' }}>{row.payment_transaction?.paymentNo}</td>
                        <td style={{ ...tdStyle, fontFamily: 'monospace' }}>{row.receivable?.invoiceNo}</td>
                        <td style={tdStyle}>{new Date(row.paymentDate).toLocaleDateString()}</td>
                        <td style={tdStyle}>{fmtETB(row.paymentAmount)}</td>
                        <td style={tdStyle}>{(Number(row.commissionRate) * 100).toFixed(0)}%</td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>{fmtETB(row.commissionAmount)}</td>
                        <td style={{ ...tdStyle, color: '#34d399' }}>{fmtETB(row.paidAmount)}</td>
                        <td style={{ ...tdStyle, color: row.outstandingAmount > 0 ? '#fbbf24' : 'var(--text-muted)', fontWeight: 700 }}>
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
        </div>
      ) : (
        /* Settlement History Table */
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 14, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Settlement Ref</th>
                  <th style={thStyle}>Date</th>
                  <th style={thStyle}>Sales Rep</th>
                  <th style={thStyle}>Amount Paid</th>
                  <th style={thStyle}>Method</th>
                  <th style={thStyle}>Reference</th>
                  <th style={thStyle}>Recorded By</th>
                  <th style={thStyle}>Commissions Settled</th>
                </tr>
              </thead>
              <tbody>
                {paymentsLoading ? (
                  <tr>
                    <td colSpan={8} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem' }}>
                      Loading settlement history...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ ...tdStyle, textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                      No commission settlements recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setSelectedSettlement(p)}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.025)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#34d399' }}>{p.settlementNo}</td>
                      <td style={tdStyle}>{new Date(p.paymentDate).toLocaleDateString()}</td>
                      <td style={{ ...tdStyle, color: 'var(--text-primary)', fontWeight: 600 }}>
                        {p.sales_representative?.repCode} — {p.sales_representative?.fullName}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#34d399' }}>{fmtETB(p.totalAmount)}</td>
                      <td style={tdStyle}>{p.paymentMethod}</td>
                      <td style={tdStyle}>{p.reference || '—'}</td>
                      <td style={tdStyle}>{p.recorded_by?.name || '—'}</td>
                      <td style={tdStyle}>{p.allocations?.length || 0} entries</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pay Commission Modal */}
      {payModalOpen && (
        <Modal open={payModalOpen} title="Pay Sales Commission" onClose={() => setPayModalOpen(false)}>
          <form onSubmit={handleConfirmPayment} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {payError && (
              <div style={{ padding: '0.65rem 0.85rem', borderRadius: 8, background: 'rgba(239,68,68,0.14)', color: '#fca5a5', fontSize: '0.82rem' }}>
                {payError}
              </div>
            )}

            <div>
              <label style={modalLabelStyle}>Sales Representative *</label>
              <select
                required
                value={payRepId}
                onChange={(e) => {
                  setPayRepId(e.target.value);
                  fetchRepOutstanding(e.target.value);
                }}
                style={{ ...modalInputStyle, background: '#181b26' }}
              >
                <option value="">Select a representative...</option>
                {reps.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.repCode} — {r.fullName} ({r.status}) — Outstanding: {fmtETB(r.outstandingCommission)}
                  </option>
                ))}
              </select>
            </div>

            {loadingOutstanding && <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Loading unpaid commissions...</div>}

            {payRepId && !loadingOutstanding && (
              <div style={{ padding: '0.7rem 0.85rem', borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.82rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Total Outstanding Commission:</span>
                  <strong style={{ color: '#fbbf24' }}>{fmtETB(repTotalOutstanding)}</strong>
                </div>
                {repOutstandingList.length === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No unpaid commission entries for this representative.</div>
                ) : (
                  <div style={{ maxHeight: 170, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {repOutstandingList.map((c) => (
                      <label
                        key={c.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.78rem',
                          padding: '4px 6px',
                          borderRadius: 6,
                          background: selectedIds.includes(c.id) ? 'rgba(16,185,129,0.1)' : 'transparent',
                          cursor: 'pointer',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(c.id)}
                            onChange={() => toggleCommissionSelection(c.id)}
                          />
                          <span>
                            <strong>{c.commissionNo}</strong> · {c.customer?.name} ({c.receivable?.invoiceNo})
                          </span>
                        </span>
                        <span style={{ fontWeight: 700, color: '#fbbf24' }}>{fmtETB(c.outstandingAmount)}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={modalLabelStyle}>Payment Amount (ETB) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="0.00"
                  style={modalInputStyle}
                />
              </div>
              <div>
                <label style={modalLabelStyle}>Payment Method *</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} style={{ ...modalInputStyle, background: '#181b26' }}>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="MOBILE_MONEY">Mobile Money / Telebirr</option>
                </select>
              </div>
            </div>

            <div>
              <label style={modalLabelStyle}>Transaction / Reference Number</label>
              <input
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="e.g. FT-2026-00912"
                style={modalInputStyle}
              />
            </div>

            <div>
              <label style={modalLabelStyle}>Notes (Optional)</label>
              <textarea
                rows={2}
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Settlement remarks..."
                style={modalInputStyle}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
              <button type="button" onClick={() => setPayModalOpen(false)} style={btnStyle}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={paying || repTotalOutstanding <= 0}
                style={{
                  padding: '0.55rem 1.25rem',
                  borderRadius: 8,
                  border: 'none',
                  background: paying ? '#065f46' : 'linear-gradient(135deg, #10b981, #059669)',
                  color: '#fff',
                  fontWeight: 700,
                  cursor: paying ? 'wait' : 'pointer',
                }}
              >
                {paying ? 'Recording...' : 'Confirm Commission Payment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Commission Detail Modal */}
      {selectedCommission && (
        <Modal
          open={Boolean(selectedCommission)}
          title={`Commission ${selectedCommission.commissionNo}`}
          onClose={() => setSelectedCommission(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.84rem' }}>
            <div><strong>Sales Rep:</strong> {selectedCommission.sales_representative?.repCode} — {selectedCommission.sales_representative?.fullName}</div>
            <div><strong>Customer:</strong> {selectedCommission.customer?.name} ({selectedCommission.customer?.customerId})</div>
            <div><strong>Customer Payment:</strong> {selectedCommission.payment_transaction?.paymentNo} ({fmtETB(selectedCommission.paymentAmount)})</div>
            <div><strong>Invoice:</strong> {selectedCommission.receivable?.invoiceNo}</div>
            <div><strong>Commission ({(Number(selectedCommission.commissionRate) * 100).toFixed(0)}%):</strong> {fmtETB(selectedCommission.commissionAmount)}</div>
            <div><strong>Paid:</strong> {fmtETB(selectedCommission.paidAmount)} · <strong>Outstanding:</strong> {fmtETB(selectedCommission.outstandingAmount)}</div>
            <div><strong>Status:</strong> {selectedCommission.status}</div>
          </div>
        </Modal>
      )}

      {/* Settlement Detail Modal */}
      {selectedSettlement && (
        <Modal
          open={Boolean(selectedSettlement)}
          title={`Settlement ${selectedSettlement.settlementNo}`}
          onClose={() => setSelectedSettlement(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.84rem' }}>
            <div><strong>Representative:</strong> {selectedSettlement.sales_representative?.repCode} — {selectedSettlement.sales_representative?.fullName}</div>
            <div><strong>Total Paid:</strong> {fmtETB(selectedSettlement.totalAmount)}</div>
            <div><strong>Method:</strong> {selectedSettlement.paymentMethod} · <strong>Ref:</strong> {selectedSettlement.reference || '—'}</div>
            <div><strong>Recorded By:</strong> {selectedSettlement.recorded_by?.name || '—'} on {new Date(selectedSettlement.paymentDate).toLocaleString()}</div>
            {selectedSettlement.notes && <div><strong>Notes:</strong> {selectedSettlement.notes}</div>}
            <div style={{ marginTop: 6 }}>
              <strong>Allocated Commissions:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {selectedSettlement.allocations?.map((a: any) => (
                  <li key={a.id}>
                    {a.sales_commission?.commissionNo} ({a.sales_commission?.customer?.name}) — {fmtETB(a.allocatedAmount)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: string }) {
  return (
    <div style={{ padding: '0.95rem 1.05rem', borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--border-subtle)' }}>
      <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: accent || 'var(--text-primary)', margin: '5px 0 2px' }}>
        {value}
      </div>
      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{sub}</div>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  padding: '0.5rem 0.95rem',
  borderRadius: 8,
  border: '1px solid var(--border-subtle)',
  background: 'rgba(255,255,255,0.05)',
  color: 'var(--text-primary)',
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const filterInputStyle: React.CSSProperties = {
  flex: '1 1 210px',
  padding: '0.5rem 0.8rem',
  borderRadius: 8,
  border: '1px solid var(--border-subtle)',
  background: 'rgba(255,255,255,0.04)',
  color: 'var(--text-primary)',
  fontSize: '0.84rem',
};

const filterSelectStyle: React.CSSProperties = {
  padding: '0.5rem 0.75rem',
  borderRadius: 8,
  border: '1px solid var(--border-subtle)',
  background: '#181b26',
  color: 'var(--text-primary)',
  fontSize: '0.83rem',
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
  fontSize: '0.84rem',
};
