import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

const ALERT_TYPES = [
  { value: 'LOW_STOCK', label: '📦 Low Stock', icon: '📦' },
  { value: 'OVERDUE_INVOICE', label: '💰 Overdue Invoice', icon: '💰' },
  { value: 'MAINTENANCE_DUE', label: '🔧 Maintenance Due', icon: '🔧' },
  { value: 'QUALITY_FAILED', label: '❌ Quality Failed', icon: '❌' },
  { value: 'PAYMENT_DUE', label: '💳 Payment Due', icon: '💳' },
  { value: 'DELIVERY_DELAYED', label: '🚚 Delivery Delayed', icon: '🚚' },
];

const ROLES = [
  'GENERAL_MANAGER',
  'OPERATIONS_MANAGER',
  'SALES_REP',
  'INVENTORY_MANAGER',
  'HEAD_ROASTER',
  'STORE_KEEPER',
  'ACCOUNTANT',
  'HR_MANAGER',
  'QUALITY_INSPECTOR',
  'DELIVERY_DRIVER',
];

interface AlertRule {
  id: string;
  name: string;
  alertType: string;
  description?: string;
  isEnabled: boolean;
  threshold?: number;
  checkIntervalMinutes: number;
  notifyViaEmail: boolean;
  notifyViaTelegram: boolean;
  notifyInApp: boolean;
  recipientRoles: string[];
  recipientEmails: string[];
  lastCheckedAt?: string;
  lastTriggeredAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface AlertHistory {
  id: string;
  alertRuleId: string;
  severity: string;
  message: string;
  entityType?: string;
  entityId?: string;
  triggeredAt: string;
  alertRule?: AlertRule;
}

export default function AlertRulesPage() {
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [history, setHistory] = useState<AlertHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'rules' | 'history'>('rules');
  const [showModal, setShowModal] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [testLoading, setTestLoading] = useState<string | null>(null);

  // Form state
  const [form, setForm] = useState<Partial<AlertRule>>({
    name: '',
    alertType: 'LOW_STOCK',
    description: '',
    isEnabled: true,
    threshold: 100,
    checkIntervalMinutes: 60,
    notifyViaEmail: true,
    notifyViaTelegram: false,
    notifyInApp: true,
    recipientRoles: ['GENERAL_MANAGER'],
    recipientEmails: [],
  });
  const [emailInput, setEmailInput] = useState('');

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [rulesRes, historyRes] = await Promise.all([
        api.get('/alerts/rules'),
        api.get('/alerts/history'),
      ]);
      setRules(Array.isArray(rulesRes.data?.data) ? rulesRes.data.data : []);
      setHistory(Array.isArray(historyRes.data?.data) ? historyRes.data.data : []);
    } catch (err) {
      console.error('Failed to load alert data:', err);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setEditingRule(null);
    setForm({
      name: '',
      alertType: 'LOW_STOCK',
      description: '',
      isEnabled: true,
      threshold: 100,
      checkIntervalMinutes: 60,
      notifyViaEmail: true,
      notifyViaTelegram: false,
      notifyInApp: true,
      recipientRoles: ['GENERAL_MANAGER'],
      recipientEmails: [],
    });
    setEmailInput('');
    setShowModal(true);
  }

  function openEditModal(rule: AlertRule) {
    setEditingRule(rule);
    setForm({
      name: rule.name,
      alertType: rule.alertType,
      description: rule.description || '',
      isEnabled: rule.isEnabled,
      threshold: rule.threshold || 100,
      checkIntervalMinutes: rule.checkIntervalMinutes,
      notifyViaEmail: rule.notifyViaEmail,
      notifyViaTelegram: rule.notifyViaTelegram,
      notifyInApp: rule.notifyInApp,
      recipientRoles: rule.recipientRoles,
      recipientEmails: rule.recipientEmails,
    });
    setEmailInput('');
    setShowModal(true);
  }

