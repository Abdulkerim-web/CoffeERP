import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
  description: string | null
  portal_price_lists: PriceEntry[]
}

export default function CatalogPage() {
  const navigate = useNavigate()
  const [origins, setOrigins] = useState<Origin[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    portalApi.get('/catalog')
      .then(res => setOrigins(res.data))
      .catch(() => setError('Failed to load catalog.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading catalog...</div>
  if (error) return <div style={{ color: '#dc2626', padding: 24 }}>{error}</div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 24, color: '#1a0a00' }}>☕ Coffee Catalog</h2>
          <p style={{ margin: '4px 0 0', color: '#888', fontSize: 14 }}>Ethiopian specialty coffee — available for order</p>
        </div>
        <button
          onClick={() => navigate('/orders/new')}
          style={{ background: '#6b3a1f', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: 14 }}
        >
          + Place Order
        </button>
      </div>

      {origins.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#aaa' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>☕</div>
          <div>No products available. Contact your Flavor representative.</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
          {origins.map(origin => (
            <div key={origin.id} style={{ background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', border: '1px solid #f0ebe4' }}>
              <div style={{ background: 'linear-gradient(135deg, #6b3a1f, #3d1a00)', padding: '20px 24px', color: '#fff' }}>
                <h3 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>{origin.displayName}</h3>
                <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.8 }}>📍 {origin.region}</p>
              </div>
              <div style={{ padding: 20 }}>
                {origin.description && (
                  <p style={{ margin: '0 0 16px', fontSize: 13, color: '#666', lineHeight: 1.5 }}>{origin.description}</p>
                )}

                {origin.portal_price_lists.length === 0 ? (
                  <div style={{ color: '#aaa', fontSize: 13, fontStyle: 'italic' }}>Pricing not yet configured. Contact your representative.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #f0ebe4' }}>
                        <th style={{ textAlign: 'left', padding: '6px 0', color: '#888', fontWeight: 600 }}>Product</th>
                        <th style={{ textAlign: 'right', padding: '6px 0', color: '#888', fontWeight: 600 }}>ETB / kg</th>
                      </tr>
                    </thead>
                    <tbody>
                      {origin.portal_price_lists.map(p => (
                        <tr key={p.id} style={{ borderBottom: '1px solid #faf8f5' }}>
                          <td style={{ padding: '8px 0', color: '#444' }}>
                            {p.productCategory === 'RAW' ? '🌱 Green (Raw)' : (
                              `🔥 ${p.roastLevel?.replace('_', ' ')} ${p.productForm === 'GROUND' ? '· Ground' : '· Whole Bean'}${p.packagingTier ? ` · ${p.packagingTier}` : ''}`
                            )}
                          </td>
                          <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 700, color: '#6b3a1f' }}>
                            {p.pricePerKg.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {origin.portal_price_lists.length > 0 && (
                  <button
                    onClick={() => navigate('/orders/new', { state: { originId: origin.id } })}
                    style={{ marginTop: 16, width: '100%', background: '#fdf0e0', color: '#6b3a1f', border: '1px solid #e8d5b8', padding: '8px', borderRadius: 6, fontWeight: 600, cursor: 'pointer', fontSize: 13 }}
                  >
                    Order {origin.displayName} →
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
