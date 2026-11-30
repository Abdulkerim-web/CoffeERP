import { useEffect, useState } from 'react'
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
  AreaChart, Area, BarChart,
} from 'recharts'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'

/* ── Helpers ── */
function fmt(n: number) {
  if (n >= 1_000_000) return `ETB ${(n / 1_000_000).toFixed(2)}M`.replace(/\.?0+M/, 'M')
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(Math.round(n))
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

/* ── Fallback mock data (shown when API returns nothing yet) ── */
const MOCK_TREND = MONTHS.map((m, i) => ({
  month: m,
  revenue: Math.round(1200 + Math.random() * 1800 + i * 120),
  yieldKg: Math.round(150 + Math.random() * 250 + i * 15),
}))

const DONUT_DATA = [
  { name: 'Completed',     value: 42, color: '#10b981' },
  { name: 'In Production', value: 28, color: '#8b5cf6' },
  { name: 'Pending',       value: 18, color: '#f59e0b' },
  { name: 'Cancelled',     value: 12, color: '#e11d48' },
]

const ORIGINS = [
  { name: 'Guji Natural',  kg: 8450, pct: 90, color: '#8b5cf6' },
  { name: 'Yirgacheffe',   kg: 6200, pct: 72, color: '#06b6d4' },
  { name: 'Harrar',        kg: 4100, pct: 50, color: '#f59e0b' },
  { name: 'Bench Maji',    kg: 3800, pct: 44, color: '#10b981' },
  { name: 'Limu',          kg: 2300, pct: 27, color: '#e11d48' },
]

const ACTIVITY = [
  { icon: '📦', text: 'Order #ORD-2847 confirmed by Sales Rep', time: '2 min ago', color: '#8b5cf6' },
  { icon: '🔥', text: 'Roasting #RB-158 Yield 82% completed',   time: '15 min ago', color: '#f59e0b' },
  { icon: '⚠️', text: 'Low stock: Yirgacheffe Natural below threshold', time: '1 hr ago', color: '#e11d48' },
  { icon: '🚛', text: 'Shipment SHP-089 departed Addis port',   time: '2 hr ago', color: '#06b6d4' },
  { icon: '💰', text: 'Expense claim ETB 45,000 needs approval', time: '3 hr ago', color: '#f97316' },
]

const MACHINES = [
  { name: 'Roaster #1', status: 'active',       label: 'Active' },
  { name: 'Roaster #2', status: 'idle',         label: 'Idle' },
  { name: 'Huller #1',  status: 'maintenance',  label: 'Maintenance' },
]

/* ── Mini sparkline for KPI cards ── */
function MiniArea({ color, data }: { color: string; data: number[] }) {
  const d = data.map((v, i) => ({ v, i }))
  return (
    <ResponsiveContainer width="100%" height={52}>
      <AreaChart data={d}>
        <defs>
          <linearGradient id={`ag-${color}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.4} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2}
          fill={`url(#ag-${color})`} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function MiniBars({ color, data }: { color: string; data: number[] }) {
  const d = data.map((v, i) => ({ v, i }))
  return (
    <ResponsiveContainer width="100%" height={52}>
      <BarChart data={d} barSize={8}>
        <Bar dataKey="v" fill={color} radius={[2,2,0,0]} opacity={0.8} />
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ── Custom Tooltip ── */
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#1a1d2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '8px 12px', fontSize: 12 }}>
      <div style={{ color: '#8b92b2', marginBottom: 4 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.color, fontWeight: 600 }}>
          {p.name}: {p.name === 'Revenue (ETB)' ? `ETB ${p.value.toLocaleString()}` : `${p.value} kg`}
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const user = useAuthStore(s => s.user)
  const [kpis, setKpis] = useState<any>(null)
  const [finDash, setFinDash] = useState<any>(null)
  const [trend, setTrend] = useState<any[]>([])
  const [activity, setActivity] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [dashErrors, setDashErrors] = useState<string[]>([])

  const loadDashboard = async () => {
    setLoading(true)
    setDashErrors([])
    const errors: string[] = []
    try {
      const kpiRes = await api.get('/reports/dashboard').catch((err) => {
        errors.push(`Operations KPIs: ${err?.response?.data?.message || err?.message || 'Failed to load'}`)
        return null
      })
      const dashData = kpiRes?.data?.data
      if (dashData) {
        setKpis(dashData)
        if (dashData.recentActivity?.length) setActivity(dashData.recentActivity.slice(0, 5))
      }

      const [trendRes, finRes] = await Promise.all([
        api.get('/reports/revenue-trend').catch((err) => {
          errors.push(`Revenue Trend: ${err?.response?.data?.message || err?.message || 'Failed to load'}`)
          return null
        }),
        api.get('/payments/dashboard').catch((err) => {
          errors.push(`Finance Summary: ${err?.response?.data?.message || err?.message || 'Failed to load'}`)
          return null
        }),
      ])

      if (finRes?.data?.data) setFinDash(finRes.data.data)
      const months = trendRes?.data?.data
      const trendArr = Array.isArray(months) ? months : (months?.months ?? [])
      setTrend(trendArr.map((m: any) => ({
        ...m,
        revenue: m.revenue || 0,
        yieldKg: m.yieldKg || 0,
      })))
      setDashErrors(errors)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const revSpark  = trend.length >= 2 ? trend.slice(-6).map(m => m.revenue || 0) : [0, 0, 0, 0, 0, 0]
  // Provide at least 6 points so sparkline charts render properly
  const ordSpark  = kpis ? [0, 0, 0, Math.max(0, (kpis.activeOrders || 0) - 2), Math.max(0, (kpis.activeOrders || 0) - 1), kpis.activeOrders || 0] : [0,0,0,0,0,0]
  const stSpark   = kpis ? [0, 0, 0, Math.max(0, (kpis.totalStockKg || 0) * 0.8), Math.max(0, (kpis.totalStockKg || 0) * 0.9), kpis.totalStockKg || 0] : [0,0,0,0,0,0]

  const revenue: number | null =
    finDash?.commercial?.deliveredRevenue ??
    kpis?.revenue?.thisMonth ??
    (trend.length > 0 ? trend.reduce((s: number, m: any) => s + (m.revenue || 0), 0) : null)
  const activeOrders = kpis?.activeOrders ?? 0
  const stockKg      = kpis?.totalStockKg ?? 0
  const pendingApp   = Math.max(kpis?.pendingApprovals ?? 0, kpis?.pendingOrdersCount ?? 0)
  const totalLots    = kpis?.totalLotsCount ?? 0
  const whCount      = kpis?.warehousesCount ?? 0
  const invValue     = kpis?.totalInventoryValueETB ?? 0
  const pendingOrds  = kpis?.pendingOrdersCount ?? 0

  const realOrigins = (kpis?.topOrigins || []).map((o: any, i: number) => {
    const colors = ['#8b5cf6', '#06b6d4', '#f59e0b', '#10b981', '#e11d48', '#3b82f6']
    const maxKg = Math.max(1, ...(kpis?.topOrigins || []).map((x: any) => x.availableKg || 0))
    return {
      name: o.name,
      kg: o.availableKg,
      pct: Math.round((o.availableKg / maxKg) * 100),
      color: colors[i % colors.length],
    }
  })

  const statusColors: Record<string, string> = {
    DELIVERED: '#10b981',
    IN_PRODUCTION: '#8b5cf6',
    APPROVED: '#3b82f6',
    PENDING_APPROVAL: '#f59e0b',
    PACKED: '#06b6d4',
    CANCELLED: '#e11d48',
  }
  const realDonut = (kpis?.orderStatusDistribution || [])
    .filter((d: any) => d.count > 0)
    .map((d: any) => ({
      name: d.status.replace(/_/g, ' '),
      value: d.count,
      color: statusColors[d.status] || '#64748b',
    }))
  const totalOrderCount = realDonut.reduce((s: number, d: any) => s + d.value, 0)

  const realMachines = (kpis?.machines || []).slice(0, 3).map((m: any) => ({
    name: m.name,
    status: m.status === 'ACTIVE' ? 'active' : m.status === 'MAINTENANCE' ? 'maintenance' : 'idle',
    label: m.status === 'ACTIVE' ? 'Active' : m.status === 'MAINTENANCE' ? 'Maintenance' : 'Idle',
  }))

  return (
    <div>
      {dashErrors.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 16px', marginBottom: 16, borderRadius: 10, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#fca5a5', fontSize: 13 }}>
          <div>
            <strong>Dashboard partial load warning:</strong> {dashErrors.join(' · ')}
          </div>
          <button
            onClick={loadDashboard}
            disabled={loading}
            style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid #ef4444', background: 'rgba(239,68,68,0.2)', color: '#fff', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            {loading ? 'Retrying...' : '↻ Retry'}
          </button>
        </div>
      )}
      {/* ═══ KPI CARDS ═══ */}
      <div className="kpi-grid">
        {/* Revenue */}
        <div className="kpi-card purple">
          <div className="kpi-top">
            <div className="kpi-label">Total Revenue</div>
            <div className="kpi-icon-wrap">💰</div>
          </div>
          <div className="kpi-value">
            {loading && revenue === null
              ? 'Loading...'
              : revenue === null
                ? '—'
                : `ETB ${Number(revenue).toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
          </div>
          <div className="kpi-change up">Recognized delivered revenue</div>
          <div className="kpi-chart"><MiniArea color="#8b5cf6" data={revSpark} /></div>
        </div>

        {/* Active Orders */}
        <div className="kpi-card amber">
          <div className="kpi-top">
            <div className="kpi-label">Active Orders</div>
            <div className="kpi-icon-wrap">📦</div>
          </div>
          <div className="kpi-value" style={{ fontSize: 36, fontWeight: 900 }}>{activeOrders}</div>
          <div className="kpi-sub">{pendingOrds} pending approval</div>
          <div className="kpi-chart"><MiniBars color="#f59e0b" data={ordSpark} /></div>
        </div>

        {/* Stock */}
        <div className="kpi-card teal">
          <div className="kpi-top">
            <div className="kpi-label">Stock Available</div>
            <div className="kpi-icon-wrap">🏭</div>
          </div>
          <div className="kpi-value">{Number(stockKg || 0).toLocaleString()} KG</div>
          <div className="kpi-sub">{totalLots} accepted lots · {whCount} warehouses · ETB {(invValue/1_000_000).toFixed(2)}M</div>
          <div className="kpi-chart"><MiniArea color="#0d9488" data={stSpark} /></div>
        </div>

        {/* Pending Approvals */}
        <div className="kpi-card rose">
          <div className="kpi-top">
            <div className="kpi-label">Pending Approvals</div>
            <div className="kpi-icon-wrap">⚠️</div>
          </div>
          <div className="kpi-value" style={{ fontSize: 42, fontWeight: 900 }}>{pendingApp}</div>
          <div className="kpi-badges">
            <span className="kpi-mini-badge orange">{pendingOrds} Orders</span>
            <span className="kpi-mini-badge purple">AP: ETB {((finDash?.payables?.outstanding||0)/1000).toFixed(0)}K</span>
            <span className="kpi-mini-badge blue">AR: ETB {((finDash?.receivables?.outstanding||0)/1000).toFixed(0)}K</span>
          </div>
        </div>
      </div>

      {/* ═══ CHARTS ROW ═══ */}
      <div className="charts-row">
        {/* Monthly Revenue & Production Yield */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Monthly Revenue & Production Yield</div>
              <div className="card-subtitle">
                {trend.length > 0
                  ? `January — ${MONTHS[trend.length - 1]} ${new Date().getFullYear()}`
                  : `Estimated trend · ${new Date().getFullYear()} (live data loading)`}
              </div>
            </div>
            <div className="chart-legend">
              <span><span className="legend-dot" style={{ background: '#8b5cf6' }} />Revenue ETB</span>
              <span><span className="legend-dot" style={{ background: '#f59e0b' }} />Yield KG</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={trend.length > 0 ? trend : MOCK_TREND} margin={{ top: 4, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="month" tick={{ fill: '#4a5070', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left"  tick={{ fill: '#4a5070', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: '#4a5070', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar yAxisId="left" dataKey="revenue" name="Revenue (ETB)"
                fill="#8b5cf6" radius={[4,4,0,0]} opacity={0.85} />
              <Line yAxisId="right" type="monotone" dataKey="yieldKg" name="Yield (KG)"
                stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4, fill: '#f59e0b' }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Order Status Donut */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card-header">
            <div className="card-title">Order Status Distribution</div>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <ResponsiveContainer width="100%" height={170}>
              <PieChart>
                <Pie
                  data={realDonut.length ? realDonut : DONUT_DATA}
                  cx="50%" cy="50%"
                  innerRadius={52} outerRadius={78}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {(realDonut.length ? realDonut : DONUT_DATA).map((entry: any, i: number) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle"
                  style={{ fill: '#e8eaf2', fontSize: 22, fontWeight: 800 }}>
                  {totalOrderCount}
                </text>
                <text x="50%" y="62%" textAnchor="middle"
                  style={{ fill: '#4a5070', fontSize: 10 }}>
                  Total Orders
                </text>
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 16px', width: '100%', paddingTop: 4 }}>
              {(realDonut.length ? realDonut : DONUT_DATA).map((d: any) => (
                <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: d.color, flexShrink: 0 }} />
                  <span style={{ color: 'var(--text-2)' }}>{d.name}</span>
                  <span style={{ marginLeft: 'auto', fontWeight: 700, color: d.color }}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ BOTTOM ROW ═══ */}
      <div className="bottom-row">
        {/* Recent Activity */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Recent Activity</div>
            <div className="activity-view-all">View All →</div>
          </div>
          <div>
            {(kpis?.recentActivity?.length
              ? kpis.recentActivity.slice(0, 5)
              : ACTIVITY
            ).map((item: any, i: number) => {
              // API items use {user, action, entityType, createdAt}; mock items use {icon, text, time, color}
              const icon = item.icon ?? '📌'
              const text = item.text ?? `${item.user?.name ?? 'System'} — ${item.action?.replace(/_/g,' ') ?? ''} · ${item.entityType ?? ''}`
              const time = item.time ?? (item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) : '')
              const color = item.color ?? 'var(--brand)'
              return (
                <div className="activity-item" key={i}>
                  <div className="activity-avatar"
                    style={{ background: color }}>
                    {icon}
                  </div>
                  <div className="activity-body">
                    <div className="activity-text">{text}</div>
                    <div className="activity-time">{time}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Top Origins */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Available Inventory by Origin</div>
          </div>
          {(realOrigins.length ? realOrigins : ORIGINS).map((o: any) => (
            <div className="origin-item" key={o.name}>
              <div className="origin-row">
                <span className="origin-name">{o.name}</span>
                <span className="origin-kg">{o.kg.toLocaleString()} KG</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill"
                  style={{ width: `${o.pct}%`, background: o.color }} />
              </div>
              <div style={{ textAlign: 'right', fontSize: 10, color: 'var(--text-3)', marginTop: 2 }}>{o.pct}%</div>
            </div>
          ))}
        </div>

        {/* Quick Actions + Machine Status */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Quick Actions</div>
          </div>
          <div className="quick-actions-grid">
            <a href="/orders"><button className="quick-btn purple" style={{ width: '100%' }}>+ New Order</button></a>
            <a href="/approvals"><button className="quick-btn green" style={{ width: '100%' }}>✓ Approvals ({pendingApp})</button></a>
            <a href="/roasting"><button className="quick-btn amber" style={{ width: '100%' }}>🔥 Roasting</button></a>
            <a href="/reports"><button className="quick-btn blue" style={{ width: '100%' }}>📊 Reports</button></a>
            <a href="/payroll"><button className="quick-btn rose" style={{ width: '100%' }}>💵 Run Payroll</button></a>
            <a href="/ai-assistant"><button className="quick-btn cyan" style={{ width: '100%' }}>🤖 AI Assistant</button></a>
          </div>

          {/* Machine Status */}
          <div className="machine-status">
            <div className="machine-status-title">Machine Status</div>
            <div className="machines-row">
              {(realMachines.length ? realMachines : MACHINES).map((m: any) => (
                <div className="machine-chip" key={m.name}>
                  <div className="machine-chip-name">{m.name}</div>
                  <div className={`machine-chip-status ${m.status}`}>
                    <span className={`status-dot ${m.status}`} />
                    {m.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