  async function handleSubmit() {
    try {
      if (editingRule) {
        await api.patch(`/alerts/rules/${editingRule.id}`, form);
      } else {
        await api.post('/alerts/rules', form);
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save alert rule');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this alert rule?')) return;
    try {
      await api.delete(`/alerts/rules/${id}`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete alert rule');
    }
  }

  async function toggleEnabled(id: string, isEnabled: boolean) {
    try {
      await api.patch(`/alerts/rules/${id}`, { isEnabled: !isEnabled });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update alert rule');
    }
  }

  async function triggerTest(type: string) {
    setTestLoading(type);
    try {
      const endpoint = type === 'LOW_STOCK' ? 'low-stock' :
                       type === 'OVERDUE_INVOICE' ? 'overdue-invoices' :
                       type === 'MAINTENANCE_DUE' ? 'maintenance-due' : '';
      await api.post(`/alerts/trigger/${endpoint}`);
      alert('Test alert triggered successfully! Check your notifications.');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to trigger test alert');
    } finally {
      setTestLoading(null);
    }
  }

  function addEmail() {
    const email = emailInput.trim();
    if (!email) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert('Please enter a valid email address');
      return;
    }
    if (form.recipientEmails?.includes(email)) {
      alert('Email already added');
      return;
    }
    setForm({ ...form, recipientEmails: [...(form.recipientEmails || []), email] });
    setEmailInput('');
  }

  function removeEmail(email: string) {
    setForm({ ...form, recipientEmails: form.recipientEmails?.filter(e => e !== email) });
  }

  function toggleRole(role: string) {
    const roles = form.recipientRoles || [];
    if (roles.includes(role)) {
      setForm({ ...form, recipientRoles: roles.filter(r => r !== role) });
    } else {
      setForm({ ...form, recipientRoles: [...roles, role] });
    }
  }

  function getSeverityColor(severity: string) {
    switch (severity) {
      case 'critical': return { bg: 'rgba(239,68,68,.12)', color: '#ef4444', icon: '🚨' };
      case 'warning': return { bg: 'rgba(245,158,11,.12)', color: '#f59e0b', icon: '⚠️' };
      case 'info': return { bg: 'rgba(6,182,212,.12)', color: '#06b6d4', icon: 'ℹ️' };
      default: return { bg: 'rgba(148,163,184,.12)', color: '#94a3b8', icon: '📢' };
    }
  }

  function timeAgo(d: string) {
    const diff = Date.now() - new Date(d).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }

