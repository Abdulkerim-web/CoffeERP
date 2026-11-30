import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import api from '../../lib/api'
import OrderStatusBadge from './OrderStatusBadge'
import { getNotificationTargetRoute } from '../../lib/notificationNav'

function StatCard({ label, value, color, emoji }: { label: string; value: string | number; color: string; emoji: string }) {
  return (
    <div className="portal-stat-card" style={{ borderLeft: `4px solid ${color}` }}>
      <div style={{ fontSize: 22, marginBottom: 8 }}>{emoji}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color, lineHeight: 1.2, wordBreak: 'break-word' }}>{value}</div>
      <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginTop: 5, fontWeight: 500 }}>{label}</div>
    </div>
  )
}

export default function CustomerDashboardPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [orders, setOrders] = useState<any[]>([])
  const [invoices, setInvoices] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api.get('/portal/orders'),
      api.get('/portal/invoices'),
      api.get('/notifications', { params: { limit: 4 } }).catch(() => ({ data: { data: [] } })),
      api.get('/notifications/count').catch(() => ({ data: { data: { count: 0 } } })),
    ])
      .then(([o, i, n, nc]) => {
        const ordersData = o.data?.data ?? o.data
        const invoicesData = i.data?.data ?? i.data
        const notifData = Array.isArray(n.data?.data) ? n.data.data : (n.data?.data?.data ?? [])
        setOrders(Array.isArray(ordersData) ? ordersData : [])
        setInvoices(Array.isArray(invoicesData) ? invoicesData : [])
        setNotifications(Array.isArray(notifData) ? notifData : [])
        setUnreadCount(Number(nc.data?.data?.count ?? 0))
      })
      .catch(() => setError('Unable to load your dashboard right now. Please refresh.'))
      .finally(() => setLoading(false))
  }, [])

  const pending = orders.filter(o =>
    ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'CONFIRMED', 'IN_PRODUCTION', 'PACKED', 'OUT_FOR_DELIVERY'].includes(o.status),
  ).length
  const totalInvoiced = invoices.reduce((s: number, i: any) => s + Number(i.totalAmount ?? 0), 0)
  const unpaid = invoices.reduce((s: number, i: any) => s + Number(i.balance ?? 0), 0)

  return (
    <div className="portal-page">
      <div className="portal-header">
        <div>
          <h2>Welcome back, {user?.name?.split(' ')[0] || 'Customer'} 👋</h2>
          <p>Flavor Coffee Customer Ordering Portal — track orders, notifications, deliveries &amp; invoices.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/notifications" className="portal-btn-secondary">
            🔔 Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
          </Link>
          <Link to="/customer-portal/orders/new" className="portal-btn-primary">
            + Place Order
          </Link>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', fontSize: 13.5 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="portal-card" style={{ textAlign: 'center', color: 'var(--text-2)', padding: 48 }}>
          Loading dashboard...
        </div>
      ) : (
        <>
          <div className="portal-kpi-grid">
            <StatCard label="Total Orders" value={orders.length} color="#d4955a" emoji="📦" />
            <StatCard label="Active / In Progress" value={pending} color="#fbbf24" emoji="⏳" />
            <StatCard label="Total Invoiced" value={`ETB ${totalInvoiced.toLocaleString()}`} color="#60a5fa" emoji="🧾" />
            <StatCard label="Unpaid Balance" value={`ETB ${unpaid.toLocaleString()}`} color={unpaid > 0 ? '#f87171' : '#34d399'} emoji="💰" />
          </div>

          {/* Recent Notifications */}
          <div className="portal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 className="portal-card-title" style={{ margin: 0 }}>🔔 Recent Updates</h3>
                {unreadCount > 0 && (
                  <span style={{ background: '#ef4444', color: '#fff', fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 999 }}>
                    {unreadCount} unread
                  </span>
                )}
              </div>
              <Link to="/notifications" className="portal-link" style={{ fontSize: 13 }}>View All Notifications →</Link>
            </div>

            {notifications.length === 0 ? (
              <div style={{ padding: '18px 0', color: 'var(--text-2)', fontSize: 13.5 }}>
                No order notifications yet. Updates about approvals, roasting, delivery &amp; Proof of Delivery will appear here.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {notifications.map(n => {
                  const target = getNotificationTargetRoute(n, user?.role)
                  return (
                    <div
                      key={n.id}
                      onClick={async () => {
                        if (!n.isRead) {
                          try {
                            await api.put(`/notifications/${n.id}/read`)
                            setUnreadCount(c => Math.max(0, c - 1))
                            window.dispatchEvent(new Event('notifications:updated'))
                          } catch {}
                        }
                        navigate(target || '/notifications')
                      }}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 10,
                        cursor: 'pointer',
                        background: n.isRead ? 'var(--bg-card2)' : 'rgba(212, 149, 90, 0.12)',
                        border: n.isRead ? '1px solid var(--border)' : '1px solid rgba(212, 149, 90, 0.42)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                          {!n.isRead && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#d4955a', flexShrink: 0 }} />}
                          <span style={{ fontWeight: n.isRead ? 600 : 800, fontSize: 13.5, color: 'var(--text-1)' }}>{n.title}</span>
                        </div>
                        <span style={{ fontSize: 11.5, color: 'var(--text-2)' }}>
                          {new Date(n.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.45 }}>{n.message}</div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="portal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <h3 className="portal-card-title" style={{ margin: 0 }}>Recent Orders</h3>
              <Link to="/customer-portal/orders" className="portal-link" style={{ fontSize: 13 }}>View All →</Link>
            </div>

            {orders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text-2)' }}>
                <div style={{ fontSize: 34, marginBottom: 8 }}>📭</div>
                <div style={{ marginBottom: 12 }}>No orders yet.</div>
                <Link to="/customer-portal/catalog" className="portal-link" style={{ fontSize: 14 }}>Browse Catalog →</Link>
              </div>
            ) : (
              <div className="portal-table-wrap">
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Amount (ETB)</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 5).map(order => (
                      <tr key={order.id}>
                        <td>
                          <Link to={`/customer-portal/orders/${order.id}`} className="portal-link">
                            {order.orderNo}
                          </Link>
                        </td>
                        <td><OrderStatusBadge status={order.status} /></td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--text-1)' }}>
                          {Number(order.totalAmount ?? 0).toLocaleString()}
                        </td>
                        <td style={{ color: 'var(--text-2)' }}>{new Date(order.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/customer-portal/catalog" className="portal-btn-primary">
              ☕ Browse Catalog &amp; Order
            </Link>
            <Link to="/customer-portal/invoices" className="portal-btn-secondary">
              🧾 View Invoices
            </Link>
          </div>
        </>
      )}
    </div>
  )
}
