import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import portalApi from '../lib/api'

interface PriceEntry {
  id: string
  productCategory: string
  roastLevel: string | null
  productForm: string | null
  packagingTier: string | null
  pricePerKg: number
}

interface Origin {
  id: string
  name: string
  displayName: string
  region: string
  portal_price_lists: PriceEntry[]
}

interface OrderLine {
  originId: string
  productCategory: string
  roastLevel: string | undefined
  productForm: string | undefined
  packagingTier: string | undefined
  quantityKg: number
  pricePerKg: number
}

export default function PlaceOrderPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const preselectedOriginId = (location.state as any)?.originId

  const [origins, setOrigins] = useState<Origin[]>([])
  const [lines, setLines] = useState<OrderLine[]>([])
  const [fulfillmentType, setFulfillmentType] = useState('DELIVERY')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [instructions, setInstructions] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    portalApi.get('/catalog').then(res => {
      setOrigins(res.data)
      if (preselectedOriginId) {
        const origin = res.data.find((o: Origin) => o.id === preselectedOriginId)
        if (origin && origin.portal_price_lists.length > 0) {
          const price = origin.portal_price_lists[0]
          addLine(preselectedOriginId, price, res.data)
        }
      }
    }).finally(() => setLoading(false))
  }, [])

  const addLine = (originId: string, price: PriceEntry, origs: Origin[]) => {
    setLines(prev => [...prev, {
      originId,
      productCategory: price.productCategory,
      roastLevel: price.roastLevel ?? undefined,
      productForm: price.productForm ?? undefined,
      packagingTier: price.packagingTier ?? undefined,
      quantityKg: 10,
      pricePerKg: price.pricePerKg,
    }])
  }

  const addNewLine = () => {
    if (origins.length === 0) return
    const origin = origins[0]
    if (origin.portal_price_lists.length === 0) return
    const price = origin.portal_price_lists[0]
    addLine(origin.id, price, origins)
  }

  const removeLine = (idx: number) => {
    setLines(prev => prev.filter((_, i) => i !== idx))
  }

  const updateLine = (idx: number, field: keyof OrderLine, value: any) => {
    setLines(prev => prev.map((l, i) => {
      if (i !== idx) return l
      const updated = { ...l, [field]: value }
      if (field === 'originId' || field === 'productCategory' || field === 'roastLevel' || field === 'productForm' || field === 'packagingTier') {
        const origin = origins.find(o => o.id === (field === 'originId' ? value : updated.originId))
        if (origin) {
          const price = origin.portal_price_lists.find(p =>
            p.productCategory === updated.productCategory &&
            (p.roastLevel ?? undefined) === updated.roastLevel &&
            (p.productForm ?? undefined) === updated.productForm &&
            (p.packagingTier ?? undefined) === updated.packagingTier
          )
          if (price) updated.pricePerKg = price.pricePerKg
        }
      }
      return updated
    }))
  }

  const totalAmount = lines.reduce((sum, l) => sum + l.quantityKg * l.pricePerKg, 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (lines.length === 0) { setError('Add at least one item.'); return }
    setSubmitting(true)
    setError('')
    try {
      const payload = {
        lines: lines.map(l => ({
          originId: l.originId,
          productCategory: l.productCategory,
          roastLevel: l.roastLevel,
          productForm: l.productForm,
          packagingTier: l.packagingTier,
          quantityKg: l.quantityKg,
        })),
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
        customerInstructions: instructions || undefined,
      }
      const res = await portalApi.post('/orders', payload)
      navigate(`/orders/${res.data.id}`)
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Failed to place order.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading catalog...</div>

  return (
    <div>
      <button onClick={() => navigate('/catalog')} style={{ background: 'none', border: 'none', color: '#6b3a1f', cursor: 'pointer', fontSize: 14, fontWeight: 600, marginBottom: 16, padding: 0 }}>
        ← Back to Catalog
      </button>
      <h2 style={{ margin: '0 0 24px', fontSize: 24, color: '#1a0a00' }}>Place Order</h2>

      <form onSubmit={handleSubmit}>
        {/* Order Lines */}
        <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>Order Items</h3>

          {lines.map((line, idx) => {
            const origin = origins.find(o => o.id === line.originId)
            const prices = origin?.portal_price_lists ?? []
            return (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px 100px auto', gap: 12, alignItems: 'center', marginBottom: 12, padding: '12px 16px', background: '#faf8f5', borderRadius: 8 }}>
                <div>
                  <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 4 }}>Origin</label>
                  <select value={line.originId} onChange={e => updateLine(idx, 'originId', e.target.value)}
                    style={{ width: '100%', padding: '7px 10px', border: '1px solid #ddd', borderRadius: 6, fontSize: 13 }}>
                    {origins.map(o => <option key={o.id} value={o.id}>{o.displayName}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 4 }}>Product</label>
                  <select value={JSON.stringify({ pc: line.productCategory, rl: line.roastLevel, pf: line.productForm, pt: line.packagingTier })}
                    onChange={e => {
                      const v = JSON.parse(e.target.value)
                      updateLine(idx, 'productCategory', v.pc)
                      updateLine(idx, 'roastLevel', v.rl)
                      updateLine(idx, 'productForm', v.pf)
                      updateLine(idx, 'packagingTier', v.pt)
                    }}
                    style={{ width: '100%', padding: '7px 10px', border: '1px solid #ddd', borderRadius: 6, fontSize: 13 }}>
                    {prices.map(p => (
                      <option key={p.id} value={JSON.stringify({ pc: p.productCategory, rl: p.roastLevel, pf: p.productForm, pt: p.packagingTier })}>
                        {p.productCategory === 'RAW' ? 'Green (Raw)' : `${p.roastLevel?.replace('_',' ')} ${p.productForm === 'GROUND' ? 'Ground' : 'Whole Bean'}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 4 }}>Qty (kg)</label>
                  <input type="number" min={1} value={line.quantityKg}
                    onChange={e => updateLine(idx, 'quantityKg', Number(e.target.value))}
                    style={{ width: '100%', padding: '7px 10px', border: '1px solid #ddd', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }} />
                </div>
                <div style={{ textAlign: 'right' }}>
                  <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 4 }}>Subtotal</label>
                  <span style={{ fontWeight: 700, color: '#6b3a1f' }}>ETB {(line.quantityKg * line.pricePerKg).toLocaleString()}</span>
                </div>
                <button type="button" onClick={() => removeLine(idx)}
                  style={{ background: '#fee2e2', border: 'none', color: '#dc2626', borderRadius: 6, padding: '6px 10px', cursor: 'pointer', fontSize: 16 }}>✕</button>
              </div>
            )
          })}

          <button type="button" onClick={addNewLine}
            style={{ background: 'none', border: '1px dashed #ccc', color: '#6b3a1f', padding: '10px 20px', borderRadius: 8, cursor: 'pointer', fontSize: 14, width: '100%', marginTop: 8 }}>
            + Add Item
          </button>
        </div>

        {/* Fulfillment */}
        <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>Fulfillment</h3>
          <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
            {['DELIVERY', 'PICKUP'].map(type => (
              <label key={type} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '10px 16px', border: `2px solid ${fulfillmentType === type ? '#6b3a1f' : '#ddd'}`, borderRadius: 8, background: fulfillmentType === type ? '#fdf0e0' : '#fff' }}>
                <input type="radio" value={type} checked={fulfillmentType === type} onChange={() => setFulfillmentType(type)} style={{ accentColor: '#6b3a1f' }} />
                {type === 'DELIVERY' ? '🚚 Delivery' : '🏪 Pickup'}
              </label>
            ))}
          </div>
          {fulfillmentType === 'DELIVERY' && (
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6 }}>Delivery Address</label>
              <input value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} required
                placeholder="Full delivery address..."
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, boxSizing: 'border-box' }} />
            </div>
          )}
          <div style={{ marginTop: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6 }}>Special Instructions (optional)</label>
            <textarea value={instructions} onChange={e => setInstructions(e.target.value)} rows={2}
              placeholder="Any special instructions..."
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, boxSizing: 'border-box', resize: 'vertical' }} />
          </div>
        </div>

        {/* Summary */}
        <div style={{ background: '#1a0a00', color: '#fff', borderRadius: 12, padding: '20px 24px', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>Order Total</div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>ETB {totalAmount.toLocaleString()}</div>
          </div>
          <div style={{ fontSize: 13, opacity: 0.7 }}>+ VAT as applicable</div>
        </div>

        {error && <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '12px 16px', color: '#dc2626', fontSize: 13, marginBottom: 16 }}>{error}</div>}

        <button type="submit" disabled={submitting || lines.length === 0}
          style={{ background: lines.length === 0 ? '#ccc' : '#6b3a1f', color: '#fff', border: 'none', padding: '14px 32px', borderRadius: 8, fontWeight: 700, cursor: lines.length === 0 ? 'not-allowed' : 'pointer', fontSize: 16, width: '100%' }}>
          {submitting ? 'Placing Order...' : '📦 Place Order'}
        </button>
      </form>
    </div>
  )
}