  const enabledRules = rules.filter(r => r.isEnabled).length;
  const recentAlerts = history.filter(h => new Date(h.triggeredAt).getTime() > Date.now() - 24 * 60 * 60 * 1000).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            🔔 Alert Rules Management
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
            Configure automated monitoring and notifications
          </p>
        </div>
        <button
          onClick={openCreateModal}
          style={{
            padding: '10px 20px',
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            border: 'none',
            borderRadius: 8,
            color: '#fff',
            fontSize: 14,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
          <span style={{ fontSize: 16 }}>➕</span> Create Alert Rule
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12 }}>
        {[
          ['Total Rules', rules.length, '📋', '#6366f1'],
          ['Enabled', enabledRules, '✅', '#10b981'],
          ['Disabled', rules.length - enabledRules, '⏸️', '#64748b'],
          ['Alerts (24h)', recentAlerts, '🚨', '#f59e0b'],
        ].map(([label, value, icon, color]) => (
          <div key={label as string} className="card" style={{ padding: '1rem', textAlign: 'center', borderTop: `3px solid ${color}` }}>
            <div style={{ fontSize: 20, marginBottom: 4 }}>{icon}</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-primary)' }}>{value}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8 }}>
        {(['rules', 'history'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '8px 20px',
              borderRadius: 8,
              border: '1px solid',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              borderColor: tab === t ? '#6366f1' : 'rgba(255,255,255,.1)',
              background: tab === t ? 'rgba(99,102,241,.15)' : 'transparent',
              color: tab === t ? '#a5b4fc' : 'var(--text-muted)',
            }}>
            {t === 'rules' ? '📋 Alert Rules' : '📊 Alert History'}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading...
        </div>
      ) : tab === 'rules' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rules.length === 0 ? (
            <div className="card" style={{ padding: '4rem', textAlign: 'center' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🔔</div>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>No alert rules yet</div>
              <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 16 }}>
                Create your first alert rule to start monitoring
              </div>
              <button
                onClick={openCreateModal}
                style={{
                  padding: '10px 20px',
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  border: 'none',
                  borderRadius: 8,
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}>
                ➕ Create Alert Rule
              </button>
            </div>
          ) : (
            rules.map(rule => {
              const typeConfig = ALERT_TYPES.find(t => t.value === rule.alertType);
              return (
                <div
                  key={rule.id}
                  className="card"
                  style={{
                    padding: '1.2rem',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 16,
                    opacity: rule.isEnabled ? 1 : 0.5,
                  }}>
                  {/* Icon */}
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      background: rule.isEnabled ? 'rgba(99,102,241,.12)' : 'rgba(100,116,139,.12)',
                      border: `1px solid ${rule.isEnabled ? '#6366f1' : '#64748b'}33`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 22,
                      flexShrink: 0,
                    }}>
                    {typeConfig?.icon || '🔔'}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: 15 }}>{rule.name}</span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 20,
                          background: rule.isEnabled ? 'rgba(16,185,129,.12)' : 'rgba(100,116,139,.12)',
                          color: rule.isEnabled ? '#10b981' : '#64748b',
                          fontSize: 10,
                          fontWeight: 700,
                        }}>
                        {rule.isEnabled ? '✓ ENABLED' : '⏸ DISABLED'}
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 20,
                          background: 'rgba(99,102,241,.12)',
                          color: '#6366f1',
                          fontSize: 10,
                          fontWeight: 700,
                        }}>
                        {typeConfig?.label || rule.alertType}
                      </span>
                    </div>
                    {rule.description && (
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>{rule.description}</div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, color: 'var(--text-muted)' }}>
                      {rule.threshold && <span>📊 Threshold: {rule.threshold}</span>}
                      <span>⏱️ Check every {rule.checkIntervalMinutes}min</span>
                      <span>
                        📢{' '}
                        {[
                          rule.notifyViaEmail && 'Email',
                          rule.notifyViaTelegram && 'Telegram',
                          rule.notifyInApp && 'In-App',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                      <span>👥 {rule.recipientRoles.length} roles, {rule.recipientEmails.length} emails</span>
                    </div>
                    {rule.lastTriggeredAt && (
                      <div style={{ fontSize: 11, color: '#f59e0b', marginTop: 6 }}>
                        🚨 Last triggered: {timeAgo(rule.lastTriggeredAt)}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    {['LOW_STOCK', 'OVERDUE_INVOICE', 'MAINTENANCE_DUE'].includes(rule.alertType) && (
                      <button
                        onClick={() => triggerTest(rule.alertType)}
                        disabled={testLoading === rule.alertType}
                        style={{
                          padding: '6px 12px',
                          background: 'rgba(6,182,212,.12)',
                          border: '1px solid #06b6d4',
                          borderRadius: 6,
                          color: '#06b6d4',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: testLoading === rule.alertType ? 'not-allowed' : 'pointer',
                          opacity: testLoading === rule.alertType ? 0.5 : 1,
                        }}>
                        {testLoading === rule.alertType ? '⏳' : '🧪'} Test
                      </button>
                    )}
                    <button
                      onClick={() => toggleEnabled(rule.id, rule.isEnabled)}
                      style={{
                        padding: '6px 12px',
                        background: rule.isEnabled ? 'rgba(245,158,11,.12)' : 'rgba(16,185,129,.12)',
                        border: `1px solid ${rule.isEnabled ? '#f59e0b' : '#10b981'}`,
                        borderRadius: 6,
                        color: rule.isEnabled ? '#f59e0b' : '#10b981',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}>
                      {rule.isEnabled ? '⏸' : '▶'}
                    </button>
                    <button
                      onClick={() => openEditModal(rule)}
                      style={{
                        padding: '6px 12px',
                        background: 'rgba(99,102,241,.12)',
                        border: '1px solid #6366f1',
                        borderRadius: 6,
                        color: '#6366f1',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}>
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDelete(rule.id)}
                      style={{
                        padding: '6px 12px',
                        background: 'rgba(239,68,68,.12)',
                        border: '1px solid #ef4444',
                        borderRadius: 6,
                        color: '#ef4444',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}>
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>Severity</th>
                  <th style={th}>Message</th>
                  <th style={th}>Alert Type</th>
                  <th style={th}>Entity</th>
                  <th style={th}>Triggered At</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ ...td, textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      No alert history yet
                    </td>
                  </tr>
                ) : (
                  history.map(h => {
                    const sev = getSeverityColor(h.severity);
                    return (
                      <tr key={h.id}>
                        <td style={td}>
                          <span
                            style={{
                              padding: '4px 10px',
                              borderRadius: 20,
                              background: sev.bg,
                              color: sev.color,
                              fontSize: 11,
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}>
                            {sev.icon} {h.severity.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ ...td, maxWidth: 300 }}>{h.message}</td>
                        <td style={td}>
                          <span style={{ fontSize: 11, color: '#6366f1', fontWeight: 600 }}>
                            {ALERT_TYPES.find(t => t.value === h.alertRule?.alertType)?.label || h.alertRule?.alertType || '—'}
                          </span>
                        </td>
                        <td style={td}>
                          {h.entityType ? (
                            <span style={{ fontSize: 11 }}>
                              {h.entityType}
                              {h.entityId && <span style={{ color: 'var(--text-muted)' }}> · {h.entityId.slice(0, 8)}</span>}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td style={{ ...td, fontSize: 12, color: 'var(--text-muted)' }}>{timeAgo(h.triggeredAt)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <Modal
          open={showModal}
          title={editingRule ? '✏️ Edit Alert Rule' : '➕ Create Alert Rule'}
          onClose={() => setShowModal(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 500 }}>
            {/* Name */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Rule Name *
              </label>
              <input
                type="text"
                value={form.name || ''}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Low Stock Alert for Green Beans"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  color: 'var(--text-primary)',
                  fontSize: 14,
                }}
              />
            </div>

            {/* Alert Type */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Alert Type *
              </label>
              <select
                value={form.alertType || 'LOW_STOCK'}
                onChange={e => setForm({ ...form, alertType: e.target.value })}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  color: 'var(--text-primary)',
                  fontSize: 14,
                }}>
                {ALERT_TYPES.map(t => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Description */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Description
              </label>
              <textarea
                value={form.description || ''}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Optional description..."
                rows={2}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  color: 'var(--text-primary)',
                  fontSize: 14,
                  fontFamily: 'inherit',
                  resize: 'vertical',
                }}
              />
            </div>

            {/* Threshold & Check Interval */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Threshold
                </label>
                <input
                  type="number"
                  value={form.threshold || 0}
                  onChange={e => setForm({ ...form, threshold: parseFloat(e.target.value) })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8,
                    color: 'var(--text-primary)',
                    fontSize: 14,
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Check Interval (min) *
                </label>
                <input
                  type="number"
                  value={form.checkIntervalMinutes || 60}
                  onChange={e => setForm({ ...form, checkIntervalMinutes: parseInt(e.target.value) })}
                  min={1}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8,
                    color: 'var(--text-primary)',
                    fontSize: 14,
                  }}
                />
              </div>
            </div>

            {/* Notification Channels */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Notification Channels *
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { key: 'notifyViaEmail', label: '📧 Email', color: '#6366f1' },
                  { key: 'notifyViaTelegram', label: '✈️ Telegram', color: '#06b6d4' },
                  { key: 'notifyInApp', label: '🔔 In-App', color: '#10b981' },
                ].map(({ key, label, color }) => (
                  <label
                    key={key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 12px',
                      background: (form as any)[key] ? `${color}15` : 'rgba(255,255,255,0.03)',
                      border: `1px solid ${(form as any)[key] ? color : 'rgba(255,255,255,0.1)'}`,
                      borderRadius: 8,
                      cursor: 'pointer',
                    }}>
                    <input
                      type="checkbox"
                      checked={(form as any)[key] || false}
                      onChange={e => setForm({ ...form, [key]: e.target.checked })}
                      style={{ width: 16, height: 16, cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: 14, fontWeight: 600, color: (form as any)[key] ? color : 'var(--text-secondary)' }}>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Recipient Roles */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Recipient Roles *
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ROLES.map(role => {
                  const selected = form.recipientRoles?.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => toggleRole(role)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 20,
                        border: '1px solid',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        borderColor: selected ? '#6366f1' : 'rgba(255,255,255,.1)',
                        background: selected ? 'rgba(99,102,241,.15)' : 'transparent',
                        color: selected ? '#a5b4fc' : 'var(--text-muted)',
                      }}>
                      {selected && '✓ '}
                      {role.replace(/_/g, ' ')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipient Emails */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Recipient Emails
              </label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input
                  type="email"
                  value={emailInput}
                  onChange={e => setEmailInput(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), addEmail())}
                  placeholder="email@example.com"
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8,
                    color: 'var(--text-primary)',
                    fontSize: 14,
                  }}
                />
                <button
                  type="button"
                  onClick={addEmail}
                  style={{
                    padding: '10px 16px',
                    background: 'rgba(99,102,241,.12)',
                    border: '1px solid #6366f1',
                    borderRadius: 8,
                    color: '#6366f1',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}>
                  Add
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {form.recipientEmails?.map(email => (
                  <span
                    key={email}
                    style={{
                      padding: '6px 10px',
                      background: 'rgba(99,102,241,.12)',
                      border: '1px solid #6366f1',
                      borderRadius: 20,
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#a5b4fc',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}>
                    {email}
                    <button
                      type="button"
                      onClick={() => removeEmail(email)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ef4444',
                        cursor: 'pointer',
                        padding: 0,
                        fontSize: 14,
                      }}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Enabled */}
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                background: form.isEnabled ? 'rgba(16,185,129,.12)' : 'rgba(100,116,139,.12)',
                border: `1px solid ${form.isEnabled ? '#10b981' : '#64748b'}`,
                borderRadius: 8,
                cursor: 'pointer',
              }}>
              <input
                type="checkbox"
                checked={form.isEnabled || false}
                onChange={e => setForm({ ...form, isEnabled: e.target.checked })}
                style={{ width: 16, height: 16, cursor: 'pointer' }}
              />
              <span style={{ fontSize: 14, fontWeight: 700, color: form.isEnabled ? '#10b981' : '#64748b' }}>
                ✓ Enable this alert rule
              </span>
            </label>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button
                onClick={handleSubmit}
                disabled={!form.name || !form.alertType}
                style={{
                  flex: 1,
                  padding: '12px',
                  background: !form.name || !form.alertType ? '#64748b' : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  border: 'none',
                  borderRadius: 8,
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: !form.name || !form.alertType ? 'not-allowed' : 'pointer',
                }}>
                {editingRule ? '💾 Save Changes' : '➕ Create Alert Rule'}
              </button>
              <button
                onClick={() => setShowModal(false)}
                style={{
                  padding: '12px 20px',
                  background: 'rgba(100,116,139,.12)',
                  border: '1px solid #64748b',
                  borderRadius: 8,
                  color: '#94a3b8',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}>
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
