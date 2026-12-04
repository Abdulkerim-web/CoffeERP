import React, { useState, useEffect } from 'react';
import Modal, { SubmitBtn, Badge } from '../components/Modal';
import api from '../lib/api';
import { exportPaymentsPDF } from '../utils/pdfExport';
import ChapaTransactionsTab from '../components/payments/ChapaTransactionsTab';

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

export default function PaymentsPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'receivables' | 'payables' | 'aging' | 'treasury' | 'finance_queue' | 'chapa'>('overview');
  const [receivables, setReceivables] = useState<any[]>([]);
  const [payables, setPayables] = useState<any[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<any[]>([]);
  const [approvedSubmissions, setApprovedSubmissions] = useState<any[]>([]);
  const [postTarget, setPostTarget] = useState<any | null>(null);
  const [postBankId, setPostBankId] = useState('');
  const [postNotes, setPostNotes] = useState('');
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [arAging, setArAging] = useState<any>(null);
  const [apAging, setApAging] = useState<any>(null);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchAR, setSearchAR] = useState('');
  const [statusFilterAR, setStatusFilterAR] = useState('ALL');
  const [searchAP, setSearchAP] = useState('');
  const [statusFilterAP, setStatusFilterAP] = useState('ALL');

  // Customer Payment Modal State
  const [openCustomerModal, setOpenCustomerModal] = useState(false);
  const [selectedReceivable, setSelectedReceivable] = useState<any>(null);
  const [customerPaymentForm, setCustomerPaymentForm] = useState({
    amount: '',
    method: 'BANK_TRANSFER',
    bankAccountId: '',
    reference: '',
    notes: '',
  });

  // Supplier Payment Modal State
  const [openSupplierModal, setOpenSupplierModal] = useState(false);
  const [selectedPayable, setSelectedPayable] = useState<any>(null);
  const [supplierPaymentForm, setSupplierPaymentForm] = useState({
    amount: '',
    method: 'BANK_TRANSFER',
    bankAccountId: '',
    reference: '',
    paymentDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [rDash, rRec, rPay, rSupPay, rFinQueue, rArAging, rApAging, rBanks] = await Promise.all([
        api.get('/payments/dashboard').catch(() => ({ data: { data: null } })),
        api.get('/payments?limit=100').catch(() => ({ data: { data: [] } })),
        api.get('/payments/payables/all?limit=100').catch(() => ({ data: { data: [] } })),
        api.get('/payments/supplier-payments?limit=100').catch(() => ({ data: { data: { data: [] } } })),
        api.get('/fulfillment/payment-submissions?status=APPROVED_FOR_FINANCE').catch(() => ({ data: { data: [] } })),
        api.get('/payments/aging').catch(() => ({ data: { data: null } })),
        api.get('/payments/payables/aging').catch(() => ({ data: { data: null } })),
        api.get('/banking/accounts').catch(() => ({ data: { data: [] } })),
      ]);

      setDashboard(rDash.data?.data || null);

      const recList = Array.isArray(rRec.data?.data?.data) ? rRec.data.data.data : Array.isArray(rRec.data?.data) ? rRec.data.data : [];
      setReceivables(recList);

      const payList = Array.isArray(rPay.data?.data?.data) ? rPay.data.data.data : Array.isArray(rPay.data?.data) ? rPay.data.data : [];
      setPayables(payList);

      const supPayList = Array.isArray(rSupPay.data?.data?.data) ? rSupPay.data.data.data : Array.isArray(rSupPay.data?.data) ? rSupPay.data.data : [];
      setSupplierPayments(supPayList);

      setApprovedSubmissions(Array.isArray(rFinQueue.data?.data) ? rFinQueue.data.data : []);

      setArAging(rArAging.data?.data || null);
      setApAging(rApAging.data?.data || null);

      const accounts = Array.isArray(rBanks.data?.data) ? rBanks.data.data : [];
      setBankAccounts(accounts);

      if (accounts.length > 0) {
        setCustomerPaymentForm((p) => ({ ...p, bankAccountId: accounts[0].id }));
        setSupplierPaymentForm((p) => ({ ...p, bankAccountId: accounts[0].id }));
      }
    } catch (err: any) {
      console.error('Failed to load financial records:', err);
    } finally {
      setLoading(false);
    }
  }

  // -------------------------------------------------------------
  // Customer Payment Handlers
  // -------------------------------------------------------------
  function openCustomerPay(rec: any) {
    setSelectedReceivable(rec);
    setCustomerPaymentForm({
      amount: String(rec.balance || rec.totalAmount || ''),
      method: 'BANK_TRANSFER',
      bankAccountId: bankAccounts[0]?.id || '',
      reference: '',
      notes: '',
    });
    setErrorMsg(null);
    setOpenCustomerModal(true);
  }

  async function submitCustomerPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReceivable) return;
    const amt = parseFloat(customerPaymentForm.amount);
    if (!amt || amt <= 0) {
      setErrorMsg('Please specify a valid payment amount greater than zero.');
      return;
    }
    if (amt > selectedReceivable.balance + 0.01) {
      setErrorMsg(`Payment amount exceeds outstanding invoice balance (ETB ${selectedReceivable.balance.toLocaleString()}).`);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post(`/payments/${selectedReceivable.id}/record`, {
        amount: amt,
        method: customerPaymentForm.method,
        reference: customerPaymentForm.reference || undefined,
        bankAccountId: customerPaymentForm.bankAccountId || undefined,
      });

      setOpenCustomerModal(false);
      setSelectedReceivable(null);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to record customer payment');
    } finally {
      setSaving(false);
    }
  }

  // -------------------------------------------------------------
  // Supplier Payment Handlers
  // -------------------------------------------------------------
  function openSupplierPay(payable: any) {
    setSelectedPayable(payable);
    setSupplierPaymentForm({
      amount: String(payable.balance || payable.totalAmount || ''),
      method: 'BANK_TRANSFER',
      bankAccountId: bankAccounts[0]?.id || '',
      reference: '',
      paymentDate: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setErrorMsg(null);
    setOpenSupplierModal(true);
  }

  async function submitSupplierPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPayable) return;
    const amt = parseFloat(supplierPaymentForm.amount);
    if (!amt || amt <= 0) {
      setErrorMsg('Please specify a valid payment amount greater than zero.');
      return;
    }
    if (amt > selectedPayable.balance + 0.01) {
      setErrorMsg(`Disbursement exceeds outstanding supplier obligation (ETB ${selectedPayable.balance.toLocaleString()}).`);
      return;
    }

    // Overdraft check
    const selectedBank = bankAccounts.find((b) => b.id === supplierPaymentForm.bankAccountId);
    if (selectedBank && selectedBank.balance < amt) {
      setErrorMsg(
        `Insufficient funds in ${selectedBank.bankName} (${selectedBank.accountName}). Available: ETB ${selectedBank.balance.toLocaleString()}, Required: ETB ${amt.toLocaleString()}.`,
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post(`/payments/payables/${selectedPayable.id}/record`, {
        amount: amt,
        method: supplierPaymentForm.method,
        reference: supplierPaymentForm.reference || undefined,
        bankAccountId: supplierPaymentForm.bankAccountId || undefined,
        paymentDate: supplierPaymentForm.paymentDate || undefined,
        notes: supplierPaymentForm.notes || undefined,
      });

      setOpenSupplierModal(false);
      setSelectedPayable(null);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to execute supplier disbursement');
    } finally {
      setSaving(false);
    }
  }

  async function resendSupplierNotification(paymentId: string) {
    setResendingId(paymentId);
    try {
      await api.post(`/payments/supplier-payments/${paymentId}/resend-notification`);
      loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to resend notification');
    } finally {
      setResendingId(null);
    }
  }

  async function submitFinancePost(e: React.FormEvent) {
    e.preventDefault();
    if (!postTarget || !postBankId) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post(`/fulfillment/payment-submissions/${postTarget.id}/post`, {
        bankAccountId: postBankId,
        notes: postNotes || undefined,
      });
      setPostTarget(null);
      setPostNotes('');
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to post payment');
    } finally {
      setSaving(false);
    }
  }

  // -------------------------------------------------------------
  // Filtering
  // -------------------------------------------------------------
  const filteredReceivables = receivables.filter((r) => {
    if (statusFilterAR !== 'ALL' && r.status !== statusFilterAR) return false;
    if (searchAR.trim()) {
      const q = searchAR.toLowerCase();
      const matchInv = r.invoiceNo?.toLowerCase().includes(q);
      const matchCust = r.customers?.name?.toLowerCase().includes(q);
      const matchOrder = r.orders?.orderNo?.toLowerCase().includes(q);
      return matchInv || matchCust || matchOrder;
    }
    return true;
  });

  const filteredPayables = payables.filter((p) => {
    if (statusFilterAP !== 'ALL' && p.status !== statusFilterAP) return false;
    if (searchAP.trim()) {
      const q = searchAP.toLowerCase();
      const matchNo = p.payableNo?.toLowerCase().includes(q);
      const matchSup = p.suppliers?.name?.toLowerCase().includes(q);
      const matchGrn = p.receiving_records?.grnNo?.toLowerCase().includes(q);
      const matchPo = p.purchase_orders?.orderNo?.toLowerCase().includes(q);
      return matchNo || matchSup || matchGrn || matchPo;
    }
    return true;
  });

  // KPI calculations
  const totalReceivableOutstanding = dashboard?.receivables?.outstanding ?? receivables.reduce((s, r) => s + (r.balance || 0), 0);
  const totalPayableOutstanding = dashboard?.payables?.outstanding ?? payables.reduce((s, p) => s + (p.balance || 0), 0);
  const totalCashInTreasury = dashboard?.treasury?.totalCashBalance ?? bankAccounts.reduce((s, a) => s + (a.balance || 0), 0);
  const totalVatCollected = dashboard?.commercial?.totalVatCollected ?? 0;
  const deliveredRevenue = dashboard?.commercial?.deliveredRevenue ?? 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 1400, margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 28 }}>💳</span>
            <div>
              <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Finance & Accounting Operations
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
                Accounts Receivable, Accounts Payable, Treasury Bank Accounts, and 15% VAT Reconciliation
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => exportPaymentsPDF(filteredReceivables)}
            style={{
              padding: '9px 16px',
              background: 'rgba(16,185,129,0.1)',
              border: '1px solid rgba(16,185,129,0.3)',
              borderRadius: 8,
              color: '#10b981',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span>⬇️</span> Export Invoices PDF
          </button>
        </div>
      </div>

      {/* Production Executive KPI Dashboard */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16 }}>
        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #10b981', background: 'rgba(16,185,129,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Delivered Sales Recognized
            </span>
            <span style={{ fontSize: 20 }}>💰</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#10b981', marginTop: 8 }}>
            ETB {deliveredRevenue.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Net: ETB {(deliveredRevenue - totalVatCollected).toLocaleString()}
          </div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #6366f1', background: 'rgba(99,102,241,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Accounts Receivable (AR)
            </span>
            <span style={{ fontSize: 20 }}>📥</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#818cf8', marginTop: 8 }}>
            ETB {totalReceivableOutstanding.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {dashboard?.receivables?.overdueCount || 0} overdue invoices
          </div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #f59e0b', background: 'rgba(245,158,11,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Accounts Payable (AP)
            </span>
            <span style={{ fontSize: 20 }}>📤</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#f59e0b', marginTop: 8 }}>
            ETB {totalPayableOutstanding.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Supplier accepted coffee obligations
          </div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #06b6d4', background: 'rgba(6,182,212,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Treasury Cash Balances
            </span>
            <span style={{ fontSize: 20 }}>🏦</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#06b6d4', marginTop: 8 }}>
            ETB {totalCashInTreasury.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {bankAccounts.length} active company bank accounts
          </div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #ec4899', background: 'rgba(236,72,153,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              15% Commercial VAT Collected
            </span>
            <span style={{ fontSize: 20 }}>⚖️</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#ec4899', marginTop: 8 }}>
            ETB {totalVatCollected.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Inclusive commercial VAT (Gross × 15 ÷ 115)
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 4, flexWrap: 'wrap' }}>
        {[
          { key: 'overview', label: '📊 Financial Overview & Valuation' },
          { key: 'receivables', label: '📥 Accounts Receivable (Invoices)', count: receivables.length },
          { key: 'finance_queue', label: '💰 Finance Posting Queue', count: approvedSubmissions.length },
          { key: 'payables', label: '📤 Accounts Payable (Supplier Obligations)', count: payables.length },
          { key: 'aging', label: '⏳ AR / AP Aging & Overdue Analysis' },
          { key: 'treasury', label: '🏦 Treasury Cash & Bank Accounts', count: bankAccounts.length },
          { key: 'chapa', label: '⚡ Chapa Online' },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              style={{
                padding: '9px 18px',
                background: isActive ? 'rgba(99,102,241,0.15)' : 'transparent',
                border: isActive ? '1px solid #6366f1' : '1px solid transparent',
                borderRadius: 8,
                color: isActive ? '#818cf8' : 'var(--text-muted)',
                fontWeight: isActive ? 800 : 600,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  style={{
                    padding: '1px 7px',
                    borderRadius: 12,
                    fontSize: 11,
                    background: isActive ? '#6366f1' : 'rgba(255,255,255,0.08)',
                    color: '#fff',
                    fontWeight: 700,
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 0: FINANCIAL OVERVIEW & VALUATION */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>🏭 Accepted Inventory Valuation</h3>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  Total: <strong style={{ color: '#10b981' }}>ETB {(dashboard?.inventoryValuation?.totalValueETB || 0).toLocaleString()}</strong> · Green: {(dashboard?.inventoryValuation?.totalGreenKg || 0).toLocaleString()} kg · Roasted: {(dashboard?.inventoryValuation?.totalRoastedKg || 0).toLocaleString()} kg
                </div>
              </div>
              <a href="/inventory" style={{ fontSize: 11, fontWeight: 700, color: '#818cf8' }}>View Lots →</a>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(dashboard?.inventoryValuation?.byOrigin || []).slice(0, 6).map((o: any) => (
                <div key={o.origin} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.025)' }}>
                  <span style={{ fontWeight: 600 }}>{o.origin} ({o.weightKg.toLocaleString()} kg)</span>
                  <strong style={{ color: '#f59e0b' }}>ETB {o.valueETB.toLocaleString()}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>💸 Approved Operating Expenses</h3>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  Approved: <strong>ETB {(dashboard?.expenses?.totalApproved || 0).toLocaleString()}</strong> · Paid: <strong style={{ color: '#10b981' }}>ETB {(dashboard?.expenses?.totalPaid || 0).toLocaleString()}</strong>
                </div>
              </div>
              <a href="/expenses" style={{ fontSize: 11, fontWeight: 700, color: '#818cf8' }}>Manage Expenses →</a>
            </div>
            {(dashboard?.expenses?.byCategory || []).length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No approved operating expenses recorded yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {dashboard.expenses.byCategory.map((c: any) => (
                  <div key={c.category} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.025)' }}>
                    <span style={{ fontWeight: 600 }}>{c.category} ({c.count})</span>
                    <strong style={{ color: '#f43f5e' }}>ETB {c.totalAmount.toLocaleString()}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>📈 Revenue & Collections by Customer</h3>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  Invoiced: <strong>ETB {(dashboard?.receivables?.totalInvoiced || 0).toLocaleString()}</strong> · Collected: <strong style={{ color: '#10b981' }}>ETB {(dashboard?.receivables?.totalCollected || 0).toLocaleString()}</strong>
                </div>
              </div>
              <button onClick={() => setActiveTab('receivables')} style={{ fontSize: 11, fontWeight: 700, color: '#818cf8', background: 'none' }}>All Invoices →</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(dashboard?.revenueByCustomer || []).slice(0, 6).map((c: any) => (
                <div key={c.customerName} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.025)' }}>
                  <span style={{ fontWeight: 600 }}>{c.customerName}</span>
                  <span>
                    <strong style={{ color: '#10b981' }}>ETB {c.collected.toLocaleString()}</strong>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}> / {c.invoiced.toLocaleString()}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>🤝 Supplier Purchases & Payables</h3>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  Recognized Obligations: <strong>ETB {(dashboard?.payables?.totalObligations || 0).toLocaleString()}</strong> · Paid: <strong style={{ color: '#10b981' }}>ETB {(dashboard?.payables?.totalPaid || 0).toLocaleString()}</strong>
                </div>
              </div>
              <button onClick={() => setActiveTab('payables')} style={{ fontSize: 11, fontWeight: 700, color: '#f59e0b', background: 'none' }}>Payables Ledger →</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {payables.slice(0, 5).map((p: any) => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.025)', fontSize: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--text-1)' }}>{p.suppliers?.name || 'Supplier'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.payableNo} · {p.purchase_orders?.orderNo || 'PO'} · {p.status}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: '#f59e0b' }}>ETB {(p.totalAmount || 0).toLocaleString()}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Bal: ETB {(p.balance || 0).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: ACCOUNTS RECEIVABLE (CUSTOMER INVOICES & PAYMENTS) */}
      {activeTab === 'receivables' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Filter Bar */}
          <div className="card" style={{ padding: '0.9rem', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 280, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="modal-input"
                placeholder="🔍 Search invoices by #, customer name, order #..."
                value={searchAR}
                onChange={(e) => setSearchAR(e.target.value)}
                style={{ flex: 1, minWidth: 260, padding: '8px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
              />

              <select
                className="modal-input modal-select"
                value={statusFilterAR}
                onChange={(e) => setStatusFilterAR(e.target.value)}
                style={{ width: 170, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
              >
                <option value="ALL">All Invoice Statuses</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIAL">Partially Paid</option>
                <option value="PAID">Paid / Settled</option>
                <option value="OVERDUE">Overdue</option>
              </select>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
              Showing {filteredReceivables.length} customer invoices
            </div>
          </div>

          {/* Receivables Table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              {loading ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
                  Loading receivables ledger...
                </div>
              ) : filteredReceivables.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>📥</div>
                  No customer invoices matching filter. Complete a delivery to establish customer obligations.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Invoice No</th>
                      <th style={thStyle}>Customer</th>
                      <th style={thStyle}>Order Ref</th>
                      <th style={thStyle}>Invoice Date</th>
                      <th style={thStyle}>Due Date</th>
                      <th style={thStyle}>Total (ETB)</th>
                      <th style={thStyle}>Paid (ETB)</th>
                      <th style={thStyle}>Balance</th>
                      <th style={thStyle}>Status</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReceivables.map((r) => (
                      <tr
                        key={r.id}
                        style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s ease' }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.03)';
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.background = 'transparent';
                        }}
                      >
                        <td style={{ ...tdStyle, color: '#6366f1', fontWeight: 800, fontFamily: 'monospace' }}>
                          {r.invoiceNo}
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {r.customers?.name || 'Customer'}
                        </td>
                        <td style={{ ...tdStyle, fontFamily: 'monospace', fontSize: '0.75rem' }}>
                          {r.orders?.orderNo || '—'}
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          {new Date(r.invoiceDate || r.createdAt).toLocaleDateString()}
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          {new Date(r.dueDate).toLocaleDateString()}
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>
                          ETB {(r.totalAmount || 0).toLocaleString()}
                        </td>
                        <td style={{ ...tdStyle, color: '#10b981', fontWeight: 600 }}>
                          ETB {(r.paidAmount || 0).toLocaleString()}
                        </td>
                        <td style={{ ...tdStyle, color: r.balance > 0 ? '#f59e0b' : 'var(--text-muted)', fontWeight: 800 }}>
                          ETB {(r.balance || 0).toLocaleString()}
                        </td>
                        <td style={tdStyle}>
                          <Badge status={r.status} />
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          {r.status !== 'PAID' && r.balance > 0 ? (
                            <button
                              onClick={() => openCustomerPay(r)}
                              style={{
                                padding: '6px 12px',
                                background: 'rgba(16,185,129,0.15)',
                                border: '1px solid #10b981',
                                borderRadius: 6,
                                color: '#10b981',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              + Record Payment
                            </button>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>✓ Fully Settled</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Supplier Payment History & Confirmation Status */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>🧾 Supplier Disbursement History & Confirmation Status</h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Tracks recorded payments, supplier notification delivery, and supplier portal receipt confirmation / disputes
                </div>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                {supplierPayments.length} disbursements
              </span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              {supplierPayments.length === 0 ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                  No supplier disbursements recorded yet.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Payment #</th>
                      <th style={thStyle}>Payable #</th>
                      <th style={thStyle}>Supplier</th>
                      <th style={thStyle}>Amount</th>
                      <th style={thStyle}>Method / Ref</th>
                      <th style={thStyle}>Lifecycle Status</th>
                      <th style={thStyle}>Notification</th>
                      <th style={thStyle}>Supplier Feedback</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierPayments.map((sp: any) => (
                      <tr key={sp.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 800, color: '#818cf8' }}>{sp.paymentNo}</td>
                        <td style={{ ...tdStyle, fontFamily: 'monospace' }}>{sp.payables?.payableNo || '—'}</td>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>{sp.payables?.suppliers?.name || sp.suppliers?.name || 'Supplier'}</td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#10b981' }}>ETB {Number(sp.amount || 0).toLocaleString()}</td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          <div>{sp.method}</div>
                          <div style={{ color: 'var(--text-muted)' }}>{sp.reference || 'No ref'}</div>
                        </td>
                        <td style={tdStyle}>
                          <Badge status={sp.status || 'RECORDED'} />
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          <Badge status={sp.notificationStatus || 'PENDING'} />
                          {sp.notificationError && (
                            <div style={{ color: '#f87171', marginTop: 2, maxWidth: 160 }}>{sp.notificationError}</div>
                          )}
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem', maxWidth: 220 }}>
                          {sp.disputeReason ? (
                            <span style={{ color: '#ef4444', fontWeight: 700 }}>Dispute: {sp.disputeReason}</span>
                          ) : sp.supplierNotes ? (
                            <span style={{ color: '#10b981' }}>Confirmed: {sp.supplierNotes}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Awaiting supplier response</span>
                          )}
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          {sp.status !== 'SUPPLIER_CONFIRMED' && (
                            <button
                              type="button"
                              disabled={resendingId === sp.id}
                              onClick={() => resendSupplierNotification(sp.id)}
                              style={{
                                padding: '5px 10px',
                                background: 'rgba(99,102,241,0.14)',
                                border: '1px solid #6366f1',
                                borderRadius: 6,
                                color: '#818cf8',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {resendingId === sp.id ? 'Sending...' : '📨 Resend Notification'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACCOUNTS PAYABLE (SUPPLIER OBLIGATIONS & PAYMENTS) */}
      {activeTab === 'payables' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Filter Bar */}
          <div className="card" style={{ padding: '0.9rem', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 280, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="modal-input"
                placeholder="🔍 Search payables by #, supplier name, GRN #, PO #..."
                value={searchAP}
                onChange={(e) => setSearchAP(e.target.value)}
                style={{ flex: 1, minWidth: 260, padding: '8px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
              />

              <select
                className="modal-input modal-select"
                value={statusFilterAP}
                onChange={(e) => setStatusFilterAP(e.target.value)}
                style={{ width: 170, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
              >
                <option value="ALL">All Payable Statuses</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIAL">Partially Paid</option>
                <option value="PAID">Paid / Settled</option>
                <option value="OVERDUE">Overdue</option>
              </select>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
              Showing {filteredPayables.length} supplier payables
            </div>
          </div>

          {/* Payables Table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              {loading ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
                  Loading supplier payables ledger...
                </div>
              ) : filteredPayables.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>📤</div>
                  No supplier obligations found matching criteria. Complete Storekeeper final acceptance on receiving records to generate payables.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Payable No</th>
                      <th style={thStyle}>Supplier</th>
                      <th style={thStyle}>GRN & PO Ref</th>
                      <th style={thStyle}>Accepted Qty</th>
                      <th style={thStyle}>Agreed Price</th>
                      <th style={thStyle}>Total Obligation</th>
                      <th style={thStyle}>Paid (ETB)</th>
                      <th style={thStyle}>Remaining Balance</th>
                      <th style={thStyle}>Status</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayables.map((p) => (
                      <tr
                        key={p.id}
                        style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s ease' }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.03)';
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.background = 'transparent';
                        }}
                      >
                        <td style={{ ...tdStyle, color: '#f59e0b', fontWeight: 800, fontFamily: 'monospace' }}>
                          {p.payableNo}
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {p.suppliers?.name || 'Supplier'}
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          <div>GRN: <strong>{p.receiving_records?.grnNo || '—'}</strong></div>
                          <div style={{ color: 'var(--text-muted)' }}>PO: {p.purchase_orders?.orderNo || '—'}</div>
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>
                          {p.acceptedQuantityKg} kg
                        </td>
                        <td style={tdStyle}>
                          ETB {p.agreedPricePerKg}/kg
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>
                          ETB {(p.totalAmount || 0).toLocaleString()}
                        </td>
                        <td style={{ ...tdStyle, color: '#10b981', fontWeight: 600 }}>
                          ETB {(p.paidAmount || 0).toLocaleString()}
                        </td>
                        <td style={{ ...tdStyle, color: p.balance > 0 ? '#f59e0b' : 'var(--text-muted)', fontWeight: 800 }}>
                          ETB {(p.balance || 0).toLocaleString()}
                        </td>
                        <td style={tdStyle}>
                          <Badge status={p.status} />
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          {p.status !== 'PAID' && p.balance > 0 ? (
                            <button
                              onClick={() => openSupplierPay(p)}
                              style={{
                                padding: '6px 12px',
                                background: 'rgba(245,158,11,0.15)',
                                border: '1px solid #f59e0b',
                                borderRadius: 6,
                                color: '#f59e0b',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              💸 Disburse Payment
                            </button>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>✓ Fully Paid</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Supplier Payment History & Confirmation Status */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>🧾 Supplier Disbursement History & Confirmation Status</h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Tracks recorded payments, supplier notification delivery, and supplier portal receipt confirmation / disputes
                </div>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                {supplierPayments.length} disbursements
              </span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              {supplierPayments.length === 0 ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                  No supplier disbursements recorded yet.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Payment #</th>
                      <th style={thStyle}>Payable #</th>
                      <th style={thStyle}>Supplier</th>
                      <th style={thStyle}>Amount</th>
                      <th style={thStyle}>Method / Ref</th>
                      <th style={thStyle}>Lifecycle Status</th>
                      <th style={thStyle}>Notification</th>
                      <th style={thStyle}>Supplier Feedback</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierPayments.map((sp: any) => (
                      <tr key={sp.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 800, color: '#818cf8' }}>{sp.paymentNo}</td>
                        <td style={{ ...tdStyle, fontFamily: 'monospace' }}>{sp.payables?.payableNo || '—'}</td>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>{sp.payables?.suppliers?.name || sp.suppliers?.name || 'Supplier'}</td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#10b981' }}>ETB {Number(sp.amount || 0).toLocaleString()}</td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          <div>{sp.method}</div>
                          <div style={{ color: 'var(--text-muted)' }}>{sp.reference || 'No ref'}</div>
                        </td>
                        <td style={tdStyle}>
                          <Badge status={sp.status || 'RECORDED'} />
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          <Badge status={sp.notificationStatus || 'PENDING'} />
                          {sp.notificationError && (
                            <div style={{ color: '#f87171', marginTop: 2, maxWidth: 160 }}>{sp.notificationError}</div>
                          )}
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem', maxWidth: 220 }}>
                          {sp.disputeReason ? (
                            <span style={{ color: '#ef4444', fontWeight: 700 }}>Dispute: {sp.disputeReason}</span>
                          ) : sp.supplierNotes ? (
                            <span style={{ color: '#10b981' }}>Confirmed: {sp.supplierNotes}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Awaiting supplier response</span>
                          )}
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          {sp.status !== 'SUPPLIER_CONFIRMED' && (
                            <button
                              type="button"
                              disabled={resendingId === sp.id}
                              onClick={() => resendSupplierNotification(sp.id)}
                              style={{
                                padding: '5px 10px',
                                background: 'rgba(99,102,241,0.14)',
                                border: '1px solid #6366f1',
                                borderRadius: 6,
                                color: '#818cf8',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {resendingId === sp.id ? 'Sending...' : '📨 Resend Notification'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AR & AP AGING ANALYSIS */}
      {activeTab === 'aging' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* AR Aging Section */}
          <div className="card" style={{ padding: '1.4rem' }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#818cf8', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>📥</span> ACCOUNTS RECEIVABLE AGING (CUSTOMER OVERDUE DISTRIBUTION)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
              {[
                { label: 'Current (Not Due)', val: arAging?.buckets?.current || 0, color: '#10b981' },
                { label: '1 - 30 Days Overdue', val: arAging?.buckets?.days30 || 0, color: '#f59e0b' },
                { label: '31 - 60 Days Overdue', val: arAging?.buckets?.days60 || 0, color: '#f97316' },
                { label: '61 - 90 Days Overdue', val: arAging?.buckets?.days90 || 0, color: '#ef4444' },
                { label: 'Over 90 Days Overdue', val: arAging?.buckets?.over90 || 0, color: '#dc2626' },
              ].map((b) => (
                <div key={b.label} style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, borderLeft: `3px solid ${b.color}` }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{b.label}</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: b.val > 0 ? b.color : 'var(--text-primary)', marginTop: 4 }}>
                    ETB {b.val.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AP Aging Section */}
          <div className="card" style={{ padding: '1.4rem' }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#f59e0b', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>📤</span> ACCOUNTS PAYABLE AGING (SUPPLIER OBLIGATION MATURITY)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
              {[
                { label: 'Current (Within Terms)', val: apAging?.buckets?.current || 0, color: '#10b981' },
                { label: '1 - 30 Days Past Due', val: apAging?.buckets?.days30 || 0, color: '#f59e0b' },
                { label: '31 - 60 Days Past Due', val: apAging?.buckets?.days60 || 0, color: '#f97316' },
                { label: '61 - 90 Days Past Due', val: apAging?.buckets?.days90 || 0, color: '#ef4444' },
                { label: 'Over 90 Days Past Due', val: apAging?.buckets?.over90 || 0, color: '#dc2626' },
              ].map((b) => (
                <div key={b.label} style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, borderLeft: `3px solid ${b.color}` }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{b.label}</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: b.val > 0 ? b.color : 'var(--text-primary)', marginTop: 4 }}>
                    ETB {b.val.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TREASURY CASH & BANK ACCOUNTS */}
      {activeTab === 'treasury' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            {bankAccounts.map((a) => (
              <div key={a.id} className="card" style={{ padding: '1.4rem', borderLeft: '4px solid #06b6d4' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.05rem' }}>{a.bankName}</span>
                  <span style={{ padding: '2px 8px', borderRadius: 12, background: 'rgba(16,185,129,0.15)', color: '#10b981', fontSize: 11, fontWeight: 700 }}>
                    ACTIVE
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{a.accountName}</div>
                <div style={{ fontSize: 13, fontFamily: 'monospace', color: 'var(--text-secondary)', marginTop: 2 }}>{a.accountNumber}</div>

                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '12px 0' }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>Recorded Balance:</span>
                  <span style={{ fontSize: 22, fontWeight: 900, color: '#06b6d4' }}>
                    ETB {(a.balance || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: CHAPA ONLINE GATEWAY & REAL-TIME SETTLEMENT */}
      {activeTab === 'chapa' && <ChapaTransactionsTab onSettled={loadAll} />}

      {/* MODAL 1: RECORD CUSTOMER PAYMENT */}
      <Modal open={openCustomerModal} onClose={() => { setOpenCustomerModal(false); setSelectedReceivable(null); }} title={`Customer Payment: ${selectedReceivable?.invoiceNo || ''}`} icon="📥" width={600}>
        <form onSubmit={submitCustomerPayment} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Customer: </span>
              <strong>{selectedReceivable?.customers?.name}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Outstanding Balance: </span>
              <strong style={{ color: '#10b981' }}>ETB {(selectedReceivable?.balance || 0).toLocaleString()}</strong>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Payment Amount (ETB) *</label>
              <input
                className="modal-input"
                type="number"
                step={0.01}
                min={0.01}
                max={selectedReceivable?.balance || 99999999}
                required
                value={customerPaymentForm.amount}
                onChange={(e) => setCustomerPaymentForm((p) => ({ ...p, amount: e.target.value }))}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Payment Method *</label>
              <select
                className="modal-input modal-select"
                value={customerPaymentForm.method}
                onChange={(e) => setCustomerPaymentForm((p) => ({ ...p, method: e.target.value }))}
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHECK">Commercial Bank Check</option>
                <option value="DEPOSIT_SLIP">Bank Deposit Slip</option>
                <option value="TELEBIRR">Telebirr / Mobile Money</option>
                <option value="CASH">Direct Cash Receipt</option>
              </select>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Destination Company Bank Account</label>
              <select
                className="modal-input modal-select"
                value={customerPaymentForm.bankAccountId}
                onChange={(e) => setCustomerPaymentForm((p) => ({ ...p, bankAccountId: e.target.value }))}
              >
                <option value="">— Cash / Non-Bank Payout —</option>
                {bankAccounts.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bankName} - {b.accountName} (Balance: ETB {b.balance.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Bank Transaction Reference / Slip #</label>
              <input
                className="modal-input"
                value={customerPaymentForm.reference}
                onChange={(e) => setCustomerPaymentForm((p) => ({ ...p, reference: e.target.value }))}
                placeholder="e.g. CBE-TX-9988231"
              />
            </div>
          </div>

          <SubmitBtn loading={saving} label="Confirm & Credit Treasury" onCancel={() => { setOpenCustomerModal(false); setSelectedReceivable(null); }} />
        </form>
      </Modal>

      {/* MODAL 2: RECORD SUPPLIER PAYMENT */}
      <Modal open={openSupplierModal} onClose={() => { setOpenSupplierModal(false); setSelectedPayable(null); }} title={`Supplier Disbursement: ${selectedPayable?.payableNo || ''}`} icon="📤" width={600}>
        <form onSubmit={submitSupplierPayment} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Supplier: </span>
              <strong>{selectedPayable?.suppliers?.name}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Payable Balance: </span>
              <strong style={{ color: '#f59e0b' }}>ETB {(selectedPayable?.balance || 0).toLocaleString()}</strong>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Disbursement Amount (ETB) *</label>
              <input
                className="modal-input"
                type="number"
                step={0.01}
                min={0.01}
                max={selectedPayable?.balance || 99999999}
                required
                value={supplierPaymentForm.amount}
                onChange={(e) => setSupplierPaymentForm((p) => ({ ...p, amount: e.target.value }))}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Payment Method *</label>
              <select
                className="modal-input modal-select"
                value={supplierPaymentForm.method}
                onChange={(e) => setSupplierPaymentForm((p) => ({ ...p, method: e.target.value }))}
              >
                <option value="BANK_TRANSFER">Bank Transfer (RTGS / Internal)</option>
                <option value="CHECK">Company Cheque</option>
                <option value="DIRECT_DEBIT">Direct Debit</option>
              </select>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Disbursing Company Bank Account *</label>
              <select
                className="modal-input modal-select"
                required
                value={supplierPaymentForm.bankAccountId}
                onChange={(e) => setSupplierPaymentForm((p) => ({ ...p, bankAccountId: e.target.value }))}
              >
                {bankAccounts.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bankName} - {b.accountName} (Balance: ETB {b.balance.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Bank Transaction Reference / Voucher #</label>
              <input
                className="modal-input"
                value={supplierPaymentForm.reference}
                onChange={(e) => setSupplierPaymentForm((p) => ({ ...p, reference: e.target.value }))}
                placeholder="e.g. CBE-TX-776655"
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Payment Date *</label>
              <input
                className="modal-input"
                type="date"
                required
                value={supplierPaymentForm.paymentDate}
                onChange={(e) => setSupplierPaymentForm((p) => ({ ...p, paymentDate: e.target.value }))}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Disbursement Notes</label>
              <input
                className="modal-input"
                value={supplierPaymentForm.notes}
                onChange={(e) => setSupplierPaymentForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="e.g. Paid per Storekeeper accepted GRN-2026-0045"
              />
            </div>
          </div>

          <SubmitBtn loading={saving} label="Execute Disbursement & Debit Bank" onCancel={() => { setOpenSupplierModal(false); setSelectedPayable(null); }} />
        </form>
      </Modal>

      {/* TAB: FINANCE POSTING QUEUE */}
      {activeTab === 'finance_queue' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>💰 Manager-Approved Customer Payments Ready for Financial Posting</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Select the receiving company bank/cash account to atomically credit treasury, reduce AR balance, and complete the order
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            {approvedSubmissions.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No Manager-approved customer payment submissions awaiting Finance posting.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Submission #</th>
                    <th style={thStyle}>Customer &amp; Order</th>
                    <th style={thStyle}>Invoice / AR Balance</th>
                    <th style={thStyle}>Approved Amount</th>
                    <th style={thStyle}>Method / Ref</th>
                    <th style={thStyle}>Manager Approval</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {approvedSubmissions.map((s) => (
                    <tr key={s.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 800, color: '#818cf8' }}>{s.submissionNo}</td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700 }}>{s.customer?.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.order?.orderNo}</div>
                      </td>
                      <td style={tdStyle}>
                        <div>{s.receivable?.invoiceNo || '—'}</div>
                        <div style={{ fontSize: 11, color: '#f59e0b' }}>Bal: ETB {Number(s.receivable?.balance ?? 0).toLocaleString()}</div>
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 800, color: '#10b981' }}>ETB {Number(s.submittedAmount).toLocaleString()}</td>
                      <td style={{ ...tdStyle, fontSize: 12 }}>
                        <div>{s.paymentMethod}</div>
                        <div style={{ color: 'var(--text-muted)' }}>{s.bankReference || '—'}</div>
                      </td>
                      <td style={{ ...tdStyle, fontSize: 12 }}>
                        <div>{s.reviewed_by?.name || 'Manager'}</div>
                        <div style={{ color: 'var(--text-muted)' }}>{s.reviewedAt ? new Date(s.reviewedAt).toLocaleDateString() : ''}</div>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        {s.receivable?.status === 'PAID' && Number(s.receivable?.balance ?? 0) <= 0.01 ? (
                          <button
                            onClick={async () => {
                              try {
                                await api.post(`/fulfillment/payment-submissions/${s.id}/reconcile`);
                                loadAll();
                              } catch (err: any) {
                                alert(err?.response?.data?.message ?? 'Reconciliation failed');
                              }
                            }}
                            style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #f59e0b', background: 'rgba(245,158,11,0.15)', color: '#fbbf24', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                          >
                            🔄 Reconcile (Already Paid)
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setPostTarget(s);
                              setPostBankId(bankAccounts[0]?.id || '');
                              setPostNotes('');
                              setErrorMsg(null);
                            }}
                            style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #10b981', background: 'rgba(16,185,129,0.15)', color: '#34d399', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                          >
                            💰 Select Account &amp; Post
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* MODAL 3: FINANCE POSTING */}
      <Modal open={!!postTarget} onClose={() => setPostTarget(null)} title={`Post Payment to Ledger: ${postTarget?.submissionNo || ''}`} icon="💰" width={580}>
        <form onSubmit={submitFinancePost} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}
          <div style={{ padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.03)', fontSize: 13, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>Customer: <strong>{postTarget?.customer?.name}</strong></div>
            <div>Order / Invoice: <strong>{postTarget?.order?.orderNo} / {postTarget?.receivable?.invoiceNo}</strong></div>
            <div>Approved Amount: <strong style={{ color: '#10b981' }}>ETB {Number(postTarget?.submittedAmount || 0).toLocaleString()}</strong></div>
            <div>AR Balance: <strong style={{ color: '#f59e0b' }}>ETB {Number(postTarget?.receivable?.balance || 0).toLocaleString()}</strong></div>
          </div>
          {postTarget?.receiptUrl && (
            <div style={{ fontSize: 12 }}>
              <a href={postTarget.receiptUrl} target="_blank" rel="noreferrer" style={{ color: '#818cf8', fontWeight: 700 }}>📄 View Verified Customer Receipt</a>
            </div>
          )}
          <div className="modal-field">
            <label className="modal-label">Receiving Company Bank / Cash Account *</label>
            <select className="modal-input modal-select" required value={postBankId} onChange={(e) => setPostBankId(e.target.value)}>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>{b.bankName} - {b.accountName} (Balance: ETB {b.balance.toLocaleString()})</option>
              ))}
            </select>
          </div>
          <div className="modal-field">
            <label className="modal-label">Finance Posting Notes</label>
            <input className="modal-input" value={postNotes} onChange={(e) => setPostNotes(e.target.value)} placeholder="Verified against bank statement..." />
          </div>
          <SubmitBtn loading={saving} label="Post Financial Transaction & Credit Account" onCancel={() => setPostTarget(null)} />
        </form>
      </Modal>
    </div>
  );
}
