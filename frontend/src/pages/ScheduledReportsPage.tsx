import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

const REPORT_TYPES = [
  { value: 'SALES', label: '💰 Sales Report', icon: '💰', desc: 'Revenue, orders, and customer analytics' },
  { value: 'INVENTORY', label: '📦 Inventory Report', icon: '📦', desc: 'Stock levels, lots, and warehouse data' },
  { value: 'FINANCIAL', label: '📊 Financial Report', icon: '📊', desc: 'Payments, expenses, and profitability' },
  { value: 'OPERATIONS', label: '🏭 Operations Report', icon: '🏭', desc: 'Production, quality, and delivery metrics' },
];

const CRON_PRESETS = [
  { label: '📅 Daily at 9 AM', value: '0 9 * * *', desc: 'Every day at 9:00 AM' },
  { label: '📅 Weekly on Monday', value: '0 9 * * MON', desc: 'Every Monday at 9:00 AM' },
  { label: '📅 Monthly on 1st', value: '0 9 1 * *', desc: 'First day of month at 9:00 AM' },
  { label: '⏰ Every Hour', value: '0 * * * *', desc: 'At the start of every hour' },
  { label: '⏰ Every 6 Hours', value: '0 */6 * * *', desc: 'Every 6 hours' },
  { label: '📅 Weekdays at 6 PM', value: '0 18 * * MON-FRI', desc: 'Monday-Friday at 6:00 PM' },
];

interface ScheduledReport {
  id: string;
  name: string;
  reportType: string;
  description?: string;
  schedule: string;
  isEnabled: boolean;
  recipientEmails: string[];
  lastGeneratedAt?: string;
  lastSentAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface ReportHistory {
  id: string;
  scheduledReportId: string;
  reportType: string;
  generatedAt: string;
  sentTo: string[];
  success: boolean;
  errorMessage?: string;
  filePath?: string;
  scheduledReport?: ScheduledReport;
}

export default function ScheduledReportsPage() {
  const [reports, setReports] = useState<ScheduledReport[]>([]);
  const [history, setHistory] = useState<ReportHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'reports' | 'history'>('reports');
  const [showModal, setShowModal] = useState(false);
  const [editingReport, setEditingReport] = useState<ScheduledReport | null>(null);
  const [generateLoading, setGenerateLoading] = useState<string | null>(null);

  // Form state
  const [form, setForm] = useState<Partial<ScheduledReport>>({
    name: '',
    reportType: 'SALES',
    description: '',
    schedule: '0 9 * * MON',
    isEnabled: true,
    recipientEmails: [],
  });
  const [emailInput, setEmailInput] = useState('');
  const [customCron, setCustomCron] = useState(false);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [reportsRes, historyRes] = await Promise.all([
        api.get('/scheduled-reports'),
        api.get('/scheduled-reports/history/all'),
      ]);
      setReports(Array.isArray(reportsRes.data?.data) ? reportsRes.data.data : []);
      setHistory(Array.isArray(historyRes.data?.data) ? historyRes.data.data : []);
    } catch (err) {
      console.error('Failed to load scheduled reports:', err);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setEditingReport(null);
    setForm({
      name: '',
      reportType: 'SALES',
      description: '',
      schedule: '0 9 * * MON',
      isEnabled: true,
      recipientEmails: [],
    });
    setEmailInput('');
    setCustomCron(false);
    setShowModal(true);
  }

  function openEditModal(report: ScheduledReport) {
    setEditingReport(report);
    setForm({
      name: report.name,
      reportType: report.reportType,
      description: report.description || '',
      schedule: report.schedule,
      isEnabled: report.isEnabled,
      recipientEmails: report.recipientEmails,
    });
    setEmailInput('');
    const isPreset = CRON_PRESETS.some(p => p.value === report.schedule);
    setCustomCron(!isPreset);
    setShowModal(true);
  }

