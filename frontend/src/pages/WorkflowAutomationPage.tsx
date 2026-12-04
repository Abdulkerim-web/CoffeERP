import { useEffect, useState } from 'react';
import api from '../lib/api';

interface WorkflowStep {
  id: string;
  name: string;
  action: string;
  params?: Record<string, unknown>;
}

interface WorkflowRule {
  id: string;
  name: string;
  trigger: string;
  steps: WorkflowStep[];
  isActive: boolean;
  createdAt?: string;
}

interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  trigger: string;
  icon: string;
  steps?: WorkflowStep[];
}

interface WorkflowStats {
  totalWorkflows: number;
  activeWorkflows: number;
  inactiveWorkflows: number;
  triggerCounts: Record<string, number>;
}

interface ExecutionLog {
  id: string;
  entityId?: string;
  entityNo?: string;
  notes?: string;
  createdAt: string;
  users?: { name: string } | null;
}

const TRIGGERS = [
  { value: 'order_confirmed', label: 'Order Confirmed' },
  { value: 'order_packed', label: 'Order Packed' },
  { value: 'order_delivered', label: 'Order Delivered' },
  { value: 'payment_received', label: 'Payment Received' },
  { value: 'inventory_check', label: 'Low Inventory Check' },
  { value: 'quality_inspection_completed', label: 'Quality Inspection Completed' },
  { value: 'delivery_overdue', label: 'Delivery Overdue' },
  { value: 'approval_pending_24h', label: 'Approval Pending > 24h' },
];

const STEP_ACTIONS = [
  { value: 'send_notification', label: '🔔 Send Role Notification' },
  { value: 'create_alert', label: '⚠️ Create Priority Alert' },
  { value: 'check_inventory', label: '🏭 Check Stock Level' },
];

const RECIPIENT_ROLES = [
  'GENERAL_MANAGER',
  'OPERATIONS_MANAGER',
  'HEAD_ROASTER',
  'INVENTORY_MANAGER',
  'STORE_KEEPER',
  'ACCOUNTANT',
  'HR_MANAGER',
];

