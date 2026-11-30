import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

export default function CustomerInvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/portal/invoices')
      .then(res => {
        const data = res.data?.data ?? res.data
        setInvoices(Array.isArray(data) ? data : [])
      })
      .catch(() => setError('Failed to load invoices. Please refresh.'))
      .finally(() => setLoading(false))
  }, [])

  const statusBadge = (status: string) => {
    if (status === 'PAID') return { color: '#6ee7b7', bg: 'rgba(16,185,129,0.16)', border: 'rgba(16,185,129,0.38)' }
    if (status === 'UNPAID') return { color: '#fca5a5', bg: 'rgba(239,68,68,0.16)', border: 'rgba(239,68,68,0.38)' }
    if (status === 'PARTIAL') return { color: '#fbbf24', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.38)' }
    return { color: '#cbd5e1', bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.3)' }
  }

  return (
    <div className="portal-page">
      <div className="portal-header">
        <div>
          <h2>🧾 Invoices</h2>
          <p>Review issued invoices, payment balances, and settlement status for your orders.</p>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', fontSize: 13.5 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="portal-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-2)' }}>
          Loading invoices...
        </div>
      ) : invoices.length === 0 ? (
        <div className="portal-card" style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-2)' }}>
          <div style={{ fontSize: 48, marginBottom: 14 }}>🧾</div>
          <div style={{ fontSize: 15, color: 'var(--text-1)', fontWeight: 600 }}>No invoices yet.</div>
          <p style={{ marginTop: 6, fontSize: 13 }}>Invoices are generated automatically once your delivery is completed.</p>
        </div>
      ) : (
        <div className="portal-card-tight">
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Order</th>
                  <th>Invoice Date</th>
                  <th>Due Date</th>
                  <th style={{ textAlign: 'right' }}>Total (ETB)</th>
                  <th style={{ textAlign: 'right' }}>Paid (ETB)</th>
                  <th style={{ textAlign: 'right' }}>Balance (ETB)</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map(inv => {
                  const st = statusBadge(inv.status)
                  const overdue = new Date(inv.dueDate) < new Date() && inv.status !== 'PAID'
                  return (
                    <tr key={inv.id}>
                      <td style={{ fontWeight: 700, color: 'var(--text-1)', whiteSpace: 'nowrap' }}>{inv.invoiceNo}</td>
                      <td style={{ color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                        {inv.order?.id || inv.orders?.id ? (
                          <Link to={`/customer-portal/orders/${inv.order?.id ?? inv.orders?.id}`} className="portal-link">
                            {inv.order?.orderNo ?? inv.orders?.orderNo}
                          </Link>
                        ) : (
                          inv.order?.orderNo ?? inv.orders?.orderNo ?? '—'
                        )}
                      </td>
                      <td style={{ color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                        {new Date(inv.invoiceDate).toLocaleDateString()}
                      </td>
                      <td style={{ color: overdue ? '#fca5a5' : 'var(--text-2)', fontWeight: overdue ? 700 : 400, whiteSpace: 'nowrap' }}>
                        {new Date(inv.dueDate).toLocaleDateString()}
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--text-1)', whiteSpace: 'nowrap' }}>
                        {Number(inv.totalAmount ?? 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'right', color: '#6ee7b7', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {Number(inv.paidAmount ?? 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: (inv.balance ?? 0) > 0 ? '#fca5a5' : '#6ee7b7', whiteSpace: 'nowrap' }}>
                        {Number(inv.balance ?? 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            color: st.color,
                            fontWeight: 700,
                            fontSize: 11.5,
                            background: st.bg,
                            border: `1px solid ${st.border}`,
                            borderRadius: 20,
                            padding: '3px 10px',
                          }}
                        >
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
