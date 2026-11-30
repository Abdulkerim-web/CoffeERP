import React, { useState, useEffect } from 'react';
import Modal, { SubmitBtn, Badge } from '../components/Modal';
import api from '../lib/api';

interface BankAccount {
  id: string;
  accountNumber: string;
  bankName: string;
  accountName: string;
  currency: string;
  balance: number;
  isActive: boolean;
}

interface BankTransaction {
  id: string;
  transactionNo: string;
  bankAccountId: string;
  type: 'CREDIT' | 'DEPOSIT' | 'DEBIT' | 'WITHDRAWAL';
  amount: number;
  balanceAfter: number;
  description: string;
  transactionDate: string;
}

const isInflowType = (type: string) => type === 'CREDIT' || type === 'DEPOSIT';

const th: React.CSSProperties = {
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
const td: React.CSSProperties = {
  padding: '0.75rem 1rem',
  fontSize: '0.83rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.03)',
};

function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div style={{
      background: 'var(--card-bg)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 14,
      padding: '1.3rem 1.6rem',
      minWidth: 180,
      flex: 1,
    }}>
      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{label}</div>
      <div style={{ fontSize: '1.6rem', fontWeight: 700, color: accent ?? 'var(--text-primary)', lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

export default function BankingPage() {
  const [activeTab, setActiveTab] = useState<'accounts' | 'transactions'>('accounts');
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAccModal, setShowAccModal] = useState(false);
  const [accForm, setAccForm] = useState({
    accountNumber: '', bankName: '', accountName: '', currency: 'ETB', balance: '0',
  });
  const [accSubmitting, setAccSubmitting] = useState(false);

  const [showTxModal, setShowTxModal] = useState(false);
  const [txForm, setTxForm] = useState({
    transactionNo: '', bankAccountId: '', type: 'CREDIT' as 'CREDIT' | 'DEBIT',
    amount: '', description: '', transactionDate: new Date().toISOString().split('T')[0],
  });
  const [txSubmitting, setTxSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [accRes, txRes] = await Promise.all([
        api.get('/banking/accounts'),
        api.get('/banking/transactions'),
      ]);
      const accList = accRes.data.data ?? accRes.data;
      setAccounts(accList);
      setTransactions(txRes.data.data ?? txRes.data);
      if (Array.isArray(accList) && accList.length > 0) {
        setTxForm(f => f.bankAccountId ? f : { ...f, bankAccountId: accList[0].id });
      }
    } catch (e: any) {
      alert('Failed to load banking data: ' + (e?.response?.data?.message ?? e.message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const handleAccSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccSubmitting(true);
    try {
      await api.post('/banking/accounts', {
        ...accForm,
        balance: parseFloat(accForm.balance) || 0,
      });
      setShowAccModal(false);
      setAccForm({ accountNumber: '', bankName: '', accountName: '', currency: 'ETB', balance: '0' });
      await loadAll();
    } catch (e: any) {
      alert('Error creating account: ' + (e?.response?.data?.message ?? e.message));
    } finally {
      setAccSubmitting(false);
    }
  };

  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxSubmitting(true);
    try {
      await api.post('/banking/transactions', {
        ...txForm,
        bankAccountId: txForm.bankAccountId,
        amount: parseFloat(txForm.amount),
      });
      setShowTxModal(false);
      setTxForm({
        transactionNo: '', bankAccountId: '', type: 'CREDIT',
        amount: '', description: '', transactionDate: new Date().toISOString().split('T')[0],
      });
      await loadAll();
    } catch (e: any) {
      alert('Error recording transaction: ' + (e?.response?.data?.message ?? e.message));
    } finally {
      setTxSubmitting(false);
    }
  };

  const totalETB = accounts.filter(a => a.currency === 'ETB').reduce((s, a) => s + a.balance, 0);
  const totalUSD = accounts.filter(a => a.currency === 'USD').reduce((s, a) => s + a.balance, 0);
  const totalCredits = transactions.filter(t => isInflowType(t.type)).reduce((s, t) => s + t.amount, 0);
  const totalDebits = transactions.filter(t => !isInflowType(t.type)).reduce((s, t) => s + t.amount, 0);

  const fmtAmt = (n: number, cur = 'ETB') =>
    `${cur} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const accById = (id: string) => accounts.find(a => a.id === id);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: 'var(--text-muted)', fontSize: '1rem' }}>
        Loading banking data…
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: 1200, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.8rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>Banking</h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Manage accounts and financial transactions</p>
        </div>
        {activeTab === 'accounts' ? (
          <button
            onClick={() => setShowAccModal(true)}
            style={{ background: 'linear-gradient(135deg,#6c63ff,#4f46e5)', color: '#fff', border: 'none', borderRadius: 10, padding: '0.6rem 1.2rem', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>+</span> New Account
          </button>
        ) : (
          <button
            onClick={() => setShowTxModal(true)}
            style={{ background: 'linear-gradient(135deg,#6c63ff,#4f46e5)', color: '#fff', border: 'none', borderRadius: 10, padding: '0.6rem 1.2rem', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>+</span> Record Transaction
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: '1.6rem', background: 'var(--card-bg)', border: '1px solid var(--border-subtle)', borderRadius: 10, padding: 4, width: 'fit-content' }}>
        {(['accounts', 'transactions'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              background: activeTab === tab ? 'linear-gradient(135deg,#6c63ff,#4f46e5)' : 'transparent',
              color: activeTab === tab ? '#fff' : 'var(--text-muted)',
              border: 'none', borderRadius: 7, padding: '0.45rem 1.1rem',
              fontWeight: 600, fontSize: '0.83rem', cursor: 'pointer', textTransform: 'capitalize', transition: 'all 0.2s',
            }}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* ACCOUNTS TAB */}
      {activeTab === 'accounts' && (
        <>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.8rem', flexWrap: 'wrap' }}>
            <KpiCard label="Total ETB Balance" value={`ETB ${totalETB.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} sub={`${accounts.filter(a => a.currency === 'ETB').length} account(s)`} accent="#6c63ff" />
            <KpiCard label="Total USD Balance" value={`USD ${totalUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} sub={`${accounts.filter(a => a.currency === 'USD').length} account(s)`} accent="#3b82f6" />
            <KpiCard label="Total Accounts" value={String(accounts.length)} sub={`${accounts.filter(a => a.isActive).length} active`} />
          </div>

          <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border-subtle)', borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.4rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>Bank Accounts</span>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{accounts.length} record(s)</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Account Number', 'Bank Name', 'Account Name', 'Currency', 'Balance', 'Status'].map(h => (
                      <th key={h} style={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {accounts.length === 0 ? (
                    <tr><td colSpan={6} style={{ ...td, textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>No accounts found. Create one to get started.</td></tr>
                  ) : accounts.map(acc => (
                    <tr key={acc.id}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.025)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      <td style={{ ...td, fontFamily: 'monospace', fontWeight: 600, color: 'var(--text-primary)' }}>{acc.accountNumber}</td>
                      <td style={td}>{acc.bankName}</td>
                      <td style={td}>{acc.accountName}</td>
                      <td style={td}>
                        <span style={{ background: 'rgba(108,99,255,0.15)', color: '#a89cff', fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>
                          {acc.currency}
                        </span>
                      </td>
                      <td style={{ ...td, fontWeight: 700, color: acc.balance >= 0 ? '#34d399' : '#f87171' }}>
                        {fmtAmt(acc.balance, acc.currency)}
                      </td>
                      <td style={td}>
                        <Badge status={acc.isActive ? 'ACTIVE' : 'INACTIVE'}/>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TRANSACTIONS TAB */}
      {activeTab === 'transactions' && (
        <>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.8rem', flexWrap: 'wrap' }}>
            <KpiCard label="Total Credits / Deposits" value={`ETB ${totalCredits.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} sub={`${transactions.filter(t => isInflowType(t.type)).length} inflow(s)`} accent="#34d399" />
            <KpiCard label="Total Debits / Withdrawals" value={`ETB ${totalDebits.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} sub={`${transactions.filter(t => !isInflowType(t.type)).length} outflow(s)`} accent="#f87171" />
            <KpiCard label="Net Position" value={`ETB ${(totalCredits - totalDebits).toLocaleString('en-US', { minimumFractionDigits: 2 })}`} sub="Inflows − Outflows" accent={totalCredits - totalDebits >= 0 ? '#34d399' : '#f87171'} />
            <KpiCard label="Total Transactions" value={String(transactions.length)} sub="All time" />
          </div>

          <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border-subtle)', borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.4rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>Transaction Ledger</span>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{transactions.length} record(s)</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Txn No.', 'Date', 'Account', 'Type', 'Amount', 'Balance After', 'Description'].map(h => (
                      <th key={h} style={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions.length === 0 ? (
                    <tr><td colSpan={7} style={{ ...td, textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>No transactions recorded yet.</td></tr>
                  ) : transactions.map(tx => {
                    const acc = accById(tx.bankAccountId);
                    return (
                      <tr key={tx.id}
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.025)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ ...td, fontFamily: 'monospace', fontWeight: 600, color: 'var(--text-primary)' }}>{tx.transactionNo}</td>
                        <td style={td}>{new Date(tx.transactionDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' })}</td>
                        <td style={td}>{acc ? `${acc.bankName} · ${acc.accountNumber}` : `ID ${tx.bankAccountId}`}</td>
                        <td style={td}>
                          <span style={{
                            background: isInflowType(tx.type) ? 'rgba(52,211,153,0.12)' : 'rgba(248,113,113,0.12)',
                            color: isInflowType(tx.type) ? '#34d399' : '#f87171',
                            fontSize: '0.72rem', fontWeight: 700, padding: '3px 10px', borderRadius: 20,
                          }}>
                            {isInflowType(tx.type) ? '▲ DEPOSIT (IN)' : '▼ WITHDRAWAL (OUT)'}
                          </span>
                        </td>
                        <td style={{ ...td, fontWeight: 700, color: isInflowType(tx.type) ? '#34d399' : '#f87171' }}>
                          {isInflowType(tx.type) ? '+' : '−'} ETB {tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ ...td, color: 'var(--text-primary)', fontWeight: 600 }}>
                          ETB {(tx.balanceAfter ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ ...td, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tx.description}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* NEW ACCOUNT MODAL */}
      <Modal open={showAccModal} onClose={() => setShowAccModal(false)} title="New Bank Account">
        <form onSubmit={handleAccSubmit}>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Account Number</label>
              <input className="modal-input" required placeholder="e.g. 1000234567890" value={accForm.accountNumber}
                onChange={e => setAccForm(f => ({ ...f, accountNumber: e.target.value }))} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Bank Name</label>
              <input className="modal-input" required placeholder="e.g. Commercial Bank of Ethiopia" value={accForm.bankName}
                onChange={e => setAccForm(f => ({ ...f, bankName: e.target.value }))} />
            </div>
          </div>
          <div className="modal-field">
            <label className="modal-label">Account Name</label>
            <input className="modal-input" required placeholder="e.g. Design Flavor Coffee PLC" value={accForm.accountName}
              onChange={e => setAccForm(f => ({ ...f, accountName: e.target.value }))} />
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Currency</label>
              <select className="modal-select" value={accForm.currency}
                onChange={e => setAccForm(f => ({ ...f, currency: e.target.value }))}>
                <option value="ETB">ETB — Ethiopian Birr</option>
                <option value="USD">USD — US Dollar</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Opening Balance</label>
              <input className="modal-input" type="number" min="0" step="0.01" placeholder="0.00" value={accForm.balance}
                onChange={e => setAccForm(f => ({ ...f, balance: e.target.value }))} />
            </div>
          </div>
          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" onClick={() => setShowAccModal(false)}
              style={{ background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '0.5rem 1.1rem', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}>
              Cancel
            </button>
            <SubmitBtn loading={accSubmitting} label="Create Account"/>
          </div>
        </form>
      </Modal>

      {/* RECORD TRANSACTION MODAL */}
      <Modal open={showTxModal} onClose={() => setShowTxModal(false)} title="Record Transaction">
        <form onSubmit={handleTxSubmit}>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Transaction No.</label>
              <input className="modal-input" required placeholder="e.g. TXN-2024-001" value={txForm.transactionNo}
                onChange={e => setTxForm(f => ({ ...f, transactionNo: e.target.value }))} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Transaction Date</label>
              <input className="modal-input" type="date" required value={txForm.transactionDate}
                onChange={e => setTxForm(f => ({ ...f, transactionDate: e.target.value }))} />
            </div>
          </div>
          <div className="modal-field">
            <label className="modal-label">Bank Account</label>
            <select className="modal-select" required value={txForm.bankAccountId}
              onChange={e => setTxForm(f => ({ ...f, bankAccountId: e.target.value }))}>
              <option value="">— Select account —</option>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>
                  {a.bankName} · {a.accountNumber} ({a.currency}) — Bal: {a.balance.toLocaleString()}
                </option>
              ))}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Type</label>
              <select className="modal-select" value={txForm.type}
                onChange={e => setTxForm(f => ({ ...f, type: e.target.value as 'CREDIT' | 'DEBIT' }))}>
                <option value="CREDIT">▲ CREDIT (Money In)</option>
                <option value="DEBIT">▼ DEBIT (Money Out)</option>
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Amount</label>
              <input className="modal-input" type="number" min="0.01" step="0.01" required placeholder="0.00" value={txForm.amount}
                onChange={e => setTxForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
          </div>
          <div className="modal-field">
            <label className="modal-label">Description</label>
            <input className="modal-input" required placeholder="Brief description of this transaction" value={txForm.description}
              onChange={e => setTxForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div style={{
            marginTop: '0.75rem', padding: '0.65rem 1rem', borderRadius: 8,
            background: txForm.type === 'CREDIT' ? 'rgba(52,211,153,0.08)' : 'rgba(248,113,113,0.08)',
            border: `1px solid ${txForm.type === 'CREDIT' ? 'rgba(52,211,153,0.3)' : 'rgba(248,113,113,0.3)'}`,
            color: txForm.type === 'CREDIT' ? '#34d399' : '#f87171',
            fontSize: '0.8rem', fontWeight: 600,
          }}>
            {txForm.type === 'CREDIT' ? '▲ This will increase the account balance' : '▼ This will decrease the account balance'}
            {txForm.amount && ` by ETB ${parseFloat(txForm.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          </div>
          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" onClick={() => setShowTxModal(false)}
              style={{ background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '0.5rem 1.1rem', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}>
              Cancel
            </button>
            <SubmitBtn loading={txSubmitting} label="Record Transaction"/>
          </div>
        </form>
      </Modal>
    </div>
  );
}