export function WorkflowAutomationPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'builder' | 'templates' | 'history'>('overview');
  const [workflows, setWorkflows] = useState<WorkflowRule[]>([]);
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [history, setHistory] = useState<ExecutionLog[]>([]);
  const [stats, setStats] = useState<WorkflowStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const [newWorkflow, setNewWorkflow] = useState<{
    name: string;
    trigger: string;
    steps: WorkflowStep[];
  }>({
    name: '',
    trigger: '',
    steps: [
      {
        id: 'step-1',
        name: 'Notify Manager',
        action: 'send_notification',
        params: { recipient: 'GENERAL_MANAGER' },
      },
    ],
  });

  function showNotice(text: string, isError = false) {
    setFeedback({ text, isError });
    setTimeout(() => setFeedback(null), 4000);
  }

  const loadWorkflows = async () => {
    setLoading(true);
    try {
      const response = await api.get('/workflows');
      const list = response.data?.data?.workflows ?? response.data?.workflows ?? [];
      setWorkflows(Array.isArray(list) ? list : []);
    } catch (error: any) {
      const msg = error?.response?.data?.message ?? 'Failed to load workflows';
      showNotice(msg, true);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const response = await api.get('/workflows/templates/available');
      const list = response.data?.data?.templates ?? [];
      setTemplates(Array.isArray(list) ? list : []);
    } catch {}
  };

  const loadStats = async () => {
    try {
      const response = await api.get('/workflows/stats');
      setStats(response.data?.data ?? null);
    } catch {}
  };

  const loadHistory = async () => {
    try {
      const response = await api.get('/workflows/history/logs');
      const list = response.data?.data?.executions ?? [];
      setHistory(Array.isArray(list) ? list : []);
    } catch {}
  };

  const refreshAll = async () => {
    await Promise.all([loadWorkflows(), loadTemplates(), loadStats(), loadHistory()]);
  };

  useEffect(() => {
    refreshAll();
  }, []);

  const handleToggleWorkflow = async (id: string, isActive: boolean) => {
    try {
      await api.put(`/workflows/${id}`, { isActive: !isActive });
      showNotice(`Workflow ${!isActive ? 'enabled' : 'disabled'}`);
      await refreshAll();
    } catch (error: any) {
      showNotice(error?.response?.data?.message ?? 'Failed to update workflow', true);
    }
  };

  const handleDeleteWorkflow = async (id: string) => {
    if (!confirm('Are you sure you want to delete this workflow?')) return;
    try {
      await api.delete(`/workflows/${id}`);
      showNotice('Workflow deleted successfully');
      await refreshAll();
    } catch (error: any) {
      showNotice(error?.response?.data?.message ?? 'Failed to delete workflow', true);
    }
  };

  const handleRunTest = async (trigger: string) => {
    try {
      const res = await api.post(`/workflows/trigger/${trigger}/run`, {
        payload: { testRun: true },
      });
      showNotice(res.data?.message ?? 'Workflow executed');
      await loadHistory();
    } catch (error: any) {
      showNotice(error?.response?.data?.message ?? 'Failed to execute workflow', true);
    }
  };

  const handleCreateFromTemplate = (template: WorkflowTemplate) => {
    setNewWorkflow({
      name: template.name,
      trigger: template.trigger,
      steps:
        template.steps && template.steps.length > 0
          ? template.steps.map((s, i) => ({ ...s, id: `step-${i + 1}` }))
          : [
              {
                id: 'step-1',
                name: 'Notify General Manager',
                action: 'send_notification',
                params: { recipient: 'GENERAL_MANAGER' },
              },
            ],
    });
    setActiveTab('builder');
  };

  const addStep = () => {
    setNewWorkflow((prev) => ({
      ...prev,
      steps: [
        ...prev.steps,
        {
          id: `step-${prev.steps.length + 1}`,
          name: `Step ${prev.steps.length + 1}`,
          action: 'send_notification',
          params: { recipient: 'OPERATIONS_MANAGER' },
        },
      ],
    }));
  };

  const removeStep = (index: number) => {
    setNewWorkflow((prev) => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== index),
    }));
  };

  const updateStep = (index: number, patch: Partial<WorkflowStep>) => {
    setNewWorkflow((prev) => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    }));
  };

  const handleSaveWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkflow.name.trim() || !newWorkflow.trigger) {
      showNotice('Please enter a workflow name and select a trigger event.', true);
      return;
    }
    if (newWorkflow.steps.length === 0) {
      showNotice('Please add at least one automation step.', true);
      return;
    }
    setSaving(true);
    try {
      await api.post('/workflows', {
        name: newWorkflow.name.trim(),
        trigger: newWorkflow.trigger,
        steps: newWorkflow.steps,
        isActive: true,
      });
      showNotice('✅ Workflow created & activated');
      setNewWorkflow({
        name: '',
        trigger: '',
        steps: [
          {
            id: 'step-1',
            name: 'Notify Manager',
            action: 'send_notification',
            params: { recipient: 'GENERAL_MANAGER' },
          },
        ],
      });
      setActiveTab('overview');
      await refreshAll();
    } catch (error: any) {
      showNotice(error?.response?.data?.message ?? 'Failed to create workflow', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            🔄 Workflow Automation & Integration
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
            Visual workflow builder, automation rules, and execution audit history
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('builder')}
          style={{
            padding: '8px 18px',
            background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
            borderRadius: 8,
            color: '#fff',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          + New Workflow Rule
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          style={{
            padding: '0.85rem 1.1rem',
            borderRadius: 10,
            backgroundColor: feedback.isError
              ? 'rgba(244,63,94,0.14)'
              : 'rgba(16,185,129,0.14)',
            border: `1px solid ${feedback.isError ? 'rgba(244,63,94,0.4)' : 'rgba(16,185,129,0.4)'}`,
            color: feedback.isError ? '#fda4af' : '#6ee7b7',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Workflow sections"
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: 10,
        }}
      >
        {(
          [
            ['overview', '📊 Overview'],
            ['builder', '🔨 Builder'],
            ['templates', '📋 Templates'],
            ['history', '📜 History'],
          ] as const
        ).map(([tab, label]) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '8px 15px',
                borderRadius: 9,
                fontSize: 13,
                fontWeight: 700,
                background: active
                  ? 'linear-gradient(135deg,#6366f1,#8b5cf6)'
                  : 'rgba(255,255,255,0.04)',
                color: active ? '#fff' : 'var(--text-secondary)',
                border: active ? '1px solid transparent' : '1px solid rgba(255,255,255,0.08)',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {stats && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 12,
              }}
            >
              {[
                ['Total Workflows', stats.totalWorkflows, '#6366f1'],
                ['Active Rules', stats.activeWorkflows, '#10b981'],
                ['Paused Rules', stats.inactiveWorkflows, '#f43f5e'],
                ['Trigger Types', Object.keys(stats.triggerCounts || {}).length, '#06b6d4'],
              ].map(([lbl, val, color]) => (
                <div
                  key={lbl as string}
                  className="card"
                  style={{ padding: '1rem', borderTop: `3px solid ${color}` }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    {lbl}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-primary)', marginTop: 4 }}>
                    {val}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            Configured Automation Rules ({workflows.length})
          </div>

          {loading ? (
            <div className="card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading workflows...
            </div>
          ) : workflows.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {workflows.map((workflow) => (
                <div
                  key={workflow.id}
                  className="card"
                  style={{
                    padding: '1.1rem 1.25rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>
                      {workflow.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      Trigger:{' '}
                      <span style={{ color: '#818cf8', fontWeight: 700 }}>{workflow.trigger}</span> ·{' '}
                      Steps: <strong style={{ color: 'var(--text-primary)' }}>{workflow.steps.length}</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleRunTest(workflow.trigger)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 7,
                        border: '1px solid rgba(6,182,212,0.4)',
                        background: 'rgba(6,182,212,0.12)',
                        color: '#06b6d4',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      ▶ Test Run
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleWorkflow(workflow.id, workflow.isActive)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 7,
                        border: workflow.isActive
                          ? '1px solid rgba(16,185,129,0.45)'
                          : '1px solid rgba(148,163,184,0.35)',
                        background: workflow.isActive
                          ? 'rgba(16,185,129,0.16)'
                          : 'rgba(148,163,184,0.12)',
                        color: workflow.isActive ? '#10b981' : '#94a3b8',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {workflow.isActive ? '✓ Active' : '○ Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWorkflow(workflow.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 7,
                        border: '1px solid rgba(244,63,94,0.4)',
                        background: 'rgba(244,63,94,0.12)',
                        color: '#f43f5e',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No workflows configured yet. Start with a template or create one in Builder.
            </div>
          )}
        </div>
      )}

      {/* Builder Tab */}
      {activeTab === 'builder' && (
        <form onSubmit={handleSaveWorkflow} className="card" style={{ padding: '1.5rem', maxWidth: 880 }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '1.1rem' }}>
            🔨 Visual Workflow Builder
          </h3>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Workflow Name *</label>
              <input
                type="text"
                className="modal-input"
                required
                placeholder="e.g., Auto-Notify on Order Confirmation"
                value={newWorkflow.name}
                onChange={(e) => setNewWorkflow((p) => ({ ...p, name: e.target.value }))}
              />
            </div>

            <div className="modal-field">
              <label className="modal-label">Trigger Event *</label>
              <select
                className="modal-input modal-select"
                required
                value={newWorkflow.trigger}
                onChange={(e) => setNewWorkflow((p) => ({ ...p, trigger: e.target.value }))}
              >
                <option value="">Select trigger event...</option>
                {TRIGGERS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginTop: 12, marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Automation Steps ({newWorkflow.steps.length})
              </span>
              <button
                type="button"
                onClick={addStep}
                style={{
                  padding: '6px 12px',
                  borderRadius: 7,
                  background: 'rgba(99,102,241,0.16)',
                  border: '1px solid rgba(99,102,241,0.4)',
                  color: '#818cf8',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                + Add Step
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {newWorkflow.steps.map((step, idx) => (
                <div
                  key={step.id}
                  style={{
                    padding: '0.9rem',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: 10,
                    alignItems: 'end',
                  }}
                >
                  <div>
                    <label className="modal-label">Step {idx + 1} Name</label>
                    <input
                      className="modal-input"
                      value={step.name}
                      onChange={(e) => updateStep(idx, { name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="modal-label">Action</label>
                    <select
                      className="modal-input modal-select"
                      value={step.action}
                      onChange={(e) => updateStep(idx, { action: e.target.value })}
                    >
                      {STEP_ACTIONS.map((a) => (
                        <option key={a.value} value={a.value}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="modal-label">Recipient Role</label>
                    <select
                      className="modal-input modal-select"
                      value={String(step.params?.recipient || 'GENERAL_MANAGER')}
                      onChange={(e) =>
                        updateStep(idx, {
                          params: { ...(step.params || {}), recipient: e.target.value },
                        })
                      }
                    >
                      {RECIPIENT_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeStep(idx)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 7,
                      background: 'rgba(244,63,94,0.12)',
                      border: '1px solid rgba(244,63,94,0.35)',
                      color: '#f43f5e',
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{
              padding: '10px 22px',
              borderRadius: 8,
              background: 'linear-gradient(135deg,#10b981,#059669)',
              color: '#fff',
              fontSize: 13,
              fontWeight: 800,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? 'Saving Workflow...' : '✓ Save & Activate Workflow'}
          </button>
        </form>
      )}

      {/* Templates Tab */}
      {activeTab === 'templates' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1rem',
          }}
        >
          {templates.map((template) => (
            <div
              key={template.id}
              className="card"
              style={{
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: '1.5rem', marginBottom: 6 }}>{template.icon}</div>
                <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-primary)', marginBottom: 6 }}>
                  {template.name}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  {template.description}
                </div>
                <div style={{ fontSize: 11, color: '#818cf8', fontWeight: 700 }}>
                  Trigger: {template.trigger}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCreateFromTemplate(template)}
                style={{
                  width: '100%',
                  padding: '8px 14px',
                  borderRadius: 8,
                  background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                Use Template →
              </button>
            </div>
          ))}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              padding: '1rem 1.2rem',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              📜 Workflow Execution History ({history.length})
            </div>
            <button
              type="button"
              onClick={loadHistory}
              style={{
                padding: '5px 12px',
                borderRadius: 7,
                background: 'rgba(255,255,255,0.06)',
                color: 'var(--text-secondary)',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              ↻ Refresh
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            {history.length === 0 ? (
              <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No workflow executions logged yet. Click &quot;▶ Test Run&quot; on any workflow to verify execution.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    {['Workflow / Trigger', 'Details', 'Actor', 'Executed At'].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: '0.7rem 1rem',
                          textAlign: 'left',
                          fontSize: 11,
                          fontWeight: 700,
                          color: 'var(--text-muted)',
                          textTransform: 'uppercase',
                          borderBottom: '1px solid var(--border-subtle)',
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#818cf8', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        {item.entityId || 'workflow'} {item.entityNo ? `(${item.entityNo})` : ''}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        {item.notes || 'Executed automation rule'}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        {item.users?.name || 'System Scheduler'}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        {new Date(item.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkflowAutomationPage;
