import { useEffect, useMemo, useState, type FormEvent } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import Modal, { Badge, SubmitBtn } from '../components/Modal';

interface ExpenseCategory {
  id: string;
  name: string;
  code?: string;
}

interface BankAccount {
  id: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  currency: string;
  balance: number | string;
  isActive: boolean;
}

interface ExpenseUser {
  id: string;
  name: string;
  email?: string;
  role?: string;
}

interface ExpenseRecord {
  id: string;
  expenseNo: string;
  categoryId: string;
  description: string;
  amount: number | string;
  currency: string;
  expenseDate: string;
  paymentMethod?: string | null;
  bankAccountId?: string | null;
  bankTxRef?: string | null;
  receiptUrl?: string | null;
  notes?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  submittedById: string;
  approvedById?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  paidAt?: string | null;
  createdAt: string;
  expense_categories?: ExpenseCategory | null;
  bank_accounts?: BankAccount | null;
  users_expense_records_submittedByIdTousers?: ExpenseUser | null;
  users_expense_records_approvedByIdTousers?: ExpenseUser | null;
}

type StatusTab = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

const PAYMENT_METHODS = [
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CASH', label: 'Cash' },
  { value: 'CHECK', label: 'Check / Cheque' },
  { value: 'MOBILE_MONEY', label: 'Mobile Money (Telebirr / CBE Birr)' },
];

const CURRENCIES = ['ETB', 'USD'];

const initialFormState = {
  categoryId: '',
  description: '',
  amount: '',
  currency: 'ETB',
  expenseDate: new Date().toISOString().split('T')[0],
  paymentMethod: 'BANK_TRANSFER',
  bankAccountId: '',
  bankTxRef: '',
  notes: '',
};

