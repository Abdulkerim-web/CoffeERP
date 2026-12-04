import { useCallback, useEffect, useState } from 'react';
import api from '../lib/api';

interface TopMetricItem {
  name: string;
  total: number;
}

interface SalesWidgetData {
  totalRevenue: number;
  totalOrders: number;
  avgOrderValue: number;
  ordersByStatus?: {
    draft?: number;
    confirmed?: number;
    inProduction?: number;
    packed?: number;
    delivered?: number;
    cancelled?: number;
  };
  topCustomers?: TopMetricItem[];
  topOrigins?: TopMetricItem[];
}

interface InventoryWidgetData {
  totalStockKg: number;
  reservedKg: number;
  availableKg: number;
  totalLots?: number;
  lowStockCount: number;
  lowStockItems?: Array<{
    lotNo: string;
    origin: string;
    warehouse: string;
    availableKg: number;
  }>;
  stockByOrigin?: Record<string, number>;
  stockByWarehouse?: Record<string, number>;
}

interface QualityWidgetData {
  totalInspections: number;
  passedCount: number;
  rejectedCount: number;
  pendingCount?: number;
  passRate: string;
  avgDefects: string;
}

interface FinancialWidgetData {
  totalRevenue: number;
  totalCollected: number;
  totalExpenses: number;
  netProfit: number;
  profitMargin: string;
  collectionRate?: string;
  paymentStatus?: {
    paid?: number;
    unpaid?: number;
    overdue?: number;
  };
}

interface RoastingWidgetData {
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  totalBatches?: number;
  completionRate: string;
  avgYieldPercent: string;
}

interface ReportTemplate {
  id: string;
  name: string;
  description: string;
  fields: string[];
  exportType?: string;
}

interface DashboardWidget {
  id: string;
  type: string;
  data: unknown;
}

const cardStyle: React.CSSProperties = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border-subtle)',
  borderRadius: '14px',
  padding: '1.25rem',
  color: 'var(--text-primary)',
};

const subPanelStyle: React.CSSProperties = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: '10px',
  padding: '0.85rem 1rem',
};

const inputStyle: React.CSSProperties = {
  background: 'var(--bg-surface)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border-subtle)',
  borderRadius: '8px',
  padding: '0.5rem 0.75rem',
  fontSize: '0.875rem',
};

