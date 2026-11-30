import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { getNotificationTargetRoute } from '../lib/notificationNav';
import ExpensesPage from './ExpensesPage';
import PaymentsPage from './PaymentsPage';
import BankingPage from './BankingPage';
import GeneralMaterialsPage from './GeneralMaterialsPage';
import PayrollPage from './PayrollPage';
import SalesCommissionsPage from './SalesCommissionsPage';
import ReportsPage from './ReportsPage';

type FinanceTab =
  | 'overview'
  | 'expenses'
  | 'payments'
  | 'banking'
  | 'materials'
  | 'payroll'
  | 'commissions'
  | 'reports';

const TABS: { id: FinanceTab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: '🏠' },
  { id: 'expenses', label: 'Expenses', icon: '💰' },
  { id: 'payments', label: 'Payments & Payables', icon: '💳' },
  { id: 'banking', label: 'Banking', icon: '🏦' },
  { id: 'materials', label: 'General Materials', icon: '📦' },
  { id: 'payroll', label: 'Payroll', icon: '💵' },
  { id: 'commissions', label: 'Commissions', icon: '🧾' },
  { id: 'reports', label: 'Reports', icon: '📈' },
];

const formatETB = (val: number | string | null | undefined) =>
  `ETB ${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FinanceWorkspacePage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = (searchParams.get('tab') as FinanceTab) || 'overview';
  const activeTab: FinanceTab = TABS.some((t) => t.id === tabParam) ? tabParam : 'overview';

  const setTab = (tab: FinanceTab) => {
    if (tab === 'overview') {
      setSearchParams({});
    } else {
      setSearchParams({ tab });
    }
  };

  // Overview state (backed by real existing APIs)
  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [payablesSummary, setPayablesSummary] = useState<any>(null);
  const [paymentDash, setPaymentDash] = useState<any>(null);
  const [pendingPostCount, setPendingPostCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState<any[]>([]);

  useEffect(() => {
    if (activeTab !== 'overview') return;
    let cancelled = false;

    const loadOverview = async () => {
      setLoading(true);
      try {
        const [expRes, bankRes, paySumRes, payDashRes, subRes, notifRes] = await Promise.all([
          api.get('/expenses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
          api.get('/banking/accounts').catch(() => ({ data: { data: [] } })),
          api.get('/payments/payables/summary').catch(() => ({ data: { data: null } })),
          api.get('/payments/dashboard').catch(() => ({ data: { data: null } })),
          api.get('/fulfillment/payment-submissions', { params: { status: 'APPROVED_FOR_FINANCE' } }).catch(() => ({ data: { data: [] } })),
          api.get('/notifications', { params: { limit: 6 } }).catch(() => ({ data: { data: [] } })),
        ]);
        if (cancelled) return;
        setExpenses(Array.isArray(expRes.data?.data) ? expRes.data.data : []);
        setBankAccounts((Array.isArray(bankRes.data?.data) ? bankRes.data.data : []).filter((b: any) => b.isActive !== false));
        setPayablesSummary(paySumRes.data?.data || null);
        setPaymentDash(payDashRes.data?.data || null);
        const subs = Array.isArray(subRes.data?.data) ? subRes.data.data : [];
        setPendingPostCount(subs.filter((s: any) => s.status === 'APPROVED_FOR_FINANCE').length);
        const notifs = Array.isArray(notifRes.data?.data)
          ? notifRes.data.data
          : (notifRes.data?.data?.data ?? []);
        setRecentNotifs(notifs.slice(0, 5));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadOverview();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const rejectedExpenses = expenses.filter((e) => e.status === 'REJECTED');
  const pendingExpenses = expenses.filter((e) => e.status === 'PENDING');
  const unpaidApprovedExpenses = expenses.filter((e) => e.status === 'APPROVED' && !e.paidAt);

  const handleOpenNotif = async (n: any) => {
    try {
      if (!n.isRead) {
        await api.put(`/notifications/${n.id}/read`);
      }
    } catch {}
    const target = getNotificationTargetRoute(n, user?.role);
    if (target) {
      navigate(target);
    } else {
      navigate('/notifications');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Finance Sub-Navigation Bar */}
      <div
        className="card"
        style={{
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                style={{
                  padding: '8px 13px',
                  borderRadius: '9px',
                  border: active ? '1px solid #D4A574' : '1px solid transparent',
                  background: active ? 'rgba(212,165,116,0.16)' : 'rgba(255,255,255,0.02)',
                  color: active ? '#D4A574' : 'var(--text-secondary)',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.83rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Welcome / Role Context */}
          <div
            className="card"
            style={{
              padding: '20px 22px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '14px',
              background: 'linear-gradient(135deg, rgba(212,165,116,0.10), rgba(255,255,255,0.02))',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Finance Workspace — {user?.name || 'Accountant'}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Manage expense submissions, track Manager approvals, post customer receipts, and reconcile supplier payables & banking.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setTab('expenses')}
                style={{
                  padding: '9px 16px',
                  borderRadius: '9px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #D4A574, #B88652)',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                + Manage Expenses
              </button>
              <button
                type="button"
                onClick={() => navigate('/orders')}
                style={{
                  padding: '9px 16px',
                  borderRadius: '9px',
                  border: '1px solid var(--border-subtle)',
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                📋 View Orders (Read Only)
              </button>
            </div>
          </div>

          {/* Actionable Accountant Task Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '14px',
            }}
          >
            <div
              className="card"
              onClick={() => setTab('expenses')}
              style={{
                padding: '16px 18px',
                cursor: 'pointer',
                borderColor: rejectedExpenses.length > 0 ? 'rgba(239,68,68,0.45)' : undefined,
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Rejected Expenses (Action Needed)
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: rejectedExpenses.length > 0 ? '#EF4444' : 'var(--text-primary)', marginTop: '6px' }}>
                {loading ? '—' : rejectedExpenses.length}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {rejectedExpenses.length > 0 ? 'Review Manager feedback & resubmit' : 'No rejected expenses'}
              </div>
            </div>

            <div
              className="card"
              onClick={() => setTab('expenses')}
              style={{ padding: '16px 18px', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Pending Manager Approval
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#F59E0B', marginTop: '6px' }}>
                {loading ? '—' : pendingExpenses.length}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {formatETB(pendingExpenses.reduce((s, e) => s + Number(e.amount || 0), 0))} awaiting review
              </div>
            </div>

            <div
              className="card"
              onClick={() => setTab('expenses')}
              style={{ padding: '16px 18px', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Approved (Awaiting Disbursement)
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#3B82F6', marginTop: '6px' }}>
                {loading ? '—' : unpaidApprovedExpenses.length}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {formatETB(unpaidApprovedExpenses.reduce((s, e) => s + Number(e.amount || 0), 0))} ready to pay
              </div>
            </div>

            <div
              className="card"
              onClick={() => setTab('payments')}
              style={{
                padding: '16px 18px',
                cursor: 'pointer',
                borderColor: pendingPostCount > 0 ? 'rgba(16,185,129,0.45)' : undefined,
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Customer Receipts to Post
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#10B981', marginTop: '6px' }}>
                {loading ? '—' : pendingPostCount}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {pendingPostCount > 0 ? 'Manager-verified, ready for ledger posting' : 'All verified receipts posted'}
              </div>
            </div>
          </div>

          {/* Financial Summary & Recent Notifications */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            {/* Banking & Receivables/Payables Card */}
            <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Financial Position</h3>
                <button
                  type="button"
                  onClick={() => setTab('banking')}
                  style={{ background: 'none', border: 'none', color: '#D4A574', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  Open Banking →
                </button>
              </div>

              {loading ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>Loading bank accounts...</div>
              ) : bankAccounts.length === 0 ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No active bank accounts found.</div>
              ) : (
                bankAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-subtle)',
                      background: 'rgba(255,255,255,0.02)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{acc.bankName} — {acc.accountName}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Acct #{acc.accountNumber}</div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#10B981' }}>
                      {acc.currency || 'ETB'} {Number(acc.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                ))
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div
                  onClick={() => setTab('payments')}
                  style={{
                    padding: '12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Customer Receivables</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '4px', color: '#D4A574' }}>
                    {formatETB(paymentDash?.receivables?.outstanding ?? 0)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Collected: {formatETB(paymentDash?.receivables?.totalCollected ?? 0)}
                  </div>
                </div>
                <div
                  onClick={() => setTab('payments')}
                  style={{
                    padding: '12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Open Supplier Payables</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '4px', color: '#F59E0B' }}>
                    {formatETB(payablesSummary?.totalOutstanding ?? paymentDash?.payables?.outstanding ?? 0)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Paid: {formatETB(payablesSummary?.totalPaid ?? paymentDash?.payables?.totalPaid ?? 0)}
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Notifications Card */}
            <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Recent Notifications</h3>
                <button
                  type="button"
                  onClick={() => navigate('/notifications')}
                  style={{ background: 'none', border: 'none', color: '#D4A574', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  View All →
                </button>
              </div>

              {loading ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '16px 0' }}>
                  Loading notifications...
                </div>
              ) : recentNotifs.length === 0 ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '16px 0' }}>
                  No recent notifications.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {recentNotifs.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleOpenNotif(n)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '9px',
                        border: '1px solid var(--border-subtle)',
                        background: n.isRead ? 'transparent' : 'rgba(212,165,116,0.08)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: n.isRead ? 500 : 700, fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#D4A574', flexShrink: 0 }} />
                        )}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                        {n.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'expenses' && <ExpensesPage />}
      {activeTab === 'payments' && <PaymentsPage />}
      {activeTab === 'banking' && <BankingPage />}
      {activeTab === 'materials' && <GeneralMaterialsPage />}
      {activeTab === 'payroll' && <PayrollPage />}
      {activeTab === 'commissions' && <SalesCommissionsPage />}
      {activeTab === 'reports' && <ReportsPage />}
    </div>
  );
}