const formatMoney = (amount: number | string | null | undefined, currency = 'ETB') => {
  const num = Number(amount || 0);
  return `${currency} ${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const resolveReceiptUrl = (url?: string | null) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return url;
};

const isImageUrl = (url?: string | null) => {
  if (!url) return false;
  return /\.(png|jpe?g|webp|gif)$/i.test(url);
};

export default function ExpensesPage() {
  const user = useAuthStore((s) => s.user);
  const isAccountant = user?.role === 'ACCOUNTANT';
  const isManager = user?.role === 'GENERAL_MANAGER' || user?.role === 'OPERATIONS_MANAGER';

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Registration / Resubmission Modal (Accountant ONLY)
  const [showFormModal, setShowFormModal] = useState(false);
  const [resubmitTarget, setResubmitTarget] = useState<ExpenseRecord | null>(null);
  const [form, setForm] = useState(initialFormState);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Inspect & Manager Review Modal
  const [inspectTarget, setInspectTarget] = useState<ExpenseRecord | null>(null);
  const [reviewActionLoading, setReviewActionLoading] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Disbursement Modal (Pay Approved Expense)
  const [payTarget, setPayTarget] = useState<ExpenseRecord | null>(null);
  const [payBankId, setPayBankId] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payReference, setPayReference] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [expRes, catRes, bankRes] = await Promise.all([
        api.get('/expenses', { params: { limit: 100 } }),
        api.get('/expenses/categories'),
        api.get('/banking/accounts'),
      ]);
      setExpenses(expRes.data?.data || []);
      setCategories(catRes.data?.data || []);
      const activeAccounts: BankAccount[] = (bankRes.data?.data || []).filter((b: BankAccount) => b.isActive !== false);
      setBankAccounts(activeAccounts);
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to load expenses data.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    };
  }, [receiptPreviewUrl]);

  const counts = useMemo(() => {
    const pending = expenses.filter((e) => e.status === 'PENDING');
    const approved = expenses.filter((e) => e.status === 'APPROVED');
    const rejected = expenses.filter((e) => e.status === 'REJECTED');
    const paid = approved.filter((e) => Boolean(e.paidAt));
    const unpaidApproved = approved.filter((e) => !e.paidAt);

    return {
      allCount: expenses.length,
      pendingCount: pending.length,
      approvedCount: approved.length,
      rejectedCount: rejected.length,
      totalPendingAmount: pending.reduce((sum, e) => sum + Number(e.amount || 0), 0),
      totalUnpaidApprovedAmount: unpaidApproved.reduce((sum, e) => sum + Number(e.amount || 0), 0),
      totalPaidAmount: paid.reduce((sum, e) => sum + Number(e.amount || 0), 0),
      totalAllAmount: expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    };
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (statusTab !== 'ALL' && e.status !== statusTab) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = [
          e.expenseNo,
          e.description,
          e.expense_categories?.name,
          e.users_expense_records_submittedByIdTousers?.name,
          e.bankTxRef,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, statusTab, searchTerm]);

  const openNewExpenseModal = () => {
    if (!isAccountant) return;
    setResubmitTarget(null);
    setForm({
      ...initialFormState,
      categoryId: categories[0]?.id || '',
      bankAccountId: bankAccounts[0]?.id || '',
    });
    setReceiptFile(null);
    setReceiptPreviewUrl('');
    setFormError('');
    setShowFormModal(true);
  };

  const openResubmitModal = (expense: ExpenseRecord) => {
    if (!isAccountant) return;
    setResubmitTarget(expense);
    setForm({
      categoryId: expense.categoryId,
      description: expense.description,
      amount: String(Number(expense.amount || 0)),
      currency: expense.currency || 'ETB',
      expenseDate: expense.expenseDate ? new Date(expense.expenseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      paymentMethod: expense.paymentMethod || 'BANK_TRANSFER',
      bankAccountId: expense.bankAccountId || bankAccounts[0]?.id || '',
      bankTxRef: expense.bankTxRef || '',
      notes: expense.notes || '',
    });
    setReceiptFile(null);
    setReceiptPreviewUrl('');
    setFormError('');
    setShowFormModal(true);
  };

  const handleFileChange = (file: File | null) => {
    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    if (!file) {
      setReceiptFile(null);
      setReceiptPreviewUrl('');
      return;
    }
    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      setReceiptPreviewUrl(URL.createObjectURL(file));
    } else {
      setReceiptPreviewUrl('');
    }
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAccountant) return;
    setFormError('');

    const parsedAmount = Number(form.amount);
    if (!form.categoryId) return setFormError('Please select an expense category.');
    if (!form.description.trim()) return setFormError('Please enter a clear expense description.');
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return setFormError('Please enter a valid positive amount.');
    }
    if (!form.expenseDate) return setFormError('Please select the expense date.');

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('categoryId', form.categoryId);
      fd.append('description', form.description.trim());
      fd.append('amount', String(parsedAmount));
      fd.append('currency', form.currency || 'ETB');
      fd.append('expenseDate', form.expenseDate);
      if (form.paymentMethod) fd.append('paymentMethod', form.paymentMethod);
      if (form.bankAccountId) fd.append('bankAccountId', form.bankAccountId);
      if (form.bankTxRef.trim()) fd.append('bankTxRef', form.bankTxRef.trim());
      if (form.notes.trim()) fd.append('notes', form.notes.trim());
      if (receiptFile) fd.append('receipt', receiptFile);

      if (resubmitTarget) {
        await api.put(`/expenses/${resubmitTarget.id}/resubmit`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setBanner({
          type: 'success',
          text: `Expense ${resubmitTarget.expenseNo} corrected and resubmitted for Manager approval.`,
        });
      } else {
        const res = await api.post('/expenses', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const createdNo = res.data?.data?.expenseNo || 'New expense';
        setBanner({
          type: 'success',
          text: `${createdNo} registered and submitted to the Manager for approval.`,
        });
      }
      setShowFormModal(false);
      await loadData();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || 'Unable to submit expense. Please check your inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const openInspectModal = (expense: ExpenseRecord, startReject = false) => {
    setInspectTarget(expense);
    setShowRejectBox(startReject);
    setRejectReason('');
    setReviewError('');
  };

  const handleApprove = async (expense: ExpenseRecord) => {
    if (!isManager) return;
    setReviewError('');
    setReviewActionLoading(true);
    try {
      await api.put(`/expenses/${expense.id}/approve`);
      setBanner({
        type: 'success',
        text: `Expense ${expense.expenseNo} approved. Accounting has been notified for payment disbursement.`,
      });
      setInspectTarget(null);
      await loadData();
    } catch (err: any) {
      setReviewError(err?.response?.data?.message || 'Failed to approve expense.');
    } finally {
      setReviewActionLoading(false);
    }
  };

  const handleRejectSubmit = async () => {
    if (!isManager || !inspectTarget) return;
    setReviewError('');
    if (rejectReason.trim().length < 5) {
      setReviewError('Please provide a clear rejection reason (at least 5 characters).');
      return;
    }
    setReviewActionLoading(true);
    try {
      await api.put(`/expenses/${inspectTarget.id}/reject`, { reason: rejectReason.trim() });
      setBanner({
        type: 'success',
        text: `Expense ${inspectTarget.expenseNo} rejected with feedback. Accountant has been notified.`,
      });
      setInspectTarget(null);
      await loadData();
    } catch (err: any) {
      setReviewError(err?.response?.data?.message || 'Failed to reject expense.');
    } finally {
      setReviewActionLoading(false);
    }
  };

  const openPayModal = (expense: ExpenseRecord) => {
    setPayTarget(expense);
    setPayBankId(expense.bankAccountId || bankAccounts[0]?.id || '');
    setPayMethod(expense.paymentMethod || 'BANK_TRANSFER');
    setPayReference(expense.bankTxRef || '');
    setPayError('');
  };

  const handlePaySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    if (!payBankId) return setPayError('Please select a company bank account.');
    setPayError('');
    setPayLoading(true);
    try {
      await api.put(`/expenses/${payTarget.id}/pay`, {
        bankAccountId: payBankId,
        paymentMethod: payMethod,
        reference: payReference.trim() || undefined,
      });
      setBanner({
        type: 'success',
        text: `Payment disbursed for ${payTarget.expenseNo} and recorded in Banking.`,
      });
      setPayTarget(null);
      await loadData();
    } catch (err: any) {
      setPayError(err?.response?.data?.message || 'Failed to record payment disbursement.');
    } finally {
      setPayLoading(false);
    }
  };

  const statusBadge = (status: ExpenseRecord['status']) => {
    return <Badge status={status} />;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Expense Management & Approval
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {isAccountant
              ? 'Register operating expenses with supporting receipts and track Manager approval & disbursement.'
              : isManager
                ? 'Review expense requests submitted by Accounting, inspect supporting documents, and approve or reject.'
                : 'Operational expense records and approval status.'}
          </p>
        </div>

        {/* Strict RBAC: ONLY Accountant sees Register New Expense */}
        {isAccountant && (
          <button
            type="button"
            onClick={openNewExpenseModal}
            style={{
              padding: '10px 18px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #D4A574, #B88652)',
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(212,165,116,0.28)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>+</span>
            <span>Register New Expense</span>
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            border: `1px solid ${banner.type === 'success' ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)'}`,
            background: banner.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
            color: banner.type === 'success' ? '#10B981' : '#EF4444',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            fontSize: '0.875rem',
          }}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            style={{
              background: 'none',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              fontWeight: 700,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Manager Pending Queue Callout */}
      {isManager && counts.pendingCount > 0 && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '12px',
            border: '1px solid rgba(245,158,11,0.35)',
            background: 'rgba(245,158,11,0.08)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#F59E0B' }}>
              {counts.pendingCount} Expense Request{counts.pendingCount > 1 ? 's' : ''} Awaiting Your Review
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Total pending approval: {formatMoney(counts.totalPendingAmount)}. Inspect supporting documents before approving.
            </div>
          </div>
          {statusTab !== 'PENDING' && (
            <button
              type="button"
              onClick={() => setStatusTab('PENDING')}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(245,158,11,0.5)',
                background: 'rgba(245,158,11,0.15)',
                color: '#F59E0B',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              Show Pending Queue
            </button>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
        }}
      >
        <div className="card" style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Pending Approval
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#F59E0B', marginTop: '6px' }}>
            {formatMoney(counts.totalPendingAmount)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {counts.pendingCount} request{counts.pendingCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="card" style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Approved (Awaiting Payment)
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#3B82F6', marginTop: '6px' }}>
            {formatMoney(counts.totalUnpaidApprovedAmount)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Ready for disbursement
          </div>
        </div>

        <div className="card" style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Disbursed / Paid
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#10B981', marginTop: '6px' }}>
            {formatMoney(counts.totalPaidAmount)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Posted to bank ledger
          </div>
        </div>

        <div className="card" style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Rejected
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#EF4444', marginTop: '6px' }}>
            {counts.rejectedCount}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {isAccountant ? 'Can be corrected & resubmitted' : 'Returned to Accounting'}
          </div>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div
        className="card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'ALL', label: `All (${counts.allCount})` },
              { id: 'PENDING', label: `Pending (${counts.pendingCount})` },
              { id: 'APPROVED', label: `Approved (${counts.approvedCount})` },
              { id: 'REJECTED', label: `Rejected (${counts.rejectedCount})` },
            ] as { id: StatusTab; label: string }[]
          ).map((tab) => {
            const active = statusTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '8px',
                  border: active ? '1px solid #D4A574' : '1px solid var(--border-subtle)',
                  background: active ? 'rgba(212,165,116,0.16)' : 'transparent',
                  color: active ? '#D4A574' : 'var(--text-secondary)',
                  fontWeight: active ? 600 : 500,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search expense #, description, category, reference..."
          className="modal-input"
          style={{ width: '280px', maxWidth: '100%', padding: '8px 12px', fontSize: '0.83rem' }}
        />
      </div>

      {/* Expenses Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading expenses...
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              No expenses found
            </div>
            <div style={{ fontSize: '0.84rem' }}>
              {isAccountant
                ? 'Click "Register New Expense" to submit an expense for Manager approval.'
                : 'No expense records match the selected filter.'}
            </div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-subtle)',
                    background: 'rgba(255,255,255,0.02)',
                    textAlign: 'left',
                    color: 'var(--text-muted)',
                    fontSize: '0.75rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  <th style={{ padding: '12px 16px' }}>Expense #</th>
                  <th style={{ padding: '12px 14px' }}>Date</th>
                  <th style={{ padding: '12px 14px' }}>Category & Description</th>
                  <th style={{ padding: '12px 14px' }}>Amount</th>
                  <th style={{ padding: '12px 14px' }}>Submitted By</th>
                  <th style={{ padding: '12px 14px' }}>Receipt</th>
                  <th style={{ padding: '12px 14px' }}>Status</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.map((exp) => {
                  const canSelfApprove = exp.submittedById === user?.id;
                  return (
                    <tr
                      key={exp.id}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                        verticalAlign: 'middle',
                      }}
                    >
                      <td style={{ padding: '13px 16px', fontWeight: 600, color: '#D4A574', whiteSpace: 'nowrap' }}>
                        {exp.expenseNo}
                      </td>
                      <td style={{ padding: '13px 14px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {formatDate(exp.expenseDate)}
                      </td>
                      <td style={{ padding: '13px 14px', maxWidth: '300px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {exp.expense_categories?.name || 'Uncategorized'}
                        </div>
                        <div
                          style={{
                            fontSize: '0.8rem',
                            color: 'var(--text-muted)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={exp.description}
                        >
                          {exp.description}
                        </div>
                        {exp.status === 'REJECTED' && exp.rejectionReason && (
                          <div style={{ fontSize: '0.76rem', color: '#EF4444', marginTop: '3px' }}>
                            Reason: {exp.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '13px 14px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatMoney(exp.amount, exp.currency || 'ETB')}
                      </td>
                      <td style={{ padding: '13px 14px', color: 'var(--text-secondary)' }}>
                        <div>{exp.users_expense_records_submittedByIdTousers?.name || '—'}</div>
                        {exp.bank_accounts && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {exp.bank_accounts.bankName}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '13px 14px' }}>
                        {exp.receiptUrl ? (
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: '6px',
                              background: 'rgba(16,185,129,0.12)',
                              color: '#10B981',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}
                          >
                            Attached
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>None</span>
                        )}
                      </td>
                      <td style={{ padding: '13px 14px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                          {statusBadge(exp.status)}
                          {exp.status === 'APPROVED' && (
                            <span
                              style={{
                                fontSize: '0.72rem',
                                color: exp.paidAt ? '#10B981' : '#3B82F6',
                                fontWeight: 600,
                              }}
                            >
                              {exp.paidAt ? `Paid ${formatDate(exp.paidAt)}` : 'Unpaid'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '13px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() => openInspectModal(exp, false)}
                            style={{
                              padding: '6px 11px',
                              borderRadius: '7px',
                              border: '1px solid var(--border-subtle)',
                              background: 'transparent',
                              color: 'var(--text-primary)',
                              fontSize: '0.78rem',
                              fontWeight: 500,
                              cursor: 'pointer',
                            }}
                          >
                            {isManager && exp.status === 'PENDING' ? 'Inspect & Review' : 'Details'}
                          </button>

                          {isManager && exp.status === 'PENDING' && !canSelfApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprove(exp)}
                                style={{
                                  padding: '6px 11px',
                                  borderRadius: '7px',
                                  border: '1px solid rgba(16,185,129,0.4)',
                                  background: 'rgba(16,185,129,0.14)',
                                  color: '#10B981',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => openInspectModal(exp, true)}
                                style={{
                                  padding: '6px 11px',
                                  borderRadius: '7px',
                                  border: '1px solid rgba(239,68,68,0.4)',
                                  background: 'rgba(239,68,68,0.12)',
                                  color: '#EF4444',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Reject
                              </button>
                            </>
                          )}

                          {isAccountant && exp.status === 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => openResubmitModal(exp)}
                              style={{
                                padding: '6px 11px',
                                borderRadius: '7px',
                                border: '1px solid rgba(212,165,116,0.45)',
                                background: 'rgba(212,165,116,0.15)',
                                color: '#D4A574',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Correct & Resubmit
                            </button>
                          )}

                          {exp.status === 'APPROVED' && !exp.paidAt && (
                            <button
                              type="button"
                              onClick={() => openPayModal(exp)}
                              style={{
                                padding: '6px 11px',
                                borderRadius: '7px',
                                border: '1px solid rgba(59,130,246,0.45)',
                                background: 'rgba(59,130,246,0.14)',
                                color: '#60A5FA',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Disburse Payment
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ACCOUNTANT ONLY: Structured Expense Registration / Resubmission Modal */}
      {isAccountant && (
        <Modal
          open={showFormModal}
          onClose={() => setShowFormModal(false)}
          title={
            resubmitTarget
              ? `Correct & Resubmit ${resubmitTarget.expenseNo}`
              : 'Register New Expense'
          }
          width={740}
        >
          <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {resubmitTarget?.rejectionReason && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(239,68,68,0.4)',
                  background: 'rgba(239,68,68,0.08)',
                  color: '#FCA5A5',
                  fontSize: '0.84rem',
                }}
              >
                <strong style={{ color: '#EF4444' }}>Manager Rejection Reason: </strong>
                {resubmitTarget.rejectionReason}
              </div>
            )}

            {formError && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(239,68,68,0.35)',
                  color: '#EF4444',
                  fontSize: '0.84rem',
                }}
              >
                {formError}
              </div>
            )}

            {/* Section A: Expense Details */}
            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(255,255,255,0.02)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#D4A574', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                A. Expense Details
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px' }}>
                <div className="modal-field" style={{ margin: 0 }}>
                  <label className="modal-label">Expense Category *</label>
                  <select
                    className="modal-select"
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    required
                  >
                    <option value="">Select category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="modal-field" style={{ margin: 0 }}>
                  <label className="modal-label">Expense Date *</label>
                  <input
                    type="date"
                    className="modal-input"
                    value={form.expenseDate}
                    onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="modal-field" style={{ margin: 0 }}>
                <label className="modal-label">Description *</label>
                <input
                  type="text"
                  className="modal-input"
                  placeholder="e.g., Monthly office stationery & printer toner (Invoice #412)"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  required
                />
              </div>

              <div className="modal-field" style={{ margin: 0 }}>
                <label className="modal-label">Notes / Business Justification (Optional)</label>
                <textarea
                  className="modal-input"
                  rows={2}
                  placeholder="Add vendor details, department allocation, or context for the Manager..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  style={{ resize: 'vertical' }}
                />
              </div>
            </div>

            {/* Section B: Financial Information */}
            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(255,255,255,0.02)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#D4A574', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                B. Financial Information
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr 1fr', gap: '12px' }}>
                <div className="modal-field" style={{ margin: 0 }}>
                  <label className="modal-label">Amount *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="modal-input"
                    placeholder="0.00"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    required
                  />
                </div>

                <div className="modal-field" style={{ margin: 0 }}>
                  <label className="modal-label">Currency</label>
                  <select
                    className="modal-select"
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="modal-field" style={{ margin: 0 }}>
                  <label className="modal-label">Payment Method</label>
                  <select
                    className="modal-select"
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.value} value={pm.value}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '12px' }}>
                <div className="modal-field" style={{ margin: 0 }}>
                  <label className="modal-label">Company Bank Account</label>
                  <select
                    className="modal-select"
                    value={form.bankAccountId}
                    onChange={(e) => setForm({ ...form, bankAccountId: e.target.value })}
                  >
                    <option value="">Select active account...</option>
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.bankName} — {acc.accountName} ({formatMoney(acc.balance, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="modal-field" style={{ margin: 0 }}>
                  <label className="modal-label">Reference / Voucher #</label>
                  <input
                    type="text"
                    className="modal-input"
                    placeholder="e.g., PV-2026-089 or FT ref"
                    value={form.bankTxRef}
                    onChange={(e) => setForm({ ...form, bankTxRef: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section C: Supporting Documents */}
            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(255,255,255,0.02)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#D4A574', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                C. Supporting Documents (Receipt / Invoice)
              </div>

              <label
                style={{
                  border: '1.5px dashed var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '16px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: 'rgba(255,255,255,0.015)',
                  display: 'block',
                }}
              >
                <input
                  type="file"
                  accept="image/*,.pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                />
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {receiptFile ? receiptFile.name : 'Click to upload receipt or invoice (PNG, JPG, PDF)'}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {receiptFile
                    ? `${(receiptFile.size / 1024).toFixed(1)} KB selected`
                    : resubmitTarget?.receiptUrl
                      ? 'Leave empty to keep existing attached receipt'
                      : 'Recommended for faster Manager verification'}
                </div>
              </label>

              {receiptPreviewUrl && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <img
                    src={receiptPreviewUrl}
                    alt="Receipt preview"
                    style={{ maxHeight: '110px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}
                  />
                  <button
                    type="button"
                    onClick={() => handleFileChange(null)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '6px',
                      border: '1px solid rgba(239,68,68,0.4)',
                      background: 'transparent',
                      color: '#EF4444',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                    }}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* Section D: Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '4px' }}>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                style={{
                  padding: '10px 16px',
                  borderRadius: '9px',
                  border: '1px solid var(--border-subtle)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <SubmitBtn
                loading={submitting}
                label={resubmitTarget ? 'Resubmit for Manager Approval' : 'Submit for Manager Approval'}
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Inspect & Manager Approval/Rejection Modal */}
      <Modal
        open={Boolean(inspectTarget)}
        onClose={() => setInspectTarget(null)}
        title={inspectTarget ? `Expense Review — ${inspectTarget.expenseNo}` : 'Expense Details'}
        width={680}
      >
        {inspectTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {reviewError && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(239,68,68,0.35)',
                  color: '#EF4444',
                  fontSize: '0.84rem',
                }}
              >
                {reviewError}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '14px 16px',
                borderRadius: '10px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Requested Amount</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#D4A574' }}>
                  {formatMoney(inspectTarget.amount, inspectTarget.currency || 'ETB')}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                {statusBadge(inspectTarget.status)}
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                  Expense Date: {formatDate(inspectTarget.expenseDate)}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
                padding: '14px 16px',
                borderRadius: '10px',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.84rem',
              }}
            >
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Category</div>
                <div style={{ fontWeight: 600 }}>{inspectTarget.expense_categories?.name || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Submitted By</div>
                <div style={{ fontWeight: 600 }}>
                  {inspectTarget.users_expense_records_submittedByIdTousers?.name || '—'}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Payment Method</div>
                <div style={{ fontWeight: 600 }}>{inspectTarget.paymentMethod || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Bank Account</div>
                <div style={{ fontWeight: 600 }}>
                  {inspectTarget.bank_accounts
                    ? `${inspectTarget.bank_accounts.bankName} (${inspectTarget.bank_accounts.accountNumber})`
                    : '—'}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Reference</div>
                <div style={{ fontWeight: 600 }}>{inspectTarget.bankTxRef || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Disbursement Status</div>
                <div style={{ fontWeight: 600 }}>
                  {inspectTarget.paidAt ? `Paid on ${formatDate(inspectTarget.paidAt)}` : 'Not yet disbursed'}
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Description</div>
                <div style={{ fontWeight: 500, marginTop: '2px' }}>{inspectTarget.description}</div>
              </div>
              {inspectTarget.notes && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Notes</div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>{inspectTarget.notes}</div>
                </div>
              )}
            </div>

            {inspectTarget.rejectionReason && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(239,68,68,0.4)',
                  background: 'rgba(239,68,68,0.08)',
                  fontSize: '0.84rem',
                  color: '#FCA5A5',
                }}
              >
                <strong style={{ color: '#EF4444' }}>Rejection Reason: </strong>
                {inspectTarget.rejectionReason}
              </div>
            )}

            {/* Supporting Receipt */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px' }}>
                Supporting Document
              </div>
              {inspectTarget.receiptUrl ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {isImageUrl(inspectTarget.receiptUrl) && (
                    <img
                      src={resolveReceiptUrl(inspectTarget.receiptUrl)}
                      alt="Supporting receipt"
                      style={{
                        maxHeight: '220px',
                        maxWidth: '100%',
                        objectFit: 'contain',
                        borderRadius: '8px',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  )}
                  <a
                    href={resolveReceiptUrl(inspectTarget.receiptUrl)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: '#D4A574', fontSize: '0.84rem', fontWeight: 600 }}
                  >
                    Open Supporting Document in New Tab ↗
                  </a>
                </div>
              ) : (
                <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                  No supporting receipt uploaded.
                </div>
              )}
            </div>

            {/* Manager Rejection Reason Box */}
            {isManager && inspectTarget.status === 'PENDING' && showRejectBox && (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(239,68,68,0.35)',
                  background: 'rgba(239,68,68,0.06)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <label className="modal-label" style={{ color: '#EF4444' }}>
                  Rejection Reason (Required — sent to Accountant) *
                </label>
                <textarea
                  className="modal-input"
                  rows={3}
                  placeholder="Explain why this expense is rejected and what needs correction..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setShowRejectBox(false)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      background: 'transparent',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={reviewActionLoading}
                    onClick={handleRejectSubmit}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#EF4444',
                      color: '#fff',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {reviewActionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                  </button>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                style={{
                  padding: '9px 16px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>

              {isManager &&
                inspectTarget.status === 'PENDING' &&
                inspectTarget.submittedById !== user?.id &&
                !showRejectBox && (
                  <>
                    <button
                      type="button"
                      disabled={reviewActionLoading}
                      onClick={() => setShowRejectBox(true)}
                      style={{
                        padding: '9px 16px',
                        borderRadius: '8px',
                        border: '1px solid rgba(239,68,68,0.45)',
                        background: 'rgba(239,68,68,0.12)',
                        color: '#EF4444',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Reject Expense
                    </button>
                    <button
                      type="button"
                      disabled={reviewActionLoading}
                      onClick={() => handleApprove(inspectTarget)}
                      style={{
                        padding: '9px 18px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#10B981',
                        color: '#fff',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {reviewActionLoading ? 'Approving...' : 'Approve Expense'}
                    </button>
                  </>
                )}
            </div>
          </div>
        )}
      </Modal>

      {/* Disbursement Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={payTarget ? `Disburse Payment — ${payTarget.expenseNo}` : 'Disburse Payment'}
        width={500}
      >
        {payTarget && (
          <form onSubmit={handlePaySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'rgba(59,130,246,0.08)',
                border: '1px solid rgba(59,130,246,0.3)',
                fontSize: '0.85rem',
              }}
            >
              <div>
                Disbursing <strong>{formatMoney(payTarget.amount, payTarget.currency || 'ETB')}</strong> for{' '}
                <strong>{payTarget.description}</strong>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                This will atomically debit the selected bank account and create a bank ledger transaction.
              </div>
            </div>

            {payError && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'rgba(239,68,68,0.12)',
                  color: '#EF4444',
                  fontSize: '0.83rem',
                }}
              >
                {payError}
              </div>
            )}

            <div className="modal-field" style={{ margin: 0 }}>
              <label className="modal-label">Company Bank Account *</label>
              <select
                className="modal-select"
                value={payBankId}
                onChange={(e) => setPayBankId(e.target.value)}
                required
              >
                <option value="">Select account...</option>
                {bankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.bankName} — {acc.accountName} ({formatMoney(acc.balance, acc.currency)})
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field" style={{ margin: 0 }}>
              <label className="modal-label">Payment Method</label>
              <select
                className="modal-select"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field" style={{ margin: 0 }}>
              <label className="modal-label">Bank Reference / Receipt #</label>
              <input
                type="text"
                className="modal-input"
                placeholder="e.g., FT26330..."
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                style={{
                  padding: '9px 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <SubmitBtn loading={payLoading} label="Confirm Disbursement" />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