  async function handleSubmit() {
    if (!form.name || !form.reportType || !form.schedule) {
      alert('Please fill in all required fields');
      return;
    }
    if (form.recipientEmails?.length === 0) {
      alert('Please add at least one recipient email');
      return;
    }

    try {
      if (editingReport) {
        await api.patch(`/scheduled-reports/${editingReport.id}`, form);
      } else {
        await api.post('/scheduled-reports', form);
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save scheduled report');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this scheduled report?')) return;
    try {
      await api.delete(`/scheduled-reports/${id}`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete scheduled report');
    }
  }

  async function toggleEnabled(id: string, isEnabled: boolean) {
    try {
      await api.patch(`/scheduled-reports/${id}`, { isEnabled: !isEnabled });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update scheduled report');
    }
  }

  async function generateNow(id: string) {
    setGenerateLoading(id);
    try {
      await api.post(`/scheduled-reports/${id}/generate`);
      alert('Report generated successfully! Check your email.');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to generate report');
    } finally {
      setGenerateLoading(null);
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

  function timeAgo(d: string) {
    const diff = Date.now() - new Date(d).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }

  function parseCronDescription(cron: string): string {
    const preset = CRON_PRESETS.find(p => p.value === cron);
    if (preset) return preset.desc;

    // Basic cron parser for common patterns
    const parts = cron.split(' ');
    if (parts.length !== 5) return cron;

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

    let desc = '';

    // Minute & Hour
    if (hour === '*' && minute === '0') desc = 'Every hour';
    else if (hour.startsWith('*/')) desc = `Every ${hour.slice(2)} hours`;
    else if (hour !== '*') desc = `At ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
    else desc = 'Multiple times per hour';

    // Day of week
    if (dayOfWeek !== '*') {
      const days = dayOfWeek.replace('MON', 'Monday').replace('TUE', 'Tuesday')
        .replace('WED', 'Wednesday').replace('THU', 'Thursday').replace('FRI', 'Friday')
        .replace('SAT', 'Saturday').replace('SUN', 'Sunday');
      desc += ` on ${days}`;
    }

    // Day of month
    if (dayOfMonth !== '*') {
      desc += ` on day ${dayOfMonth}`;
    }

    // Month
    if (month !== '*') {
      desc += ` in month ${month}`;
    }

    return desc || cron;
  }

  const enabledReports = reports.filter(r => r.isEnabled).length;
  const successfulRuns = history.filter(h => h.success).length;
  const failedRuns = history.filter(h => !h.success).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            📊 Scheduled Reports
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
            Automate PDF report generation and email delivery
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
          <span style={{ fontSize: 16 }}>➕</span> Schedule Report
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12 }}>
        {[
          ['Total Schedules', reports.length, '📋', '#6366f1'],
          ['Enabled', enabledReports, '✅', '#10b981'],
          ['Successful Runs', successfulRuns, '✓', '#06b6d4'],
          ['Failed Runs', failedRuns, '❌', '#ef4444'],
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
        {(['reports', 'history'] as const).map(t => (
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
            {t === 'reports' ? '📋 Scheduled Reports' : '📊 Generation History'}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading...
        </div>
      ) : tab === 'reports' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {reports.length === 0 ? (
            <div className="card" style={{ padding: '4rem', textAlign: 'center' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>📊</div>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>No scheduled reports yet</div>
              <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 16 }}>
                Create your first scheduled report to automate delivery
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
                ➕ Schedule Report
              </button>
            </div>
          ) : (
            reports.map(report => {
              const typeConfig = REPORT_TYPES.find(t => t.value === report.reportType);
              return (
                <div
                  key={report.id}
                  className="card"
                  style={{
                    padding: '1.2rem',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 16,
                    opacity: report.isEnabled ? 1 : 0.5,
                  }}>
                  {/* Icon */}
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      background: report.isEnabled ? 'rgba(99,102,241,.12)' : 'rgba(100,116,139,.12)',
                      border: `1px solid ${report.isEnabled ? '#6366f1' : '#64748b'}33`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 22,
                      flexShrink: 0,
                    }}>
                    {typeConfig?.icon || '📊'}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: 15 }}>{report.name}</span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 20,
                          background: report.isEnabled ? 'rgba(16,185,129,.12)' : 'rgba(100,116,139,.12)',
                          color: report.isEnabled ? '#10b981' : '#64748b',
                          fontSize: 10,
                          fontWeight: 700,
                        }}>
                        {report.isEnabled ? '✓ ENABLED' : '⏸ DISABLED'}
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
                        {typeConfig?.label || report.reportType}
                      </span>
                    </div>
                    {report.description && (
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>{report.description}</div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, color: 'var(--text-muted)' }}>
                      <span>📅 {parseCronDescription(report.schedule)}</span>
                      <span>
                        📧 {report.recipientEmails.length} recipient{report.recipientEmails.length !== 1 ? 's' : ''}
                      </span>
                      {report.lastGeneratedAt && <span>🔄 Last: {timeAgo(report.lastGeneratedAt)}</span>}
                    </div>
                    {typeConfig && (
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 6, fontStyle: 'italic' }}>
                        {typeConfig.desc}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      onClick={() => generateNow(report.id)}
                      disabled={generateLoading === report.id}
                      style={{
                        padding: '6px 12px',
                        background: 'rgba(6,182,212,.12)',
                        border: '1px solid #06b6d4',
                        borderRadius: 6,
                        color: '#06b6d4',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: generateLoading === report.id ? 'not-allowed' : 'pointer',
                        opacity: generateLoading === report.id ? 0.5 : 1,
                      }}>
                      {generateLoading === report.id ? '⏳' : '▶️'} Generate
                    </button>
                    <button
                      onClick={() => toggleEnabled(report.id, report.isEnabled)}
                      style={{
                        padding: '6px 12px',
                        background: report.isEnabled ? 'rgba(245,158,11,.12)' : 'rgba(16,185,129,.12)',
                        border: `1px solid ${report.isEnabled ? '#f59e0b' : '#10b981'}`,
                        borderRadius: 6,
                        color: report.isEnabled ? '#f59e0b' : '#10b981',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}>
                      {report.isEnabled ? '⏸' : '▶'}
                    </button>
                    <button
                      onClick={() => openEditModal(report)}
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
                      onClick={() => handleDelete(report.id)}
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
                  <th style={th}>Status</th>
                  <th style={th}>Report Type</th>
                  <th style={th}>Schedule Name</th>
                  <th style={th}>Recipients</th>
                  <th style={th}>Generated At</th>
                  <th style={th}>Error</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ ...td, textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      No generation history yet
                    </td>
                  </tr>
                ) : (
                  history.map(h => (
                    <tr key={h.id}>
                      <td style={td}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: 20,
                            background: h.success ? 'rgba(16,185,129,.12)' : 'rgba(239,68,68,.12)',
                            color: h.success ? '#10b981' : '#ef4444',
                            fontSize: 11,
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}>
                          {h.success ? '✓ SUCCESS' : '✗ FAILED'}
                        </span>
                      </td>
                      <td style={td}>
                        <span style={{ fontSize: 11, color: '#6366f1', fontWeight: 600 }}>
                          {REPORT_TYPES.find(t => t.value === h.reportType)?.label || h.reportType}
                        </span>
                      </td>
                      <td style={td}>
                        <span style={{ fontSize: 13, fontWeight: 600 }}>
                          {h.scheduledReport?.name || '—'}
                        </span>
                      </td>
                      <td style={td}>
                        <span style={{ fontSize: 11 }}>
                          {h.sentTo.length} recipient{h.sentTo.length !== 1 ? 's' : ''}
                        </span>
                      </td>
                      <td style={{ ...td, fontSize: 12, color: 'var(--text-muted)' }}>{timeAgo(h.generatedAt)}</td>
                      <td style={{ ...td, fontSize: 11, color: '#ef4444', maxWidth: 200 }}>
                        {h.errorMessage ? h.errorMessage : '—'}
                      </td>
                    </tr>
                  ))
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
          title={editingReport ? '✏️ Edit Scheduled Report' : '➕ Schedule New Report'}
          onClose={() => setShowModal(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 500 }}>
            {/* Name */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Report Name *
              </label>
              <input
                type="text"
                value={form.name || ''}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Weekly Sales Summary"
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

            {/* Report Type */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Report Type *
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {REPORT_TYPES.map(type => {
                  const selected = form.reportType === type.value;
                  return (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setForm({ ...form, reportType: type.value })}
                      style={{
                        padding: '12px',
                        borderRadius: 8,
                        border: '1px solid',
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: 'pointer',
                        textAlign: 'left',
                        borderColor: selected ? '#6366f1' : 'rgba(255,255,255,.1)',
                        background: selected ? 'rgba(99,102,241,.15)' : 'rgba(255,255,255,0.03)',
                        color: selected ? '#a5b4fc' : 'var(--text-muted)',
                      }}>
                      <div style={{ fontSize: 20, marginBottom: 4 }}>{type.icon}</div>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 2 }}>{type.label}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{type.desc}</div>
                    </button>
                  );
                })}
              </div>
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

            {/* Schedule */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Schedule *
              </label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <button
                  type="button"
                  onClick={() => setCustomCron(false)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: '1px solid',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    borderColor: !customCron ? '#6366f1' : 'rgba(255,255,255,.1)',
                    background: !customCron ? 'rgba(99,102,241,.15)' : 'transparent',
                    color: !customCron ? '#a5b4fc' : 'var(--text-muted)',
                  }}>
                  📅 Presets
                </button>
                <button
                  type="button"
                  onClick={() => setCustomCron(true)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: '1px solid',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    borderColor: customCron ? '#6366f1' : 'rgba(255,255,255,.1)',
                    background: customCron ? 'rgba(99,102,241,.15)' : 'transparent',
                    color: customCron ? '#a5b4fc' : 'var(--text-muted)',
                  }}>
                  ⚙️ Custom Cron
                </button>
              </div>

              {!customCron ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {CRON_PRESETS.map(preset => {
                    const selected = form.schedule === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setForm({ ...form, schedule: preset.value })}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          border: '1px solid',
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                          textAlign: 'left',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderColor: selected ? '#6366f1' : 'rgba(255,255,255,.1)',
                          background: selected ? 'rgba(99,102,241,.15)' : 'rgba(255,255,255,0.03)',
                          color: selected ? '#a5b4fc' : 'var(--text-secondary)',
                        }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 2 }}>{preset.label}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{preset.desc}</div>
                        </div>
                        {selected && <span style={{ fontSize: 16, color: '#6366f1' }}>✓</span>}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <input
                    type="text"
                    value={form.schedule || ''}
                    onChange={e => setForm({ ...form, schedule: e.target.value })}
                    placeholder="0 9 * * MON"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 8,
                      color: 'var(--text-primary)',
                      fontSize: 14,
                      fontFamily: 'monospace',
                    }}
                  />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                    Format: minute hour day month dayOfWeek
                  </div>
                  {form.schedule && (
                    <div style={{ fontSize: 12, color: '#6366f1', marginTop: 6, fontWeight: 600 }}>
                      📅 {parseCronDescription(form.schedule)}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Recipient Emails */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Recipient Emails *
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
              {form.recipientEmails?.length === 0 && (
                <div style={{ fontSize: 11, color: '#f59e0b', marginTop: 6 }}>
                  ⚠️ At least one recipient email is required
                </div>
              )}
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
                ✓ Enable this scheduled report
              </span>
            </label>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button
                onClick={handleSubmit}
                disabled={!form.name || !form.reportType || !form.schedule || form.recipientEmails?.length === 0}
                style={{
                  flex: 1,
                  padding: '12px',
                  background:
                    !form.name || !form.reportType || !form.schedule || form.recipientEmails?.length === 0
                      ? '#64748b'
                      : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  border: 'none',
                  borderRadius: 8,
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor:
                    !form.name || !form.reportType || !form.schedule || form.recipientEmails?.length === 0
                      ? 'not-allowed'
                      : 'pointer',
                }}>
                {editingReport ? '💾 Save Changes' : '➕ Schedule Report'}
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
