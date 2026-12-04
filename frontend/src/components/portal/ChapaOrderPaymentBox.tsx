import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../../lib/api'

interface ChapaStatusInfo {
  configured: boolean
  mode: 'SANDBOX' | 'LIVE' | 'UNCONFIGURED'
  webhookConfigured: boolean
  currency: string
  supportedChannels?: string[]
}

interface ChapaTxItem {
  id: string
  txRef: string
  chapaRef?: string | null
  amount: number
  currency: string
  status: string
  checkoutUrl?: string | null
  paymentMethod?: string | null
  environment: string
  failureReason?: string | null
  createdAt: string
  settledAt?: string | null
  payment_transaction?: {
    id: string
    paymentNo: string
    method: string
  } | null
}

interface ChapaOrderPaymentBoxProps {
  order: {
    id: string
    orderNo: string
    status: string
    totalAmount?: number
    customer_receivables?: {
      id: string
      invoiceNo: string
      totalAmount: number
      paidAmount: number
      balance: number
      status: string
    } | null
  }
  onPaymentSettled: () => void
}

export default function ChapaOrderPaymentBox({ order, onPaymentSettled }: ChapaOrderPaymentBoxProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [gateway, setGateway] = useState<ChapaStatusInfo | null>(null)
  const [txs, setTxs] = useState<ChapaTxItem[]>([])
  const [amountInput, setAmountInput] = useState('')
  const [busyInit, setBusyInit] = useState(false)
  const [verifyingRef, setVerifyingRef] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)

  const outstanding = Number(
    (order.customer_receivables?.balance ?? order.totalAmount ?? 0).toFixed(2),
  )
  const isPaid = order.status === 'PAID' || order.customer_receivables?.status === 'PAID' || outstanding <= 0.01
  const isBlocked = order.status === 'CANCELLED' || order.status === 'REJECTED'

  const loadChapaData = useCallback(async () => {
    try {
      const [statusRes, txRes] = await Promise.all([
        api.get('/payments/chapa/status'),
        api.get('/payments/chapa/transactions', { params: { orderId: order.id, limit: 10 } }),
      ])
      setGateway(statusRes.data?.data ?? statusRes.data ?? null)
      const txPayload = txRes.data?.data ?? txRes.data
      setTxs(Array.isArray(txPayload?.transactions) ? txPayload.transactions : [])
    } catch (err) {
      console.error('Failed to load Chapa status:', err)
    }
  }, [order.id])

  useEffect(() => {
    setAmountInput(outstanding > 0 ? String(outstanding) : '')
  }, [outstanding])

  const handleVerify = useCallback(
    async (txRef: string, fromRedirect = false) => {
      setVerifyingRef(txRef)
      if (!fromRedirect) setNotice(null)
      try {
        const res = await api.post(`/payments/chapa/verify/${encodeURIComponent(txRef)}`)
        const data = res.data?.data ?? res.data
        if (data?.settled) {
          setNotice({
            type: 'success',
            text: data.alreadySettled
              ? `Payment ${txRef} is verified and already posted to your invoice.`
              : `Chapa payment confirmed (${data.paymentNo || txRef})! Your balance has been updated in real time.`,
          })
          onPaymentSettled()
        } else {
          setNotice({
            type: 'info',
            text: data?.message || `Transaction ${txRef} status: ${data?.status || 'PENDING'}`,
          })
        }
        await loadChapaData()
      } catch (err: any) {
        setNotice({
          type: 'error',
          text: err?.response?.data?.message || 'Unable to verify Chapa transaction right now.',
        })
      } finally {
        setVerifyingRef(null)
      }
    },
    [loadChapaData, onPaymentSettled],
  )

  useEffect(() => {
    loadChapaData()
  }, [loadChapaData])

  // Auto-verify immediately when Chapa redirects back to ?chapa_tx_ref=...
  useEffect(() => {
    const callbackRef = searchParams.get('chapa_tx_ref')
    if (!callbackRef) return
    handleVerify(callbackRef, true).finally(() => {
      const next = new URLSearchParams(searchParams)
      next.delete('chapa_tx_ref')
      setSearchParams(next, { replace: true })
    })
  }, [searchParams, setSearchParams, handleVerify])

  const handlePayWithChapa = async (e: React.FormEvent) => {
    e.preventDefault()
    setNotice(null)
    const numericAmt = Number(amountInput)
    if (!Number.isFinite(numericAmt) || numericAmt < 1) {
      setNotice({ type: 'error', text: 'Please enter a valid payment amount (min ETB 1).' })
      return
    }
    if (numericAmt > outstanding + 0.01) {
      setNotice({
        type: 'error',
        text: `Amount cannot exceed outstanding balance (ETB ${outstanding.toLocaleString()}).`,
      })
      return
    }

    setBusyInit(true)
    try {
      const res = await api.post('/payments/chapa/initialize', {
        orderId: order.id,
        amount: numericAmt,
        returnUrl: `${window.location.origin}/customer-portal/orders/${order.id}`,
      })
      const payload = res.data?.data ?? res.data
      if (payload?.checkoutUrl) {
        window.location.href = payload.checkoutUrl
        return
      }
      setNotice({ type: 'error', text: 'Chapa checkout URL was not returned.' })
    } catch (err: any) {
      const msg = err?.response?.data?.message
      setNotice({
        type: 'error',
        text: Array.isArray(msg) ? msg.join(', ') : msg || 'Failed to start Chapa checkout.',
      })
    } finally {
      setBusyInit(false)
    }
  }

  if (isBlocked) return null

  const badgeColors = (st: string) => {
    if (st === 'SUCCESS') return { color: '#6ee7b7', bg: 'rgba(16,185,129,0.16)', border: 'rgba(16,185,129,0.4)' }
    if (st === 'FAILED' || st === 'CANCELLED') return { color: '#fca5a5', bg: 'rgba(239,68,68,0.16)', border: 'rgba(239,68,68,0.4)' }
    return { color: '#fbbf24', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.4)' }
  }

  return (
    <div className="portal-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div>
          <h3 className="portal-card-title" style={{ margin: 0 }}>
            ⚡ Instant Online Payment &amp; Real-Time Tracking (Chapa)
          </h3>
          <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginTop: 4 }}>
            Pay securely via Telebirr, CBE Birr, M-Pesa, or card — your invoice updates automatically in Finance.
          </div>
        </div>
        {gateway && (
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: 20,
              background: gateway.configured ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.14)',
              border: `1px solid ${gateway.configured ? 'rgba(16,185,129,0.4)' : 'rgba(245,158,11,0.4)'}`,
              color: gateway.configured ? '#6ee7b7' : '#fbbf24',
            }}
          >
            {gateway.configured ? `Chapa ${gateway.mode}` : 'Chapa Key Not Set'}
          </span>
        )}
      </div>

      {/* Real-time balance summary strip */}
      <div className="portal-subpanel" style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13.5, marginBottom: 14 }}>
        <div><span style={{ color: 'var(--text-2)' }}>Order Total:</span> <strong>ETB {Number(order.totalAmount || 0).toLocaleString()}</strong></div>
        <div><span style={{ color: 'var(--text-2)' }}>Paid:</span> <strong style={{ color: '#6ee7b7' }}>ETB {Number(order.customer_receivables?.paidAmount || 0).toLocaleString()}</strong></div>
        <div><span style={{ color: 'var(--text-2)' }}>Balance Due:</span> <strong style={{ color: isPaid ? '#6ee7b7' : '#fbbf24' }}>ETB {outstanding.toLocaleString()}</strong></div>
        {order.customer_receivables?.invoiceNo && (
          <div><span style={{ color: 'var(--text-2)' }}>Invoice:</span> <strong>{order.customer_receivables.invoiceNo}</strong></div>
        )}
      </div>

      {notice && (
        <div
          role="alert"
          style={{
            marginBottom: 14,
            padding: '10px 14px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            background:
              notice.type === 'success'
                ? 'rgba(16,185,129,0.15)'
                : notice.type === 'error'
                  ? 'rgba(239,68,68,0.15)'
                  : 'rgba(59,130,246,0.15)',
            border: `1px solid ${
              notice.type === 'success'
                ? 'rgba(16,185,129,0.4)'
                : notice.type === 'error'
                  ? 'rgba(239,68,68,0.4)'
                  : 'rgba(59,130,246,0.4)'
            }`,
            color: notice.type === 'success' ? '#6ee7b7' : notice.type === 'error' ? '#fca5a5' : '#93c5fd',
          }}
        >
          {notice.text}
        </div>
      )}

      {isPaid ? (
        <div style={{ color: '#6ee7b7', fontWeight: 700, fontSize: 13.5 }}>
          ✅ This order is paid in full. Thank you!
        </div>
      ) : gateway && !gateway.configured ? (
        <div style={{ fontSize: 13, color: 'var(--text-2)', padding: '10px 12px', borderRadius: 8, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)' }}>
          Chapa checkout will become active once <code style={{ color: '#fbbf24' }}>CHAPA_SECRET_KEY</code> (e.g. free sandbox <code style={{ color: '#fbbf24' }}>CHASECK_TEST-...</code>) is added to the backend environment. Manual bank-transfer receipt submission remains available below after delivery.
        </div>
      ) : (
        <form onSubmit={handlePayWithChapa} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 190, flex: '1 1 200px', maxWidth: 260 }}>
            <label className="portal-label">Amount to Pay Now (ETB)</label>
            <input
              type="number"
              step="0.01"
              min="1"
              max={outstanding}
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="portal-input"
            />
          </div>
          <button
            type="submit"
            disabled={busyInit || !gateway?.configured}
            className="portal-btn-primary"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
          >
            {busyInit ? 'Connecting to Chapa...' : '⚡ Pay Online with Chapa →'}
          </button>
        </form>
      )}

      {/* Chapa real-time transaction log for this order */}
      {txs.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-2)', marginBottom: 8 }}>
            Real-Time Chapa Payment Log
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {txs.map((t) => {
              const b = badgeColors(t.status)
              return (
                <div
                  key={t.id}
                  className="portal-subpanel"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, fontSize: 12.5 }}
                >
                  <div>
                    <strong style={{ color: 'var(--text-1)' }}>{t.txRef}</strong> · ETB {Number(t.amount).toLocaleString()}{' '}
                    <span style={{ color: 'var(--text-2)' }}>({t.environment}{t.paymentMethod ? ` · ${t.paymentMethod}` : ''})</span>
                    {t.payment_transaction?.paymentNo && (
                      <span style={{ color: '#6ee7b7', marginLeft: 8, fontWeight: 700 }}>
                        Posted: {t.payment_transaction.paymentNo}
                      </span>
                    )}
                    {t.failureReason && (
                      <div style={{ color: '#fca5a5', fontSize: 11.5, marginTop: 2 }}>{t.failureReason}</div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {t.status === 'PENDING' && (
                      <>
                        {t.checkoutUrl && (
                          <a href={t.checkoutUrl} className="portal-btn-secondary" style={{ fontSize: 11.5, padding: '4px 10px' }}>
                            Resume Checkout
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleVerify(t.txRef)}
                          disabled={verifyingRef === t.txRef}
                          className="portal-btn-secondary"
                          style={{ fontSize: 11.5, padding: '4px 10px' }}
                        >
                          {verifyingRef === t.txRef ? 'Checking...' : '↻ Verify Status'}
                        </button>
                      </>
                    )}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 16,
                        color: b.color,
                        background: b.bg,
                        border: `1px solid ${b.border}`,
                      }}
                    >
                      {t.status}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

