import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import OrderStatusBadge from './OrderStatusBadge'

export default function CustomerOrdersPage() {
  const navigate = useNavigate()
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/portal/orders')
      .then(res => {
        const data = res.data?.data ?? res.data
        setOrders(Array.isArray(data) ? data : [])
      })
      .catch(() => setError('Failed to load your orders. Please refresh.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="portal-page">
      <div className="portal-header">
        <div>
          <h2>📦 My Orders</h2>
          <p>Track approval, roasting, packaging, dispatch, and Proof of Delivery status for every order.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/customer-portal/orders/new')}
          className="portal-btn-primary"
        >
          + Place New Order
        </button>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', fontSize: 13.5 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="portal-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-2)' }}>
          Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="portal-card" style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-2)' }}>
          <div style={{ fontSize: 48, marginBottom: 14 }}>📭</div>
          <div style={{ marginBottom: 16, fontSize: 15, color: 'var(--text-1)', fontWeight: 600 }}>
            You haven&apos;t placed any orders yet.
          </div>
          <Link to="/customer-portal/catalog" className="portal-btn-primary">
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="portal-card-tight">
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Status</th>
                  <th>Fulfillment</th>
                  <th style={{ textAlign: 'right' }}>Amount (ETB)</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(order => (
                  <tr key={order.id}>
                    <td style={{ fontWeight: 700, color: 'var(--text-1)' }}>
                      <Link to={`/customer-portal/orders/${order.id}`} className="portal-link">
                        {order.orderNo}
                      </Link>
                      <div style={{ display: 'flex', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
                        {order.isUrgent && (
                          <span style={{ background: 'rgba(239,68,68,0.18)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.35)', fontSize: 10, fontWeight: 800, padding: '1px 7px', borderRadius: 99 }}>
                            ⚡ URGENT
                          </span>
                        )}
                        {order.requiresProduction && (
                          <span style={{ background: 'rgba(245,158,11,0.16)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.35)', fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 99 }}>
                            🔥 Fresh Roast
                          </span>
                        )}
                      </div>
                    </td>
                    <td><OrderStatusBadge status={order.status} /></td>
                    <td style={{ color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                      {order.fulfillmentType === 'PICKUP' ? '🏪 Pickup' : '🚚 Delivery'}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--text-1)', whiteSpace: 'nowrap' }}>
                      {Number(order.totalAmount ?? 0).toLocaleString()}
                    </td>
                    <td style={{ color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link to={`/customer-portal/orders/${order.id}`} className="portal-link" style={{ fontSize: 13 }}>
                        View Details →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
