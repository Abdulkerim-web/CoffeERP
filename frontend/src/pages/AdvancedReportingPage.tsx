import React, { useState, useEffect } from 'react';
import api from '../lib/api';

export function AdvancedReportingPage() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'analytics' | 'templates' | 'export'>('dashboard');
  const [salesData, setSalesData] = useState<any>(null);
  const [inventoryData, setInventoryData] = useState<any>(null);
  const [qualityData, setQualityData] = useState<any>(null);
  const [financialData, setFinancialData] = useState<any>(null);
  const [roastingData, setRoastingData] = useState<any>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [selectedTemplate, setSelectedTemplate] = useState('executive-summary');

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const response = await api.get('/reporting/dashboard');
      if (response.data.success) {
        const data = response.data.data;
        setSalesData(data.widgets.find((w: any) => w.type === 'sales_analytics')?.data);
        setInventoryData(data.widgets.find((w: any) => w.type === 'inventory_analytics')?.data);
        setQualityData(data.widgets.find((w: any) => w.type === 'quality_analytics')?.data);
        setFinancialData(data.widgets.find((w: any) => w.type === 'financial_analytics')?.data);
        setRoastingData(data.widgets.find((w: any) => w.type === 'roasting_analytics')?.data);
      }
    } catch (error) {
      setMessage('Failed to load dashboard');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const response = await api.get('/reporting/templates');
      if (response.data.success) {
        setTemplates(response.data.data.templates);
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    loadDashboard();
    loadTemplates();
  }, []);

  const handleExport = async (reportType: string) => {
    try {
      const data =
        reportType === 'sales'
          ? salesData
          : reportType === 'inventory'
            ? inventoryData
            : reportType === 'quality'
              ? qualityData
              : financialData;

      const response = await api.post('/reporting/export', {
        reportType,
        data,
      });

      if (response.data.success) {
        const csv = response.data.data.csv;
        const filename = response.data.data.filename;
        const link = document.createElement('a');
        link.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
        link.download = filename;
        link.click();
        setMessage('Report exported successfully');
      }
    } catch (error) {
      setMessage('Failed to export report');
      console.error(error);
    }
  };

  const handleDateRangeChange = (field: string, value: string) => {
    setDateRange((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div style={{ padding: '2rem' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
          📊 Advanced Reporting & Business Intelligence
        </h1>
        <p style={{ color: '#666', fontSize: '0.875rem' }}>
          Comprehensive analytics, custom dashboards, and report generation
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
          {(['dashboard', 'analytics', 'templates', 'export'] as const).map((tab) => (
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
              {tab === 'dashboard' && '📈 Dashboard'}
              {tab === 'analytics' && '📊 Analytics'}
              {tab === 'templates' && '📋 Templates'}
              {tab === 'export' && '💾 Export'}
            </button>
          ))}
        </div>
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>Loading...</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              {/* Sales Analytics Card */}
              {salesData && (
                <div
                  style={{
                    padding: '1.5rem',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    backgroundColor: '#f9fafb',
                  }}
                >
                  <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem' }}>
                    📈 Sales Analytics
                  </h3>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Total Revenue:</span>
                      <strong>ETB {salesData.totalRevenue?.toLocaleString() || 0}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Total Orders:</span>
                      <strong>{salesData.totalOrders}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Avg Order Value:</span>
                      <strong>ETB {salesData.avgOrderValue?.toLocaleString() || 0}</strong>
                    </div>
                    <hr style={{ margin: '1rem 0' }} />
                    <p style={{ fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem' }}>Order Status:</p>
                    <div style={{ fontSize: '0.8rem', color: '#666' }}>
                      <div>Draft: {salesData.ordersByStatus?.draft || 0}</div>
                      <div>Confirmed: {salesData.ordersByStatus?.confirmed || 0}</div>
                      <div>In Production: {salesData.ordersByStatus?.inProduction || 0}</div>
                      <div>Delivered: {salesData.ordersByStatus?.delivered || 0}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Inventory Analytics Card */}
              {inventoryData && (
                <div
                  style={{
                    padding: '1.5rem',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    backgroundColor: '#f9fafb',
                  }}
                >
                  <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem' }}>
                    📦 Inventory Analytics
                  </h3>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Total Stock:</span>
                      <strong>{inventoryData.totalStockKg?.toFixed(2)}kg</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Reserved:</span>
                      <strong>{inventoryData.reservedKg?.toFixed(2)}kg</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Available:</span>
                      <strong style={{ color: '#10b981' }}>{inventoryData.availableKg?.toFixed(2)}kg</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <span>Low Stock Items:</span>
                      <strong style={{ color: inventoryData.lowStockCount > 0 ? '#dc2626' : '#10b981' }}>
                        {inventoryData.lowStockCount}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Quality Analytics Card */}
              {qualityData && (
                <div
                  style={{
                    padding: '1.5rem',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    backgroundColor: '#f9fafb',
                  }}
                >
                  <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem' }}>
                    ✓ Quality Analytics
                  </h3>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Total Inspections:</span>
                      <strong>{qualityData.totalInspections}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Passed:</span>
                      <strong style={{ color: '#10b981' }}>{qualityData.passedCount}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Rejected:</span>
                      <strong style={{ color: '#dc2626' }}>{qualityData.rejectedCount}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Pass Rate:</span>
                      <strong>{qualityData.passRate}%</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Avg Defects:</span>
                      <strong>{qualityData.avgDefects}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Financial Analytics Card */}
              {financialData && (
                <div
                  style={{
                    padding: '1.5rem',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    backgroundColor: '#f9fafb',
                  }}
                >
                  <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem' }}>
                    💰 Financial Analytics
                  </h3>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Revenue:</span>
                      <strong>ETB {financialData.totalRevenue?.toLocaleString() || 0}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Collected:</span>
                      <strong>ETB {financialData.totalCollected?.toLocaleString() || 0}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Expenses:</span>
                      <strong>ETB {financialData.totalExpenses?.toLocaleString() || 0}</strong>
                    </div>
                    <hr style={{ margin: '0.5rem 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Net Profit:</span>
                      <strong style={{ color: financialData.netProfit > 0 ? '#10b981' : '#dc2626' }}>
                        ETB {financialData.netProfit?.toLocaleString() || 0}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Profit Margin:</span>
                      <strong>{financialData.profitMargin}%</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Roasting Analytics Card */}
              {roastingData && (
                <div
                  style={{
                    padding: '1.5rem',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    backgroundColor: '#f9fafb',
                  }}
                >
                  <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem' }}>
                    🔥 Roasting Performance
                  </h3>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Total Jobs:</span>
                      <strong>{roastingData.totalJobs}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Completed:</span>
                      <strong style={{ color: '#10b981' }}>{roastingData.completedJobs}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Failed:</span>
                      <strong style={{ color: '#dc2626' }}>{roastingData.failedJobs}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Completion Rate:</span>
                      <strong>{roastingData.completionRate}%</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Avg Yield:</span>
                      <strong>{roastingData.avgYieldPercent}%</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div style={{ maxWidth: '1000px' }}>
          <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem' }}>From Date</label>
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) => handleDateRangeChange('from', e.target.value)}
                style={{ padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '0.375rem' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem' }}>To Date</label>
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) => handleDateRangeChange('to', e.target.value)}
                style={{ padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '0.375rem' }}
              />
            </div>
            <div style={{ alignSelf: 'flex-end' }}>
              <button
                onClick={loadDashboard}
                style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.375rem',
                  cursor: 'pointer',
                }}
              >
                Refresh
              </button>
            </div>
          </div>

          <div
            style={{
              padding: '1.5rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              Available Analytics Modules
            </h3>
            <ul
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
                listStyle: 'none',
                padding: 0,
              }}
            >
              <li style={{ padding: '1rem', backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '0.375rem' }}>
                <strong>Sales Analytics</strong>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Revenue trends, order status, top customers, product performance
                </p>
              </li>
              <li style={{ padding: '1rem', backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '0.375rem' }}>
                <strong>Inventory Analytics</strong>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Stock levels, warehouse distribution, low stock alerts, reservations
                </p>
              </li>
              <li style={{ padding: '1rem', backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '0.375rem' }}>
                <strong>Quality Analytics</strong>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Pass rates, defect analysis, grade distribution, inspection trends
                </p>
              </li>
              <li style={{ padding: '1rem', backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '0.375rem' }}>
                <strong>Financial Analytics</strong>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Revenue, expenses, profit margin, cash flow, financial ratios
                </p>
              </li>
              <li style={{ padding: '1rem', backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '0.375rem' }}>
                <strong>Roasting Performance</strong>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Job completion, yield analysis, batch performance, efficiency metrics
                </p>
              </li>
              <li style={{ padding: '1rem', backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '0.375rem' }}>
                <strong>Custom Dashboards</strong>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Personalized widgets, drag-and-drop layout, real-time updates
                </p>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Templates Tab */}
      {activeTab === 'templates' && (
        <div>
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              Available Report Templates
            </h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
              }}
            >
              {templates.map((template) => (
                <div
                  key={template.id}
                  style={{
                    padding: '1.5rem',
                    border: selectedTemplate === template.id ? '2px solid #3b82f6' : '1px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    backgroundColor: selectedTemplate === template.id ? '#eff6ff' : '#f9fafb',
                    cursor: 'pointer',
                  }}
                  onClick={() => setSelectedTemplate(template.id)}
                >
                  <h4 style={{ fontWeight: 'bold', marginBottom: '0.5rem' }}>{template.name}</h4>
                  <p style={{ fontSize: '0.875rem', color: '#666', marginBottom: '1rem' }}>
                    {template.description}
                  </p>
                  <div style={{ fontSize: '0.75rem', color: '#999' }}>
                    <strong>Fields:</strong> {template.fields.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '1.5rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              Custom Dashboard Builder
            </h3>
            <p style={{ color: '#666', marginBottom: '1rem' }}>
              Build personalized dashboards by selecting widgets and arranging them according to your needs.
            </p>
            <ul style={{ color: '#666', listStyle: 'disc', listStylePosition: 'inside' }}>
              <li>Drag-and-drop widget arrangement</li>
              <li>Real-time data updates every 5 minutes</li>
              <li>Save custom layouts</li>
              <li>Share dashboards with team members</li>
              <li>Export dashboard views as PDF or PNG</li>
            </ul>
          </div>
        </div>
      )}

      {/* Export Tab */}
      {activeTab === 'export' && (
        <div style={{ maxWidth: '800px' }}>
          <div
            style={{
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>
              Export Reports
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              {[
                { type: 'sales', label: 'Sales Report', icon: '📈' },
                { type: 'inventory', label: 'Inventory Report', icon: '📦' },
                { type: 'quality', label: 'Quality Report', icon: '✓' },
                { type: 'financial', label: 'Financial Report', icon: '💰' },
              ].map((report) => (
                <button
                  key={report.type}
                  onClick={() => handleExport(report.type)}
                  style={{
                    padding: '1.5rem',
                    backgroundColor: '#f3f4f6',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.375rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.2s',
                  }}
                  onMouseOver={(e) => {
                    (e.target as HTMLElement).style.backgroundColor = '#e5e7eb';
                  }}
                  onMouseOut={(e) => {
                    (e.target as HTMLElement).style.backgroundColor = '#f3f4f6';
                  }}
                >
                  <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{report.icon}</div>
                  <div style={{ fontWeight: '500' }}>{report.label}</div>
                  <div style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.5rem' }}>Export as CSV</div>
                </button>
              ))}
            </div>

            <div style={{ marginTop: '2rem', padding: '1rem', backgroundColor: 'white', borderRadius: '0.375rem' }}>
              <h4 style={{ fontWeight: '500', marginBottom: '0.5rem' }}>Export Features</h4>
              <ul style={{ listStyle: 'disc', listStylePosition: 'inside', fontSize: '0.875rem', color: '#666' }}>
                <li>CSV format for Excel compatibility</li>
                <li>Automatic filename with timestamp</li>
                <li>Include all detailed metrics</li>
                <li>Data filtering by date range</li>
                <li>Recurring automated exports (Pro feature)</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdvancedReportingPage;
