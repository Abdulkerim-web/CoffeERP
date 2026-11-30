import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import portalApi from '../lib/api'

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; color: string }> = {
    DRAFT: { bg: '#f3f4f6', color: '#6b7280' },
    PENDING_APPROVAL: { bg: '#fef3c7', color: '#d97706' },
    APPROVED: { bg: '#dbeafe', color: '#2563eb' },
    RESERVED: { bg: '#ede9fe', color: '#7c3aed' },
    FULFILLED: { bg: '#d1fae5', color: '#059669' },
    REJECTED: { bg: '#fee2e2', color: '#dc2626' },
    CANCELLED: { bg: '#f3f4f6', color: '#6b7280' },
  }
  const c = colors[status] ?? { bg: '#f3f4f6', color: '#6b7280' }
  return (
    <span style={{ background: c.bg, color: c.color, borderRadius: 20, padding: '3px 10px', fontSize: 12, fontWeight: 600 }}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}

export default function OrdersPage() {
  const navigate = useNavigate()
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    portalApi.get('/orders').then(res => setOrders(res.data)).finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 24, color: '#1a0a00' }}>📦 My Orders</h2>
        <button
          onClick={() => navigate('/orders/new')}
          style={{ background: '#6b3a1f', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: 14 }}
        >
          + Place New Order
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading orders...</div>
      ) : orders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#aaa', background: '#fff', borderRadius: 12 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
          <div style={{ marginBottom: 16 }}>You haven't placed any orders yet.</div>
          <Link to="/catalog" style={{ background: '#6b3a1f', color: '#fff', padding: '10px 24px', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}>
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f8f5f0', borderBottom: '1px solid #e8dfd4' }}>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Order #</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Status</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Fulfillment</th>
                <th style={{ textAlign: 'right', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Amount (ETB)</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Date</th>
                <th style={{ padding: '12px 16px' }}></th>
              </tr>
            </thead>
            <tbody>
              {orders.map(order => (
                <tr key={order.id} style={{ borderBottom: '1px solid #f8f5f0' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 600 }}>{order.orderNo}</td>
                  <td style={{ padding: '12px 16px' }}><StatusBadge status={order.status} /></td>
                  <td style={{ padding: '12px 16px', color: '#888' }}>
                    {order.fulfillmentType === 'PICKUP' ? '🏪 Pickup' : '🚚 Delivery'}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600 }}>
                    {order.totalAmount?.toLocaleString()}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#888' }}>
                    {new Date(order.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Link to={`/orders/${order.id}`} style={{ color: '#6b3a1f', fontWeight: 600, textDecoration: 'none', fontSize: 13 }}>
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
