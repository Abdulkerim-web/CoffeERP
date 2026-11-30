import React, { useEffect, useState } from 'react'
import portalApi from '../lib/api'

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    portalApi.get('/invoices').then(res => setInvoices(res.data)).finally(() => setLoading(false))
  }, [])

  const statusColor = (status: string) => {
    if (status === 'PAID') return '#059669'
    if (status === 'UNPAID') return '#dc2626'
    if (status === 'PARTIAL') return '#d97706'
    return '#888'
  }

  return (
    <div>
      <h2 style={{ margin: '0 0 24px', fontSize: 24, color: '#1a0a00' }}>🧾 Invoices</h2>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading invoices...</div>
      ) : invoices.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#aaa', background: '#fff', borderRadius: 12 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🧾</div>
          <div>No invoices yet.</div>
        </div>
      ) : (
        <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f8f5f0', borderBottom: '1px solid #e8dfd4' }}>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Invoice #</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Order</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Invoice Date</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Due Date</th>
                <th style={{ textAlign: 'right', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Total (ETB)</th>
                <th style={{ textAlign: 'right', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Paid (ETB)</th>
                <th style={{ textAlign: 'right', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Balance (ETB)</th>
                <th style={{ textAlign: 'center', padding: '12px 16px', color: '#666', fontWeight: 600 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map(inv => (
                <tr key={inv.id} style={{ borderBottom: '1px solid #f8f5f0' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 600 }}>{inv.invoiceNo}</td>
                  <td style={{ padding: '12px 16px', color: '#888' }}>{inv.orders?.orderNo}</td>
                  <td style={{ padding: '12px 16px', color: '#888' }}>{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                  <td style={{ padding: '12px 16px', color: new Date(inv.dueDate) < new Date() && inv.status !== 'PAID' ? '#dc2626' : '#888' }}>
                    {new Date(inv.dueDate).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>{inv.totalAmount?.toLocaleString()}</td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', color: '#059669' }}>{inv.paidAmount?.toLocaleString()}</td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: inv.balance > 0 ? '#dc2626' : '#059669' }}>
                    {inv.balance?.toLocaleString()}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <span style={{ color: statusColor(inv.status), fontWeight: 600, fontSize: 12, background: `${statusColor(inv.status)}15`, borderRadius: 20, padding: '3px 10px' }}>
                      {inv.status}
                    </span>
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
