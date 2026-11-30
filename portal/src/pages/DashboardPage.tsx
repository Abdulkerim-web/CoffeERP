import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePortalAuth } from '../store/portalAuthStore'
import portalApi from '../lib/api'

interface Summary {
  totalOrders: number
  pendingOrders: number
  totalInvoiced: number
  unpaidBalance: number
}

export default function DashboardPage() {
  const { user } = usePortalAuth()
  const [summary, setSummary] = useState<Summary>({ totalOrders: 0, pendingOrders: 0, totalInvoiced: 0, unpaidBalance: 0 })
  const [recentOrders, setRecentOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([portalApi.get('/orders'), portalApi.get('/invoices')])
      .then(([ordersRes, invoicesRes]) => {
        const orders = ordersRes.data
        const invoices = invoicesRes.data
        setRecentOrders(orders.slice(0, 5))
        setSummary({
          totalOrders: orders.length,
          pendingOrders: orders.filter((o: any) => ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(o.status)).length,
          totalInvoiced: invoices.reduce((s: number, i: any) => s + i.totalAmount, 0),
          unpaidBalance: invoices.reduce((s: number, i: any) => s + i.balance, 0),
        })
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const statCard = (label: string, value: string | number, color: string, emoji: string) => (
    <div style={{ background: '#fff', borderRadius: 12, padding: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderLeft: `4px solid ${color}`, flex: 1 }}>
      <div style={{ fontSize: 24, marginBottom: 8 }}>{emoji}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 13, color: '#888', marginTop: 4 }}>{label}</div>
    </div>
  )

  return (
    <div>
      <h2 style={{ margin: '0 0 8px', fontSize: 24, color: '#1a0a00' }}>Welcome back, {user?.name?.split(' ')[0]}</h2>
      <p style={{ margin: '0 0 28px', color: '#888', fontSize: 14 }}>{user?.customerName}</p>

      {loading ? (
        <div style={{ color: '#888', padding: 40, textAlign: 'center' }}>Loading dashboard...</div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 20, marginBottom: 32, flexWrap: 'wrap' }}>
            {statCard('Total Orders', summary.totalOrders, '#6b3a1f', '📦')}
            {statCard('Pending Orders', summary.pendingOrders, '#d97706', '⏳')}
            {statCard('Total Invoiced', `ETB ${summary.totalInvoiced.toLocaleString()}`, '#2563eb', '🧾')}
            {statCard('Unpaid Balance', `ETB ${summary.unpaidBalance.toLocaleString()}`, summary.unpaidBalance > 0 ? '#dc2626' : '#16a34a', '💰')}
          </div>

          <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, color: '#333' }}>Recent Orders</h3>
              <Link to="/orders" style={{ fontSize: 13, color: '#6b3a1f', textDecoration: 'none', fontWeight: 600 }}>View All →</Link>
            </div>
            {recentOrders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 0', color: '#aaa' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
                <div>No orders yet.</div>
                <Link to="/catalog" style={{ color: '#6b3a1f', fontWeight: 600, fontSize: 14 }}>Browse Catalog →</Link>
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #f0ebe4' }}>
                    <th style={{ textAlign: 'left', padding: '8px 12px', color: '#888', fontWeight: 600 }}>Order #</th>
                    <th style={{ textAlign: 'left', padding: '8px 12px', color: '#888', fontWeight: 600 }}>Status</th>
                    <th style={{ textAlign: 'right', padding: '8px 12px', color: '#888', fontWeight: 600 }}>Amount</th>
                    <th style={{ textAlign: 'left', padding: '8px 12px', color: '#888', fontWeight: 600 }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map(order => (
                    <tr key={order.id} style={{ borderBottom: '1px solid #f8f5f0' }}>
                      <td style={{ padding: '10px 12px' }}>
                        <Link to={`/orders/${order.id}`} style={{ color: '#6b3a1f', fontWeight: 600, textDecoration: 'none' }}>{order.orderNo}</Link>
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <StatusBadge status={order.status} />
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right' }}>ETB {order.totalAmount?.toLocaleString()}</td>
                      <td style={{ padding: '10px 12px', color: '#888' }}>{new Date(order.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ marginTop: 24, display: 'flex', gap: 16 }}>
            <Link to="/catalog" style={{ background: '#6b3a1f', color: '#fff', padding: '12px 24px', borderRadius: 8, textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>
              ☕ Browse Catalog & Order
            </Link>
            <Link to="/invoices" style={{ background: '#fff', color: '#6b3a1f', border: '1px solid #6b3a1f', padding: '12px 24px', borderRadius: 8, textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>
              🧾 View Invoices
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; color: string }> = {
    DRAFT: { bg: '#f3f4f6', color: '#6b7280' },
    PENDING_APPROVAL: { bg: '#fef3c7', color: '#d97706' },
    APPROVED: { bg: '#dbeafe', color: '#2563eb' },
    RESERVED: { bg: '#ede9fe', color: '#7c3aed' },
    FULFILLED: { bg: '#d1fae5', color: '#059669' },
    REJECTED: { bg: '#fee2e2', color: '#dc2626' },
  }
  const c = colors[status] ?? { bg: '#f3f4f6', color: '#6b7280' }
  return (
    <span style={{ background: c.bg, color: c.color, borderRadius: 20, padding: '3px 10px', fontSize: 12, fontWeight: 600 }}>
      {status.replace('_', ' ')}
    </span>
  )
}
