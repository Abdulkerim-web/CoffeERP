import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import OrderStatusBadge from './OrderStatusBadge'
import ChapaOrderPaymentBox from '../../components/portal/ChapaOrderPaymentBox'

const TIMELINE_STEPS = [
  { key: 'PENDING_APPROVAL', label: 'Submitted' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'IN_PRODUCTION', label: 'Roasting' },
  { key: 'PACKED', label: 'Packaged' },
  { key: 'OUT_FOR_DELIVERY', label: 'In Transit' },
  { key: 'DELIVERED', label: 'Delivered (POD)' },
  { key: 'FULFILLED', label: 'Accepted' },
  { key: 'PAID', label: 'Paid' },
]

function getStepIndex(order: any): number {
  const s = order?.status
  if (s === 'PAID') return 7
  if (s === 'FULFILLED') return 6
  if (s === 'DELIVERED') return 5
  if (s === 'OUT_FOR_DELIVERY') return 4
  if (s === 'PACKED' || s === 'CONFIRMED') return 3
  if (s === 'IN_PRODUCTION') return 2
  if (s === 'APPROVED' || s === 'RESERVED' || s === 'PARTIALLY_FULFILLED') return 1
  if (s === 'PENDING_APPROVAL') return 0
  return -1
}

export default function CustomerOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [feedbackRating, setFeedbackRating] = useState(5)
  const [feedbackComment, setFeedbackComment] = useState('')
  const [submittingFeedback, setSubmittingFeedback] = useState(false)
  const [feedbackError, setFeedbackError] = useState('')
  const [feedbackDone, setFeedbackDone] = useState(false)

  // Delivery acceptance & problem report
  const [accepting, setAccepting] = useState(false)
  const [acceptNotes, setAcceptNotes] = useState('')
  const [showProblemForm, setShowProblemForm] = useState(false)
  const [problemForm, setProblemForm] = useState({ category: 'QUANTITY_DISCREPANCY', details: '' })
  const [problemFile, setProblemFile] = useState<File | null>(null)
  const [actionMsg, setActionMsg] = useState<{ text: string; isError?: boolean } | null>(null)

  // Payment receipt submission
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentMethod: 'BANK_TRANSFER',
    paymentDate: new Date().toISOString().split('T')[0],
    bankReference: '',
    notes: '',
  })
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null)
  const [submittingPay, setSubmittingPay] = useState(false)

  const load = () => {
    setLoading(true)
    setLoadError('')
    api.get(`/portal/orders/${id}`)
      .then(res => {
        const d = res.data?.data ?? res.data
        setOrder(d)
        const bal = d?.customer_receivables?.balance ?? d?.totalAmount ?? 0
        setPayForm(p => ({ ...p, amount: bal > 0 ? String(bal) : '' }))
      })
      .catch(() => setLoadError('Order not found or you do not have permission to view it.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [id])

  const handleAcceptDelivery = async () => {
    setAccepting(true)
    setActionMsg(null)
    try {
      await api.post(`/fulfillment/customer/orders/${id}/accept`, { notes: acceptNotes || undefined })
      setActionMsg({ text: 'Delivery accepted. You can now submit your payment receipt below.' })
      load()
    } catch (err: any) {
      setActionMsg({ text: err.response?.data?.message || 'Failed to accept delivery', isError: true })
    } finally {
      setAccepting(false)
    }
  }

  const handleReportProblem = async (e: React.FormEvent) => {
    e.preventDefault()
    setAccepting(true)
    setActionMsg(null)
    try {
      const fd = new FormData()
      fd.append('category', problemForm.category)
      fd.append('details', problemForm.details)
      if (problemFile) fd.append('photo', problemFile)
      await api.post(`/fulfillment/customer/orders/${id}/report-problem`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setShowProblemForm(false)
      setActionMsg({ text: 'Delivery problem reported. Our Operations Manager has been notified.' })
      load()
    } catch (err: any) {
      setActionMsg({ text: err.response?.data?.message || 'Failed to report problem', isError: true })
    } finally {
      setAccepting(false)
    }
  }

  const handleSubmitPaymentReceipt = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!receiptFile) {
      setActionMsg({ text: 'Please attach a payment receipt image or PDF.', isError: true })
      return
    }
    setSubmittingPay(true)
    setActionMsg(null)
    try {
      const fd = new FormData()
      fd.append('amount', payForm.amount)
      fd.append('paymentMethod', payForm.paymentMethod)
      fd.append('paymentDate', payForm.paymentDate)
      if (payForm.bankReference) fd.append('bankReference', payForm.bankReference)
      if (payForm.notes) fd.append('notes', payForm.notes)
      fd.append('receipt', receiptFile)
      await api.post(`/fulfillment/customer/orders/${id}/payment-receipt`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setReceiptFile(null)
      setReceiptPreview(null)
      setPayForm(p => ({ ...p, bankReference: '', notes: '' }))
      setActionMsg({ text: 'Payment receipt submitted for Manager verification. Balances update once Finance posts the verified payment.' })
      load()
    } catch (err: any) {
      setActionMsg({ text: err.response?.data?.message || 'Failed to submit payment receipt', isError: true })
    } finally {
      setSubmittingPay(false)
    }
  }

  const submitFeedback = async () => {
    setSubmittingFeedback(true)
    setFeedbackError('')
    try {
      await api.post(`/portal/orders/${id}/feedback`, { rating: feedbackRating, comment: feedbackComment })
      setFeedbackDone(true)
      load()
    } catch (err: any) {
      const msg = err.response?.data?.data?.message ?? err.response?.data?.message ?? 'Failed to submit feedback.'
      setFeedbackError(Array.isArray(msg) ? msg.join(', ') : msg)
    } finally {
      setSubmittingFeedback(false)
    }
  }

  if (loading) {
    return (
      <div className="portal-card" style={{ padding: 44, textAlign: 'center', color: 'var(--text-2)' }}>
        Loading order details...
      </div>
    )
  }
  if (loadError || !order) {
    return (
      <div className="portal-page">
        <button type="button" onClick={() => navigate('/customer-portal/orders')} className="portal-btn-secondary" style={{ width: 'fit-content' }}>
          ← Back to Orders
        </button>
        <div style={{ padding: 20, borderRadius: 12, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5' }}>
          {loadError || 'Order not found.'}
        </div>
      </div>
    )
  }

  const currentStepIdx = getStepIndex(order)
  const isTerminalNegative = order.status === 'REJECTED' || order.status === 'CANCELLED'

  return (
    <div className="portal-page">
      <div>
        <button
          type="button"
          onClick={() => navigate('/customer-portal/orders')}
          className="portal-btn-secondary"
        >
          ← Back to Orders
        </button>
      </div>

      {/* Order Summary Card */}
      <div className="portal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: 'var(--text-1)' }}>{order.orderNo}</h2>
              {order.isUrgent && (
                <span style={{ background: 'rgba(239,68,68,0.18)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.38)', fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 99 }}>
                  ⚡ URGENT PRIORITY
                </span>
              )}
              {order.requiresProduction && (
                <span style={{ background: 'rgba(245,158,11,0.16)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.35)', fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 99 }}>
                  🔥 Freshly Roasted on Order
                </span>
              )}
            </div>
            <p style={{ margin: '6px 0 0', color: 'var(--text-2)', fontSize: 13 }}>
              Placed {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        {/* Order Progress Stepper */}
        {!isTerminalNegative && currentStepIdx >= 0 && (
          <div className="portal-subpanel" style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
              Order Progress
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {TIMELINE_STEPS.map((st, idx) => {
                const done = idx <= currentStepIdx
                const current = idx === currentStepIdx
                return (
                  <div
                    key={st.key}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '5px 10px',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: current ? 800 : 600,
                      background: current
                        ? 'rgba(212, 149, 90, 0.22)'
                        : done
                          ? 'rgba(16, 185, 129, 0.14)'
                          : 'rgba(255, 255, 255, 0.03)',
                      border: current
                        ? '1px solid rgba(212, 149, 90, 0.6)'
                        : done
                          ? '1px solid rgba(16, 185, 129, 0.35)'
                          : '1px solid var(--border)',
                      color: current ? '#f3c391' : done ? '#6ee7b7' : 'var(--text-3)',
                    }}
                  >
                    <span>{done ? '✓' : idx + 1}</span>
                    <span>{st.label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {order.status === 'REJECTED' && order.rejectionReason && (
          <div style={{ marginBottom: 16, padding: '12px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.38)', color: '#fca5a5', fontSize: 13.5 }}>
            <strong>Rejection Reason:</strong> {order.rejectionReason}
          </div>
        )}

        {order.status === 'CANCELLED' && order.cancellationReason && (
          <div style={{ marginBottom: 16, padding: '12px 14px', borderRadius: 10, background: 'rgba(148,163,184,0.12)', border: '1px solid var(--border2)', color: 'var(--text-1)', fontSize: 13.5 }}>
            <strong>Cancellation Reason:</strong> {order.cancellationReason}
          </div>
        )}

        <div className="portal-grid-3" style={{ marginBottom: 16 }}>
          <div className="portal-subpanel">
            <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 4 }}>Fulfillment</div>
            <div style={{ fontWeight: 700, color: 'var(--text-1)' }}>
              {order.fulfillmentType === 'PICKUP' ? '🏪 Pickup' : '🚚 Delivery'}
            </div>
          </div>
          <div className="portal-subpanel">
            <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 4 }}>Total Amount</div>
            <div style={{ fontWeight: 800, fontSize: 20, color: 'var(--portal-accent)' }}>
              ETB {Number(order.totalAmount ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="portal-subpanel">
            <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 4 }}>Payment Terms</div>
            <div style={{ fontWeight: 700, color: 'var(--text-1)' }}>{order.paymentTerms ?? '—'}</div>
          </div>
        </div>

        {order.deliveryAddress && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 4 }}>Delivery Address</div>
            <div style={{ color: 'var(--text-1)', fontWeight: 500, lineHeight: 1.45 }}>{order.deliveryAddress}</div>
          </div>
        )}
        {order.customerInstructions && (
          <div className="portal-subpanel" style={{ fontSize: 13.5, lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--portal-accent)' }}>Notes:</strong>{' '}
            <span style={{ color: 'var(--text-1)' }}>{order.customerInstructions}</span>
          </div>
        )}
      </div>

      {/* Line Items */}
      <div className="portal-card">
        <h3 className="portal-card-title">Order Items</h3>
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Origin</th>
                <th>Product</th>
                <th style={{ textAlign: 'right' }}>Qty (kg)</th>
                <th style={{ textAlign: 'right' }}>Unit Price</th>
                <th style={{ textAlign: 'right' }}>Line Total</th>
              </tr>
            </thead>
            <tbody>
              {order.order_line_items?.map((line: any) => (
                <tr key={line.id}>
                  <td style={{ fontWeight: 600, color: 'var(--text-1)' }}>
                    {line.coffee_origins?.portalDisplayName ?? line.coffee_origins?.name ?? line.originId}
                  </td>
                  <td style={{ color: 'var(--text-2)' }}>
                    {line.productForm === 'RAW'
                      ? 'Green Coffee (Direct)'
                      : `${line.roastLevel?.replace('_', ' ')} ${line.productForm?.replace('_', ' ')}`}
                  </td>
                  <td style={{ textAlign: 'right', color: 'var(--text-1)' }}>{line.weightKg ?? line.quantity}</td>
                  <td style={{ textAlign: 'right', color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                    ETB {Number(line.unitPrice ?? 0).toLocaleString()}
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--text-1)', whiteSpace: 'nowrap' }}>
                    ETB {Number(line.lineTotal ?? 0).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real-time Chapa Online Payment & Tracking */}
      <ChapaOrderPaymentBox order={order} onPaymentSettled={load} />

      {actionMsg && (
        <div
          style={{
            background: actionMsg.isError ? 'rgba(239,68,68,0.14)' : 'rgba(16,185,129,0.14)',
            border: `1px solid ${actionMsg.isError ? 'rgba(239,68,68,0.45)' : 'rgba(16,185,129,0.45)'}`,
            color: actionMsg.isError ? '#fca5a5' : '#6ee7b7',
            borderRadius: 10,
            padding: '12px 16px',
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          {actionMsg.text}
        </div>
      )}

      {/* Delivery Review & Proof of Delivery (POD) */}
      {order.delivery_records && (
        <div className="portal-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <h3 className="portal-card-title" style={{ margin: 0 }}>
              🚚 Delivery &amp; Proof of Delivery ({order.delivery_records.deliveryNo})
            </h3>
            <OrderStatusBadge status={order.delivery_records.customerAcceptanceStatus || order.delivery_records.status} />
          </div>

          {order.delivery_records.status === 'FAILED' && order.delivery_records.failureReason && (
            <div style={{ marginBottom: 14, padding: '12px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.38)', color: '#fca5a5', fontSize: 13.5 }}>
              <strong>Delivery Issue:</strong> {order.delivery_records.failureReason}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, fontSize: 13, marginBottom: 16 }}>
            <div className="portal-subpanel">
              <div style={{ color: 'var(--text-2)', fontSize: 11.5, marginBottom: 3 }}>Prepared Weight</div>
              <strong style={{ color: 'var(--text-1)' }}>{order.fulfillment?.netWeightKg ?? order.delivery_records.declaredWeightKg ?? '—'} kg</strong>
            </div>
            <div className="portal-subpanel">
              <div style={{ color: 'var(--text-2)', fontSize: 11.5, marginBottom: 3 }}>Driver Handover</div>
              <strong style={{ color: 'var(--text-1)' }}>{order.delivery_records.driverReceivedWeightKg ?? order.delivery_records.declaredWeightKg ?? '—'} kg</strong>
            </div>
            <div className="portal-subpanel">
              <div style={{ color: 'var(--text-2)', fontSize: 11.5, marginBottom: 3 }}>Delivered Qty</div>
              <strong style={{ color: 'var(--text-1)' }}>{order.delivery_records.deliveredQtyKg ?? '—'} kg</strong>
            </div>
            <div className="portal-subpanel">
              <div style={{ color: 'var(--text-2)', fontSize: 11.5, marginBottom: 3 }}>Receiver</div>
              <strong style={{ color: 'var(--text-1)' }}>{order.delivery_records.recipientName ?? '—'}</strong>
            </div>
          </div>

          {(order.delivery_records.podSignatureData || order.delivery_records.podDocumentUrl || order.delivery_records.podPhotoUrl) && (
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
              {order.delivery_records.podSignatureData && (
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 6 }}>Customer Signature</div>
                  <img
                    src={order.delivery_records.podSignatureData}
                    alt="Signature"
                    style={{ height: 84, border: '1px solid var(--border2)', borderRadius: 8, background: '#ffffff', padding: 4 }}
                  />
                </div>
              )}
              {(order.delivery_records.podDocumentUrl || order.delivery_records.podPhotoUrl) && (
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 6 }}>Signed Delivery Document / Photo</div>
                  <a
                    href={order.delivery_records.podDocumentUrl || order.delivery_records.podPhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="portal-btn-secondary"
                  >
                    📄 View POD Evidence
                  </a>
                </div>
              )}
            </div>
          )}

          {order.delivery_records.status === 'DELIVERED' && order.delivery_records.customerAcceptanceStatus === 'PENDING' && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
              <div style={{ marginBottom: 12 }}>
                <label className="portal-label">Acceptance Notes (optional)</label>
                <input
                  value={acceptNotes}
                  onChange={e => setAcceptNotes(e.target.value)}
                  placeholder="Received in good condition..."
                  className="portal-input"
                />
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleAcceptDelivery}
                  disabled={accepting}
                  style={{
                    background: '#059669',
                    color: '#fff',
                    border: 'none',
                    padding: '10px 20px',
                    borderRadius: 8,
                    fontWeight: 700,
                    cursor: accepting ? 'wait' : 'pointer',
                  }}
                >
                  {accepting ? 'Confirming...' : '✅ Accept Delivery'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowProblemForm(!showProblemForm)}
                  style={{
                    background: 'rgba(239,68,68,0.14)',
                    color: '#fca5a5',
                    border: '1px solid rgba(239,68,68,0.4)',
                    padding: '10px 18px',
                    borderRadius: 8,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ⚠️ Report Delivery Problem
                </button>
              </div>

              {showProblemForm && (
                <form
                  onSubmit={handleReportProblem}
                  style={{
                    marginTop: 14,
                    padding: 16,
                    background: 'rgba(239,68,68,0.08)',
                    border: '1px solid rgba(239,68,68,0.35)',
                    borderRadius: 10,
                  }}
                >
                  <div style={{ marginBottom: 10 }}>
                    <label className="portal-label">Problem Category</label>
                    <select
                      value={problemForm.category}
                      onChange={e => setProblemForm({ ...problemForm, category: e.target.value })}
                      className="portal-select"
                    >
                      <option value="QUANTITY_DISCREPANCY">Quantity Discrepancy</option>
                      <option value="DAMAGED_BAGS">Damaged Sacks / Bags</option>
                      <option value="WRONG_ORIGIN">Wrong Origin / Product</option>
                      <option value="OTHER">Other Issue</option>
                    </select>
                  </div>
                  <div style={{ marginBottom: 10 }}>
                    <label className="portal-label">Details *</label>
                    <textarea
                      required
                      rows={3}
                      value={problemForm.details}
                      onChange={e => setProblemForm({ ...problemForm, details: e.target.value })}
                      className="portal-textarea"
                    />
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label className="portal-label">Evidence Photo (optional)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => setProblemFile(e.target.files?.[0] || null)}
                      style={{ color: 'var(--text-2)', fontSize: 13 }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={accepting}
                    style={{
                      background: '#dc2626',
                      color: '#fff',
                      border: 'none',
                      padding: '9px 18px',
                      borderRadius: 8,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Submit Problem Report
                  </button>
                </form>
              )}
            </div>
          )}

          {order.delivery_records.customerAcceptanceStatus === 'ACCEPTED' && (
            <div style={{ color: '#6ee7b7', fontWeight: 700, fontSize: 14 }}>
              ✅ Delivery accepted on {order.delivery_records.customerAcceptedAt ? new Date(order.delivery_records.customerAcceptedAt).toLocaleString() : ''}
            </div>
          )}
          {order.delivery_records.customerAcceptanceStatus === 'PROBLEM_REPORTED' && (
            <div style={{ color: '#fca5a5', fontWeight: 700, fontSize: 14 }}>
              ⚠️ Problem Reported ({order.delivery_records.customerProblemCategory}): {order.delivery_records.customerProblemDetails}
            </div>
          )}
        </div>
      )}

      {/* Payment Receipt Submission (after Customer Acceptance) */}
      {order.delivery_records?.customerAcceptanceStatus === 'ACCEPTED' && (
        <div className="portal-card">
          <h3 className="portal-card-title">💳 Payment Receipt Submission &amp; Verification</h3>
          <div className="portal-subpanel" style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13.5, marginBottom: 16 }}>
            <div><span style={{ color: 'var(--text-2)' }}>Invoice:</span> <strong>{order.customer_receivables?.invoiceNo || 'Pending'}</strong></div>
            <div><span style={{ color: 'var(--text-2)' }}>Order Total:</span> <strong>ETB {Number(order.totalAmount || 0).toLocaleString()}</strong></div>
            <div><span style={{ color: 'var(--text-2)' }}>Verified Paid:</span> <strong style={{ color: '#6ee7b7' }}>ETB {Number(order.customer_receivables?.paidAmount || 0).toLocaleString()}</strong></div>
            <div><span style={{ color: 'var(--text-2)' }}>Outstanding:</span> <strong style={{ color: '#fbbf24' }}>ETB {Number(order.customer_receivables?.balance ?? order.totalAmount ?? 0).toLocaleString()}</strong></div>
          </div>

          {Number(order.customer_receivables?.balance ?? order.totalAmount ?? 0) > 0.01 && (
            <form onSubmit={handleSubmitPaymentReceipt} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 18 }}>
              <div>
                <label className="portal-label">Amount Paid (ETB) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={payForm.amount}
                  onChange={e => setPayForm({ ...payForm, amount: e.target.value })}
                  className="portal-input"
                />
              </div>
              <div>
                <label className="portal-label">Method *</label>
                <select
                  value={payForm.paymentMethod}
                  onChange={e => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                  className="portal-select"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHECK">Cheque</option>
                  <option value="MOBILE_MONEY">Mobile Money / Telebirr</option>
                  <option value="CASH">Cash Deposit</option>
                </select>
              </div>
              <div>
                <label className="portal-label">Payment Date *</label>
                <input
                  type="date"
                  required
                  value={payForm.paymentDate}
                  onChange={e => setPayForm({ ...payForm, paymentDate: e.target.value })}
                  className="portal-input"
                />
              </div>
              <div>
                <label className="portal-label">Bank Reference #</label>
                <input
                  value={payForm.bankReference}
                  onChange={e => setPayForm({ ...payForm, bankReference: e.target.value })}
                  placeholder="e.g. FT2633..."
                  className="portal-input"
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="portal-label">Payment Receipt / Transfer Screenshot (Image or PDF) *</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  required
                  onChange={e => {
                    const f = e.target.files?.[0] || null
                    setReceiptFile(f)
                    setReceiptPreview(f && f.type.startsWith('image/') ? URL.createObjectURL(f) : null)
                  }}
                  style={{ color: 'var(--text-2)', fontSize: 13 }}
                />
                {receiptPreview && <img src={receiptPreview} alt="Receipt preview" style={{ display: 'block', marginTop: 8, maxHeight: 140, borderRadius: 8 }} />}
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <button type="submit" disabled={submittingPay} className="portal-btn-primary">
                  {submittingPay ? 'Uploading Receipt...' : '📤 Submit Payment Receipt for Verification'}
                </button>
              </div>
            </form>
          )}

          {Array.isArray(order.payment_submissions) && order.payment_submissions.length > 0 && (
            <div>
              <h4 style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-2)' }}>Submitted Payment Receipts</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {order.payment_submissions.map((s: any) => (
                  <div key={s.id} className="portal-subpanel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
                    <div>
                      <strong style={{ color: 'var(--text-1)' }}>{s.submissionNo}</strong> ·{' '}
                      <span style={{ color: 'var(--text-1)' }}>ETB {Number(s.submittedAmount).toLocaleString()}</span>{' '}
                      <span style={{ color: 'var(--text-2)' }}>({s.paymentMethod})</span>
                      {s.rejectionReason && <div style={{ color: '#fca5a5', fontSize: 12, marginTop: 3 }}>Reason: {s.rejectionReason}</div>}
                    </div>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: 12,
                        color: s.status === 'POSTED' ? '#6ee7b7' : s.status === 'REJECTED' ? '#fca5a5' : '#fbbf24',
                      }}
                    >
                      {s.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Feedback */}
      {(order.status === 'FULFILLED' || order.status === 'PAID') && (
        <div className="portal-card">
          {order.order_feedback ? (
            <div>
              <h3 className="portal-card-title">⭐ Your Feedback</h3>
              <div style={{ color: 'var(--text-1)' }}>Rating: {'⭐'.repeat(order.order_feedback.rating)}</div>
              {order.order_feedback.comment && (
                <div style={{ marginTop: 8, color: 'var(--text-2)', lineHeight: 1.5 }}>{order.order_feedback.comment}</div>
              )}
            </div>
          ) : feedbackDone ? (
            <div style={{ color: '#6ee7b7', fontWeight: 700 }}>✅ Feedback submitted. Thank you!</div>
          ) : (
            <div>
              <h3 className="portal-card-title">⭐ Leave Feedback</h3>
              <div style={{ marginBottom: 12 }}>
                <label className="portal-label">Rating</label>
                <select
                  value={feedbackRating}
                  onChange={e => setFeedbackRating(Number(e.target.value))}
                  className="portal-select"
                  style={{ maxWidth: 260 }}
                >
                  <option value={5}>⭐⭐⭐⭐⭐ Excellent</option>
                  <option value={4}>⭐⭐⭐⭐ Good</option>
                  <option value={3}>⭐⭐⭐ Average</option>
                  <option value={2}>⭐⭐ Below Average</option>
                  <option value={1}>⭐ Poor</option>
                </select>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label className="portal-label">Comments (optional)</label>
                <textarea
                  value={feedbackComment}
                  onChange={e => setFeedbackComment(e.target.value)}
                  rows={3}
                  placeholder="Share your experience..."
                  className="portal-textarea"
                  style={{ resize: 'vertical' }}
                />
              </div>
              {feedbackError && <div style={{ color: '#fca5a5', fontSize: 13, marginBottom: 12 }}>{feedbackError}</div>}
              <button type="button" onClick={submitFeedback} disabled={submittingFeedback} className="portal-btn-primary">
                {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
