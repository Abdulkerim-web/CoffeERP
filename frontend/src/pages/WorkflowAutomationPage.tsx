import React, { useState, useEffect } from 'react';
import api from '../lib/api';

export function WorkflowAutomationPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'builder' | 'templates' | 'history'>('overview');
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [newWorkflow, setNewWorkflow] = useState({
    id: '',
    name: '',
    trigger: '',
    steps: [] as any[],
  });

  const loadWorkflows = async () => {
    setLoading(true);
    try {
      const response = await api.get('/workflows');
      if (response.data.success) {
        setWorkflows(response.data.data.workflows);
      }
    } catch (error) {
      setMessage('Failed to load workflows');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const response = await api.get('/workflows/templates/available');
      if (response.data.success) {
        setTemplates(response.data.data.templates);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const loadStats = async () => {
    try {
      const response = await api.get('/workflows/stats');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    loadWorkflows();
    loadTemplates();
    loadStats();
  }, []);

  const handleToggleWorkflow = async (id: string, isActive: boolean) => {
    try {
      const response = await api.put(`/workflows/${id}`, { isActive: !isActive });
      if (response.data.success) {
        setMessage(`Workflow ${!isActive ? 'enabled' : 'disabled'}`);
        loadWorkflows();
      }
    } catch (error) {
      setMessage('Failed to update workflow');
      console.error(error);
    }
  };

  const handleDeleteWorkflow = async (id: string) => {
    if (confirm('Are you sure you want to delete this workflow?')) {
      try {
        const response = await api.delete(`/workflows/${id}`);
        if (response.data.success) {
          setMessage('Workflow deleted successfully');
          loadWorkflows();
        }
      } catch (error) {
        setMessage('Failed to delete workflow');
        console.error(error);
      }
    }
  };

  const handleCreateFromTemplate = (template: any) => {
    setNewWorkflow({
      id: template.id,
      name: template.name,
      trigger: template.trigger,
      steps: [],
    });
    setSelectedTemplate(template.id);
  };

  return (
    <div style={{ padding: '2rem' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
          🔄 Workflow Automation & Integration
        </h1>
        <p style={{ color: '#666', fontSize: '0.875rem' }}>
          Visual workflow builder, automation rules, and integration management
        </p>
      </div>

      {message && (
        <div
          style={{
            padding: '1rem',
            marginBottom: '1.5rem',
            borderRadius: '0.5rem',
            backgroundColor: message.includes('Failed') ? '#fee2e2' : '#ecfdf5',
            borderLeft: `4px solid ${message.includes('Failed') ? '#dc2626' : '#10b981'}`,
            color: message.includes('Failed') ? '#991b1b' : '#065f46',
          }}
        >
          {message}
        </div>
      )}

      {/* Tabs */}
      <div style={{ marginBottom: '2rem', borderBottom: '1px solid #e5e7eb' }}>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {(['overview', 'builder', 'templates', 'history'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '0.75rem 1.5rem',
                borderBottom: activeTab === tab ? '2px solid #3b82f6' : 'none',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                textTransform: 'capitalize',
                fontWeight: activeTab === tab ? 'bold' : 'normal',
                color: activeTab === tab ? '#3b82f6' : '#666',
              }}
            >
              {tab === 'overview' && '📊 Overview'}
              {tab === 'builder' && '🔨 Builder'}
              {tab === 'templates' && '📋 Templates'}
              {tab === 'history' && '📜 History'}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div>
          {stats && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
              <div
                style={{
                  padding: '1.5rem',
                  border: '1px solid #e5e7eb',
                  borderRadius: '0.5rem',
                  backgroundColor: '#f9fafb',
                }}
              >
                <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.5rem' }}>Total Workflows</div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{stats.totalWorkflows}</div>
              </div>
              <div
                style={{
                  padding: '1.5rem',
                  border: '1px solid #e5e7eb',
                  borderRadius: '0.5rem',
                  backgroundColor: '#ecfdf5',
                }}
              >
                <div style={{ fontSize: '0.875rem', color: '#065f46', marginBottom: '0.5rem' }}>Active</div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#10b981' }}>{stats.activeWorkflows}</div>
              </div>
              <div
                style={{
                  padding: '1.5rem',
                  border: '1px solid #e5e7eb',
                  borderRadius: '0.5rem',
                  backgroundColor: '#fee2e2',
                }}
              >
                <div style={{ fontSize: '0.875rem', color: '#991b1b', marginBottom: '0.5rem' }}>Inactive</div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#dc2626' }}>{stats.inactiveWorkflows}</div>
              </div>
              <div
                style={{
                  padding: '1.5rem',
                  border: '1px solid #e5e7eb',
                  borderRadius: '0.5rem',
                  backgroundColor: '#f9fafb',
                }}
              >
                <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.5rem' }}>Trigger Types</div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{Object.keys(stats.triggerCounts || {}).length}</div>
              </div>
            </div>
          )}

          <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>Active Workflows</h3>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>Loading...</div>
          ) : workflows.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
              {workflows.map((workflow) => (
                <div
                  key={workflow.id}
                  style={{
                    padding: '1.5rem',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    backgroundColor: '#f9fafb',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <h4 style={{ fontWeight: 'bold', marginBottom: '0.25rem' }}>{workflow.name}</h4>
                    <p style={{ fontSize: '0.875rem', color: '#666' }}>
                      Trigger: <strong>{workflow.trigger}</strong> • Steps: <strong>{workflow.steps.length}</strong>
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => handleToggleWorkflow(workflow.id, workflow.isActive)}
                      style={{
                        padding: '0.5rem 1rem',
                        backgroundColor: workflow.isActive ? '#10b981' : '#d1d5db',
                        color: 'white',
                        border: 'none',
                        borderRadius: '0.375rem',
                        cursor: 'pointer',
                        fontSize: '0.875rem',
                      }}
                    >
                      {workflow.isActive ? '✓ Active' : '○ Inactive'}
                    </button>
                    <button
                      onClick={() => handleDeleteWorkflow(workflow.id)}
                      style={{
                        padding: '0.5rem 1rem',
                        backgroundColor: '#fee2e2',
                        color: '#dc2626',
                        border: 'none',
                        borderRadius: '0.375rem',
                        cursor: 'pointer',
                        fontSize: '0.875rem',
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
              No workflows created yet. Start with a template.
            </div>
          )}
        </div>
      )}

      {/* Builder Tab */}
      {activeTab === 'builder' && (
        <div style={{ maxWidth: '1000px' }}>
          <div
            style={{
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>Visual Workflow Builder</h3>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem' }}>
                Workflow Name
              </label>
              <input
                type="text"
                placeholder="e.g., Auto-Invoice on Delivery"
                value={newWorkflow.name}
                onChange={(e) => setNewWorkflow({ ...newWorkflow, name: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  border: '1px solid #d1d5db',
                  borderRadius: '0.375rem',
                }}
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem' }}>
                Trigger Event
              </label>
              <select
                value={newWorkflow.trigger}
                onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  border: '1px solid #d1d5db',
                  borderRadius: '0.375rem',
                }}
              >
                <option value="">Select trigger event...</option>
                <option value="order_confirmed">Order Confirmed</option>
                <option value="order_packed">Order Packed</option>
                <option value="order_delivered">Order Delivered</option>
                <option value="payment_received">Payment Received</option>
                <option value="inventory_check">Inventory Check</option>
                <option value="quality_inspection_completed">Quality Inspection Completed</option>
              </select>
            </div>

            <div
              style={{
                padding: '1.5rem',
                backgroundColor: 'white',
                border: '2px dashed #d1d5db',
                borderRadius: '0.5rem',
                textAlign: 'center',
              }}
            >
              <p style={{ color: '#666', marginBottom: '1rem' }}>Drag workflow steps here to build your automation</p>
              <button
                style={{
                  padding: '0.75rem 1.5rem',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.375rem',
                  cursor: 'pointer',
                }}
              >
                + Add Step
              </button>
            </div>

            <p style={{ fontSize: '0.875rem', color: '#999', marginTop: '1rem' }}>
              💡 Tip: Use the workflow builder to create custom automation rules without coding. Drag and drop steps,
              configure conditions, and set actions.
            </p>
          </div>
        </div>
      )}

      {/* Templates Tab */}
      {activeTab === 'templates' && (
        <div>
          <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>Workflow Templates</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            {templates.map((template) => (
              <div
                key={template.id}
                style={{
                  padding: '1.5rem',
                  border: '1px solid #e5e7eb',
                  borderRadius: '0.5rem',
                  backgroundColor: '#f9fafb',
                }}
              >
                <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{template.icon}</div>
                <h4 style={{ fontWeight: 'bold', marginBottom: '0.5rem' }}>{template.name}</h4>
                <p style={{ fontSize: '0.875rem', color: '#666', marginBottom: '1rem' }}>{template.description}</p>
                <div style={{ fontSize: '0.75rem', color: '#999', marginBottom: '1rem' }}>
                  Trigger: <strong>{template.trigger}</strong>
                </div>
                <button
                  onClick={() => handleCreateFromTemplate(template)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    backgroundColor: '#3b82f6',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.375rem',
                    cursor: 'pointer',
                    fontWeight: '500',
                  }}
                >
                  Use Template
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div
          style={{
            padding: '1.5rem',
            border: '1px solid #e5e7eb',
            borderRadius: '0.5rem',
            backgroundColor: '#f9fafb',
          }}
        >
          <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>Workflow Execution History</h3>
          <p style={{ color: '#666', marginBottom: '1rem' }}>
            Track all workflow executions and debug automation issues with detailed execution logs.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.875rem',
              }}
            >
              <thead>
                <tr style={{ borderBottom: '2px solid #d1d5db' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold' }}>Workflow</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold' }}>Trigger</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold' }}>Status</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold' }}>Executed At</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '0.75rem' }}>Order to Roasting Automation</td>
                  <td style={{ padding: '0.75rem' }}>order_confirmed</td>
                  <td style={{ padding: '0.75rem' }}>
                    <span style={{ color: '#10b981', fontWeight: 'bold' }}>✓ Success</span>
                  </td>
                  <td style={{ padding: '0.75rem' }}>2 minutes ago</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '0.75rem' }}>Low Inventory Alert</td>
                  <td style={{ padding: '0.75rem' }}>inventory_check</td>
                  <td style={{ padding: '0.75rem' }}>
                    <span style={{ color: '#10b981', fontWeight: 'bold' }}>✓ Success</span>
                  </td>
                  <td style={{ padding: '0.75rem' }}>15 minutes ago</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '0.75rem' }}>Payment Received Automation</td>
                  <td style={{ padding: '0.75rem' }}>payment_received</td>
                  <td style={{ padding: '0.75rem' }}>
                    <span style={{ color: '#10b981', fontWeight: 'bold' }}>✓ Success</span>
                  </td>
                  <td style={{ padding: '0.75rem' }}>1 hour ago</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkflowAutomationPage;
