import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api from '../../lib/api';

const fmtETB = (n: number) =>
  `ETB ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function RepDashboardPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<'month' | 'quarter' | 'year' | 'all'>('month');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDashboard();
  }, [period]);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/rep-portal/dashboard?period=${period}`);
      setData(res.data?.data ?? res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }

  if (loading && !data) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: '#9ca3af' }}>Loading your sales &amp; commission dashboard...</div>;
  }

  if (error && !data) {
    return (
      <div style={{ padding: '1rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', color: '#fca5a5' }}>
        {error}
      </div>
    );
  }

  const k = data?.kpis || {};
  const rep = data?.representative || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Welcome Banner */}
      <div
        style={{
          padding: '1.35rem 1.5rem',
          borderRadius: 16,
          background: 'linear-gradient(135deg, rgba(200,127,61,0.16) 0%, rgba(28,31,46,0.9) 65%)',
          border: '1px solid rgba(200,127,61,0.28)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#e0a569', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            Sales Representative Portal · {rep.repCode}
          </div>
          <h1 style={{ margin: '4px 0 4px', fontSize: '1.5rem', fontWeight: 800, color: '#fff' }}>
            Welcome back, {rep.fullName}
          </h1>
          <p style={{ margin: 0, fontSize: '0.84rem', color: '#b4bac8' }}>
            Earn <strong style={{ color: '#6ee7b7' }}>{data?.commissionRatePercent ?? 4}%</strong> commission on all eligible payments collected from customers you introduce.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([
            { id: 'month', label: 'This Month' },
            { id: 'quarter', label: 'This Quarter' },
            { id: 'year', label: 'This Year' },
            { id: 'all', label: 'All Time' },
          ] as const).map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: 8,
                border: period === p.id ? '1px solid #c87f3d' : '1px solid rgba(255,255,255,0.12)',
                background: period === p.id ? 'rgba(200,127,61,0.24)' : 'rgba(255,255,255,0.04)',
                color: period === p.id ? '#f8d2a7' : '#b4bac8',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.95rem' }}>
        <KpiCard
          label="My Customers"
          value={String(k.myCustomersCount ?? 0)}
          sub={`${k.activeCustomersCount ?? 0} active accounts`}
          onClick={() => navigate('/rep-portal/customers')}
        />
        <KpiCard
          label="Period Sales (Orders)"
          value={fmtETB(k.periodSales ?? 0)}
          sub={
            period === 'all'
              ? `All-time orders: ${fmtETB(k.totalSalesAllTime ?? 0)}`
              : `${k.periodChangePercent >= 0 ? '+' : ''}${k.periodChangePercent ?? 0}% vs previous period`
          }
          accent="#e0a569"
          onClick={() => navigate('/rep-portal/sales')}
        />
        <KpiCard
          label="Payments Collected"
          value={fmtETB(k.totalPaymentsCollected ?? 0)}
          sub="Eligible customer payments"
        />
        <KpiCard
          label={`Commission Earned (${data?.commissionRatePercent ?? 4}%)`}
          value={fmtETB(k.totalCommissionEarned ?? 0)}
          sub="Accrued from collected payments"
          accent="#60a5fa"
          onClick={() => navigate('/rep-portal/earnings')}
        />
        <KpiCard
          label="Commission Paid"
          value={fmtETB(k.commissionPaid ?? 0)}
          sub="Settled to date"
          accent="#34d399"
          onClick={() => navigate('/rep-portal/earnings')}
        />
        <KpiCard
          label="Outstanding Commission"
          value={fmtETB(k.outstandingCommission ?? 0)}
          sub="Remaining payable"
          accent="#fbbf24"
          onClick={() => navigate('/rep-portal/earnings')}
        />
      </div>

      {/* Performance Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem' }}>
        <div style={panelStyle}>
          <h3 style={panelTitleStyle}>Monthly Sales &amp; Collected Payments (ETB)</h3>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={data?.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={12} />
                <YAxis stroke="#9ca3af" fontSize={12} />
                <Tooltip contentStyle={{ background: '#141722', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8 }} />
                <Legend />
                <Bar dataKey="orderValue" name="Order Value" fill="#c87f3d" radius={[4, 4, 0, 0]} />
                <Bar dataKey="paymentsCollected" name="Payments Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div style={panelStyle}>
          <h3 style={panelTitleStyle}>Commission Earnings Trend (ETB)</h3>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <AreaChart data={data?.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={12} />
                <YAxis stroke="#9ca3af" fontSize={12} />
                <Tooltip contentStyle={{ background: '#141722', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8 }} />
                <Area
                  type="monotone"
                  dataKey="commissionEarned"
                  name="Commission Earned"
                  stroke="#34d399"
                  fill="rgba(52,211,153,0.18)"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Orders & Recent Commissions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem' }}>
        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
            <h3 style={{ ...panelTitleStyle, margin: 0 }}>Recent Customer Orders</h3>
            <button onClick={() => navigate('/rep-portal/sales')} style={linkBtnStyle}>
              View All →
            </button>
          </div>
          {!data?.recentOrders?.length ? (
            <div style={emptyStyle}>No orders from your attributed customers yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.recentOrders.map((o: any) => (
                <div key={o.id} style={listRowStyle}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.84rem' }}>
                      {o.orderNo} · {o.customerName}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#9ca3af' }}>
                      {new Date(o.createdAt).toLocaleDateString()} · {o.status}
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, color: '#e0a569', fontSize: '0.86rem' }}>
                    {fmtETB(o.totalAmount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
            <h3 style={{ ...panelTitleStyle, margin: 0 }}>Recent Commission Accruals</h3>
            <button onClick={() => navigate('/rep-portal/earnings')} style={linkBtnStyle}>
              View Ledger →
            </button>
          </div>
          {!data?.recentCommissions?.length ? (
            <div style={emptyStyle}>Commissions will appear here when your customers make payments.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.recentCommissions.map((c: any) => (
                <div key={c.id} style={listRowStyle}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.84rem' }}>
                      {c.commissionNo} · {c.customerName}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#9ca3af' }}>
                      {new Date(c.paymentDate).toLocaleDateString()} · {c.paymentNo} · {c.status}
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, color: '#34d399', fontSize: '0.86rem' }}>
                    +{fmtETB(c.commissionAmount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  accent,
  onClick,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        padding: '1rem 1.1rem',
        borderRadius: 14,
        background: 'rgba(22, 25, 37, 0.88)',
        border: '1px solid rgba(255,255,255,0.08)',
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <div style={{ fontSize: '0.71rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#9ca3af' }}>
        {label}
      </div>
      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: accent || '#fff', margin: '6px 0 3px' }}>
        {value}
      </div>
      <div style={{ fontSize: '0.74rem', color: '#8b92a5' }}>{sub}</div>
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  padding: '1.15rem 1.25rem',
  borderRadius: 14,
  background: 'rgba(22, 25, 37, 0.88)',
  border: '1px solid rgba(255,255,255,0.08)',
};

const panelTitleStyle: React.CSSProperties = {
  margin: '0 0 0.85rem',
  fontSize: '0.95rem',
  fontWeight: 700,
  color: '#fff',
};

const listRowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '0.6rem 0.75rem',
  borderRadius: 9,
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.05)',
};

const emptyStyle: React.CSSProperties = {
  padding: '1.5rem 0.5rem',
  textAlign: 'center',
  fontSize: '0.83rem',
  color: '#8b92a5',
};

const linkBtnStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#e0a569',
  fontSize: '0.78rem',
  fontWeight: 700,
  cursor: 'pointer',
};