function fmtEtb(val?: number): string {
  return `ETB ${Number(val || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export function AdvancedReportingPage() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'analytics' | 'templates' | 'export'>('dashboard');
  const [salesData, setSalesData] = useState<SalesWidgetData | null>(null);
  const [inventoryData, setInventoryData] = useState<InventoryWidgetData | null>(null);
  const [qualityData, setQualityData] = useState<QualityWidgetData | null>(null);
  const [financialData, setFinancialData] = useState<FinancialWidgetData | null>(null);
  const [roastingData, setRoastingData] = useState<RoastingWidgetData | null>(null);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [selectedTemplate, setSelectedTemplate] = useState('executive-summary');

  const loadDashboard = useCallback(async (from?: string, to?: string) => {
    setLoading(true);
    setBanner(null);
    try {
      const params: Record<string, string> = {};
      if (from) params.fromDate = from;
      if (to) params.toDate = to;

      const response = await api.get('/reporting/dashboard', { params });
      const payload = response.data?.data ?? response.data;
      const widgets: DashboardWidget[] = Array.isArray(payload?.widgets) ? payload.widgets : [];

      setSalesData((widgets.find((w) => w.type === 'sales_analytics')?.data as SalesWidgetData) ?? null);
      setInventoryData((widgets.find((w) => w.type === 'inventory_analytics')?.data as InventoryWidgetData) ?? null);
      setQualityData((widgets.find((w) => w.type === 'quality_analytics')?.data as QualityWidgetData) ?? null);
      setFinancialData((widgets.find((w) => w.type === 'financial_analytics')?.data as FinancialWidgetData) ?? null);
      setRoastingData((widgets.find((w) => w.type === 'roasting_analytics')?.data as RoastingWidgetData) ?? null);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to load reporting dashboard',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    try {
      const response = await api.get('/reporting/templates');
      const payload = response.data?.data ?? response.data;
      if (Array.isArray(payload?.templates)) {
        setTemplates(payload.templates);
      }
    } catch (error) {
      console.error('Failed to load report templates:', error);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    loadTemplates();
  }, [loadDashboard, loadTemplates]);

  const handleExport = async (reportType: string) => {
    setExporting(reportType);
    setBanner(null);
    try {
      const dataMap: Record<string, unknown> = {
        sales: salesData,
        inventory: inventoryData,
        quality: qualityData,
        financial: financialData,
        roasting: roastingData,
      };

      const response = await api.post('/reporting/export', {
        reportType,
        data: dataMap[reportType] || undefined,
        fromDate: dateRange.from || undefined,
        toDate: dateRange.to || undefined,
      });

      const payload = response.data?.data ?? response.data;
      const csv = payload?.csv;
      const filename = payload?.filename || `report-${reportType}.csv`;
      if (!csv) {
        throw new Error('Empty CSV returned by server');
      }

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setBanner({ type: 'success', text: `${reportType.toUpperCase()} report exported (${filename})` });
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to export report',
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            📈 Advanced Reporting & Business Intelligence
          </h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Real-time cross-module analytics, date-filtered KPIs, and CSV executive exports
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="date"
            aria-label="Filter from date"
            value={dateRange.from}
            onChange={(e) => setDateRange((p) => ({ ...p, from: e.target.value }))}
            style={inputStyle}
          />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>to</span>
          <input
            type="date"
            aria-label="Filter to date"
            value={dateRange.to}
            onChange={(e) => setDateRange((p) => ({ ...p, to: e.target.value }))}
            style={inputStyle}
          />
          <button
            type="button"
            onClick={() => loadDashboard(dateRange.from, dateRange.to)}
            disabled={loading}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '8px',
              border: '1px solid rgba(139, 92, 246, 0.45)',
              background: 'rgba(139, 92, 246, 0.18)',
              color: '#ddd6fe',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {loading ? 'Refreshing...' : '↻ Refresh'}
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {banner && (
        <div
          role="alert"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            padding: '0.85rem 1rem',
            borderRadius: '10px',
            background: banner.type === 'error' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
            border: `1px solid ${banner.type === 'error' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
            color: banner.type === 'error' ? '#fca5a5' : '#6ee7b7',
            fontSize: '0.875rem',
          }}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.5rem', flexWrap: 'wrap' }}>
        {([
          { id: 'dashboard', label: '📈 Dashboard' },
          { id: 'analytics', label: '📊 Breakdowns' },
          { id: 'templates', label: '📋 Templates' },
          { id: 'export', label: '💾 Export CSV' },
        ] as const).map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: '8px',
                border: active ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid transparent',
                background: active ? 'rgba(59, 130, 246, 0.18)' : 'transparent',
                color: active ? '#93c5fd' : 'var(--text-secondary)',
                fontWeight: active ? 700 : 500,
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        loading ? (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
            Loading live analytics across Sales, Inventory, Quality, Finance & Roasting...
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1.15rem' }}>
            {salesData && (
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>📈 Sales Analytics</h3>
                  <button
                    type="button"
                    onClick={() => handleExport('sales')}
                    style={{ fontSize: '0.75rem', color: '#93c5fd', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    CSV ↗
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.875rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Total Revenue:</span>
                    <strong>{fmtEtb(salesData.totalRevenue)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Total Orders:</span>
                    <strong>{salesData.totalOrders}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Avg Order Value:</span>
                    <strong>{fmtEtb(salesData.avgOrderValue)}</strong>
                  </div>
                </div>
                <div style={{ ...subPanelStyle, marginTop: '0.85rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  <span>Draft: <strong style={{ color: 'var(--text-primary)' }}>{salesData.ordersByStatus?.draft ?? 0}</strong></span>
                  <span>Confirmed: <strong style={{ color: 'var(--text-primary)' }}>{salesData.ordersByStatus?.confirmed ?? 0}</strong></span>
                  <span>Production: <strong style={{ color: '#c4b5fd' }}>{salesData.ordersByStatus?.inProduction ?? 0}</strong></span>
                  <span>Packed/Transit: <strong style={{ color: '#67e8f9' }}>{salesData.ordersByStatus?.packed ?? 0}</strong></span>
                  <span>Delivered: <strong style={{ color: '#6ee7b7' }}>{salesData.ordersByStatus?.delivered ?? 0}</strong></span>
                  <span>Cancelled: <strong style={{ color: '#fda4af' }}>{salesData.ordersByStatus?.cancelled ?? 0}</strong></span>
                </div>
              </div>
            )}

            {inventoryData && (
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>📦 Inventory Analytics</h3>
                  <button
                    type="button"
                    onClick={() => handleExport('inventory')}
                    style={{ fontSize: '0.75rem', color: '#93c5fd', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    CSV ↗
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.875rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Total Active Stock:</span>
                    <strong>{Number(inventoryData.totalStockKg || 0).toFixed(2)} kg</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Reserved:</span>
                    <strong style={{ color: '#fcd34d' }}>{Number(inventoryData.reservedKg || 0).toFixed(2)} kg</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Available:</span>
                    <strong style={{ color: '#34d399' }}>{Number(inventoryData.availableKg || 0).toFixed(2)} kg</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Active Lots:</span>
                    <strong>{inventoryData.totalLots ?? 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Low Stock Items (&lt;100 kg):</span>
                    <strong style={{ color: inventoryData.lowStockCount > 0 ? '#f87171' : '#34d399' }}>
                      {inventoryData.lowStockCount}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {qualityData && (
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>🔬 Quality Analytics</h3>
                  <button
                    type="button"
                    onClick={() => handleExport('quality')}
                    style={{ fontSize: '0.75rem', color: '#93c5fd', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    CSV ↗
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.875rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Total Inspections:</span>
                    <strong>{qualityData.totalInspections}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Passed:</span>
                    <strong style={{ color: '#34d399' }}>{qualityData.passedCount}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Rejected:</span>
                    <strong style={{ color: '#f87171' }}>{qualityData.rejectedCount}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Pass Rate:</span>
                    <strong>{qualityData.passRate}%</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Avg Defects:</span>
                    <strong>{qualityData.avgDefects}</strong>
                  </div>
                </div>
              </div>
            )}

            {financialData && (
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>💰 Financial Analytics</h3>
                  <button
                    type="button"
                    onClick={() => handleExport('financial')}
                    style={{ fontSize: '0.75rem', color: '#93c5fd', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    CSV ↗
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.875rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Order Revenue:</span>
                    <strong>{fmtEtb(financialData.totalRevenue)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Collected Cash:</span>
                    <strong style={{ color: '#34d399' }}>{fmtEtb(financialData.totalCollected)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Approved Expenses:</span>
                    <strong style={{ color: '#fbbf24' }}>{fmtEtb(financialData.totalExpenses)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.45rem', marginTop: '0.15rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Net Margin Estimate:</span>
                    <strong style={{ color: financialData.netProfit >= 0 ? '#34d399' : '#f87171' }}>
                      {fmtEtb(financialData.netProfit)} ({financialData.profitMargin}%)
                    </strong>
                  </div>
                  {financialData.paymentStatus && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      Invoices: {financialData.paymentStatus.paid ?? 0} Paid · {financialData.paymentStatus.unpaid ?? 0} Open · {financialData.paymentStatus.overdue ?? 0} Overdue
                    </div>
                  )}
                </div>
              </div>
            )}

            {roastingData && (
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>🔥 Roasting Performance</h3>
                  <button
                    type="button"
                    onClick={() => handleExport('roasting')}
                    style={{ fontSize: '0.75rem', color: '#93c5fd', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    CSV ↗
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.875rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Total Jobs:</span>
                    <strong>{roastingData.totalJobs}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Completed:</span>
                    <strong style={{ color: '#34d399' }}>{roastingData.completedJobs}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Cancelled:</span>
                    <strong style={{ color: '#f87171' }}>{roastingData.failedJobs}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Completion Rate:</span>
                    <strong>{roastingData.completionRate}%</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Average Yield:</span>
                    <strong style={{ color: '#fcd34d' }}>{roastingData.avgYieldPercent}%</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* Breakdowns Tab */}
      {activeTab === 'analytics' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.15rem' }}>
          <div style={cardStyle}>
            <h3 style={{ marginTop: 0, fontSize: '1rem', fontWeight: 700 }}>🏆 Top Customers by Revenue</h3>
            {salesData?.topCustomers?.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {salesData.topCustomers.map((c) => (
                  <div key={c.name} style={{ ...subPanelStyle, display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span>{c.name}</span>
                    <strong style={{ color: '#a78bfa' }}>{fmtEtb(c.total)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>No customer orders in selected period.</p>
            )}
          </div>

          <div style={cardStyle}>
            <h3 style={{ marginTop: 0, fontSize: '1rem', fontWeight: 700 }}>☕ Top Origins by Sales</h3>
            {salesData?.topOrigins?.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {salesData.topOrigins.map((o) => (
                  <div key={o.name} style={{ ...subPanelStyle, display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span>{o.name}</span>
                    <strong style={{ color: '#67e8f9' }}>{fmtEtb(o.total)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>No origin sales line items in selected period.</p>
            )}
          </div>

          <div style={cardStyle}>
            <h3 style={{ marginTop: 0, fontSize: '1rem', fontWeight: 700 }}>🏬 Available Stock by Warehouse</h3>
            {inventoryData?.stockByWarehouse && Object.keys(inventoryData.stockByWarehouse).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {Object.entries(inventoryData.stockByWarehouse).map(([wh, kg]) => (
                  <div key={wh} style={{ ...subPanelStyle, display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span>{wh}</span>
                    <strong style={{ color: '#34d399' }}>{Number(kg).toFixed(2)} kg</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>No active warehouse inventory lots.</p>
            )}
          </div>
        </div>
      )}

      {/* Templates Tab */}
      {activeTab === 'templates' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem' }}>
          {templates.map((template) => {
            const isSelected = selectedTemplate === template.id;
            return (
              <div
                key={template.id}
                onClick={() => setSelectedTemplate(template.id)}
                style={{
                  ...cardStyle,
                  border: isSelected ? '1px solid #3b82f6' : '1px solid var(--border-subtle)',
                  background: isSelected ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-card)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <h4 style={{ margin: '0 0 0.4rem', fontSize: '1rem', fontWeight: 700 }}>{template.name}</h4>
                  <p style={{ margin: '0 0 0.75rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {template.description}
                  </p>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    <strong>Fields:</strong> {template.fields.join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleExport(template.exportType || 'sales');
                  }}
                  style={{
                    alignSelf: 'flex-start',
                    padding: '0.45rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(59, 130, 246, 0.45)',
                    background: 'rgba(59, 130, 246, 0.18)',
                    color: '#93c5fd',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  Export Template CSV →
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Export Tab */}
      {activeTab === 'export' && (
        <div style={{ ...cardStyle, maxWidth: '820px' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700 }}>Export Analytical Reports (CSV)</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}>
            {[
              { type: 'sales', label: 'Sales Report', icon: '📈' },
              { type: 'inventory', label: 'Inventory Report', icon: '📦' },
              { type: 'quality', label: 'Quality Report', icon: '🔬' },
              { type: 'financial', label: 'Financial Report', icon: '💰' },
              { type: 'roasting', label: 'Roasting Report', icon: '🔥' },
            ].map((report) => (
              <button
                key={report.type}
                type="button"
                disabled={exporting === report.type}
                onClick={() => handleExport(report.type)}
                style={{
                  ...subPanelStyle,
                  textAlign: 'center',
                  cursor: 'pointer',
                  color: 'var(--text-primary)',
                  padding: '1.25rem',
                }}
              >
                <div style={{ fontSize: '1.5rem', marginBottom: '0.45rem' }}>{report.icon}</div>
                <div style={{ fontWeight: 700 }}>{report.label}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                  {exporting === report.type ? 'Generating CSV...' : 'Download CSV'}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdvancedReportingPage;
