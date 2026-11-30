import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import portalApi from '../lib/api'

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [feedbackRating, setFeedbackRating] = useState(5)
  const [feedbackComment, setFeedbackComment] = useState('')
  const [submittingFeedback, setSubmittingFeedback] = useState(false)
  const [feedbackError, setFeedbackError] = useState('')

  useEffect(() => {
    portalApi.get(`/orders/${id}`).then(res => setOrder(res.data)).finally(() => setLoading(false))
  }, [id])

  const submitFeedback = async () => {
    setSubmittingFeedback(true)
    setFeedbackError('')
    try {
      await portalApi.post(`/orders/${id}/feedback`, { rating: feedbackRating, comment: feedbackComment })
      const res = await portalApi.get(`/orders/${id}`)
      setOrder(res.data)
    } catch (err: any) {
      setFeedbackError(err.response?.data?.message ?? 'Failed to submit feedback.')
    } finally {
      setSubmittingFeedback(false)
    }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading order...</div>
  if (!order) return <div style={{ padding: 24, color: '#dc2626' }}>Order not found.</div>

  return (
    <div>
      <button onClick={() => navigate('/orders')} style={{ background: 'none', border: 'none', color: '#6b3a1f', cursor: 'pointer', fontSize: 14, fontWeight: 600, marginBottom: 16, padding: 0 }}>
        ← Back to Orders
      </button>

      <div style={{ background: '#fff', borderRadius: 12, padding: 28, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, color: '#1a0a00' }}>{order.orderNo}</h2>
            <p style={{ margin: '4px 0 0', color: '#888', fontSize: 13 }}>Placed {new Date(order.createdAt).toLocaleString()}</p>
          </div>
          <div>
            <span style={{ background: '#fdf0e0', color: '#6b3a1f', borderRadius: 8, padding: '6px 14px', fontWeight: 600, fontSize: 14 }}>
              {order.status?.replace(/_/g, ' ')}
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>Fulfillment</div>
            <div style={{ fontWeight: 600 }}>{order.fulfillmentType === 'PICKUP' ? '🏪 Pickup' : '🚚 Delivery'}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>Total Amount</div>
            <div style={{ fontWeight: 700, fontSize: 20, color: '#6b3a1f' }}>ETB {order.totalAmount?.toLocaleString()}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>Payment Terms</div>
            <div style={{ fontWeight: 600 }}>{order.paymentTerms}</div>
          </div>
        </div>

        {order.deliveryAddress && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>Delivery Address</div>
            <div>{order.deliveryAddress}</div>
          </div>
        )}

        {order.customerInstructions && (
          <div style={{ background: '#f8f5f0', borderRadius: 8, padding: '12px 16px', fontSize: 13 }}>
            <strong>Notes:</strong> {order.customerInstructions}
          </div>
        )}
      </div>

      {/* Line Items */}
      <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 20 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>Order Items</h3>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #f0ebe4' }}>
              <th style={{ textAlign: 'left', padding: '8px 0', color: '#888', fontWeight: 600 }}>Origin</th>
              <th style={{ textAlign: 'left', padding: '8px 0', color: '#888', fontWeight: 600 }}>Product</th>
              <th style={{ textAlign: 'right', padding: '8px 0', color: '#888', fontWeight: 600 }}>Qty (kg)</th>
              <th style={{ textAlign: 'right', padding: '8px 0', color: '#888', fontWeight: 600 }}>Unit Price</th>
              <th style={{ textAlign: 'right', padding: '8px 0', color: '#888', fontWeight: 600 }}>Line Total</th>
            </tr>
          </thead>
          <tbody>
            {order.order_line_items?.map((line: any) => (
              <tr key={line.id} style={{ borderBottom: '1px solid #faf8f5' }}>
                <td style={{ padding: '10px 0' }}>
                  {line.coffee_origins?.portalDisplayName ?? line.coffee_origins?.name ?? line.originId}
                </td>
                <td style={{ padding: '10px 0', color: '#666' }}>
                  {line.roastLevel?.replace('_', ' ')} {line.productForm?.replace('_', ' ')}
                </td>
                <td style={{ padding: '10px 0', textAlign: 'right' }}>{line.weightKg ?? line.quantity}</td>
                <td style={{ padding: '10px 0', textAlign: 'right' }}>ETB {line.unitPrice?.toLocaleString()}</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 600 }}>ETB {line.lineTotal?.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Delivery Status */}
      {order.delivery_records && (
        <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>🚚 Delivery Status</h3>
          <div><strong>Status:</strong> {order.delivery_records.status?.replace(/_/g, ' ')}</div>
          {order.delivery_records.scheduledDate && (
            <div style={{ marginTop: 8 }}><strong>Scheduled:</strong> {new Date(order.delivery_records.scheduledDate).toLocaleDateString()}</div>
          )}
          {order.delivery_records.deliveredAt && (
            <div style={{ marginTop: 8 }}><strong>Delivered:</strong> {new Date(order.delivery_records.deliveredAt).toLocaleString()}</div>
          )}
        </div>
      )}

      {/* Feedback */}
      {order.status === 'FULFILLED' && (
        <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          {order.order_feedback ? (
            <div>
              <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>⭐ Your Feedback</h3>
              <div>Rating: {'⭐'.repeat(order.order_feedback.rating)}</div>
              {order.order_feedback.comment && <div style={{ marginTop: 8, color: '#666' }}>{order.order_feedback.comment}</div>}
            </div>
          ) : (
            <div>
              <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>⭐ Leave Feedback</h3>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6, color: '#444' }}>Rating</label>
                <select value={feedbackRating} onChange={e => setFeedbackRating(Number(e.target.value))}
                  style={{ padding: '8px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14 }}>
                  <option value={5}>⭐⭐⭐⭐⭐ Excellent</option>
                  <option value={4}>⭐⭐⭐⭐ Good</option>
                  <option value={3}>⭐⭐⭐ Average</option>
                  <option value={2}>⭐⭐ Below Average</option>
                  <option value={1}>⭐ Poor</option>
                </select>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6, color: '#444' }}>Comments (optional)</label>
                <textarea value={feedbackComment} onChange={e => setFeedbackComment(e.target.value)} rows={3}
                  placeholder="Share your experience..."
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, boxSizing: 'border-box', resize: 'vertical' }}
                />
              </div>
              {feedbackError && <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 12 }}>{feedbackError}</div>}
              <button onClick={submitFeedback} disabled={submittingFeedback}
                style={{ background: '#6b3a1f', color: '#fff', border: 'none', padding: '10px 24px', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>
                {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
