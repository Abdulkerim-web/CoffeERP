import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import NoCoffeeAvailableState from '../../components/NoCoffeeAvailableState'

interface PriceEntry {
  id: string
  productCategory: string
  roastLevel: string | null
  productForm: string | null
  packagingTier: string | null
  pricePerKg: number
  available?: boolean
  fulfillmentMode?: 'IN_STOCK' | 'PRODUCTION_REQUIRED'
  urgentEligibleMaxKg?: number
}

interface Origin {
  id: string
  name: string
  displayName: string
  region: string
  description: string | null
  portal_price_lists: PriceEntry[]
}

export default function CustomerCatalogPage() {
  const navigate = useNavigate()
  const [origins, setOrigins] = useState<Origin[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'RAW' | 'ROASTED'>('ALL')
  const [search, setSearch] = useState('')

  async function fetchCatalog(isRefresh = false) {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const res = await api.get('/portal/catalog')
      const data = res.data?.data ?? res.data
      setOrigins(Array.isArray(data) ? data : [])
    } catch {
      setError('Failed to load catalog. Please refresh.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchCatalog(false)
  }, [])

  const filteredOrigins = useMemo(() => {
    return origins
      .filter(o => o.portal_price_lists && o.portal_price_lists.length > 0)
      .filter(o => !search || `${o.displayName} ${o.region || ''}`.toLowerCase().includes(search.toLowerCase()))
      .map(o => ({
        ...o,
        portal_price_lists: o.portal_price_lists.filter(
          p => categoryFilter === 'ALL' || p.productCategory === categoryFilter,
        ),
      }))
      .filter(o => o.portal_price_lists.length > 0)
  }, [origins, categoryFilter, search])

  if (loading) {
    return (
      <div className="portal-card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-2)' }}>
        Loading available coffees...
      </div>
    )
  }
  if (error) {
    return (
      <div style={{ padding: 18, borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5' }}>
        {error}
      </div>
    )
  }

  return (
    <div className="portal-page">
      <div className="portal-header">
        <div>
          <h2>☕ Coffee Catalog</h2>
          <p>Available Ethiopian specialty coffee selections &amp; current commercial pricing</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => fetchCatalog(true)}
            disabled={refreshing}
            className="portal-btn-secondary"
          >
            {refreshing ? 'Refreshing...' : '↻ Refresh Availability'}
          </button>
          {origins.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/customer-portal/orders/new')}
              className="portal-btn-primary"
            >
              + Place Order
            </button>
          )}
        </div>
      </div>

      {origins.length === 0 ? (
        <NoCoffeeAvailableState onRefresh={() => fetchCatalog(true)} refreshing={refreshing} />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search origin or region..."
              className="portal-input"
              style={{ width: 'min(100%, 260px)' }}
            />
            {(['ALL', 'ROASTED', 'RAW'] as const).map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: categoryFilter === cat ? '1px solid #d4955a' : '1px solid var(--border2)',
                  background: categoryFilter === cat ? 'linear-gradient(135deg, #c87f3d, #8b4c24)' : 'var(--bg-card)',
                  color: categoryFilter === cat ? '#fff' : 'var(--text-1)',
                  fontWeight: 600,
                  fontSize: 12.5,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {cat === 'ALL' ? 'All Products' : cat === 'ROASTED' ? '🔥 Roasted Coffee' : '🌱 Green Coffee (Raw)'}
              </button>
            ))}
          </div>

          {filteredOrigins.length === 0 ? (
            <div className="portal-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-2)' }}>
              <div style={{ fontSize: 38, marginBottom: 12 }}>☕</div>
              <div>No available coffee selections match your current filter.</div>
            </div>
          ) : (
            <div className="portal-catalog-grid">
              {filteredOrigins.map(origin => (
                <div key={origin.id} className="portal-card-tight" style={{ display: 'flex', flexDirection: 'column' }}>
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #6b3a1f, #3d1a00)',
                      padding: '18px 20px',
                      color: '#fff',
                      borderTopLeftRadius: 13,
                      borderTopRightRadius: 13,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff', lineHeight: 1.25 }}>
                          {origin.displayName}
                        </h3>
                        <p style={{ margin: '4px 0 0', fontSize: 13, color: '#f3dec9' }}>
                          📍 {origin.region || 'Ethiopia'}
                        </p>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          background: 'rgba(16,185,129,0.24)',
                          color: '#d1fae5',
                          border: '1px solid rgba(16,185,129,0.4)',
                          padding: '3px 9px',
                          borderRadius: 99,
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ✓ Available
                      </span>
                    </div>
                  </div>
                  <div style={{ padding: 18, flex: 1 }}>
                    {origin.description && (
                      <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-2)', lineHeight: 1.5 }}>
                        {origin.description}
                      </p>
                    )}
                    <div className="portal-table-wrap">
                      <table className="portal-table" style={{ fontSize: 13 }}>
                        <thead>
                          <tr>
                            <th style={{ padding: '8px 6px' }}>Configuration</th>
                            <th style={{ padding: '8px 6px', textAlign: 'right' }}>ETB / kg</th>
                            <th style={{ padding: '8px 6px', textAlign: 'right' }}></th>
                          </tr>
                        </thead>
                        <tbody>
                          {origin.portal_price_lists.map(p => (
                            <tr key={p.id}>
                              <td style={{ padding: '10px 6px', color: 'var(--text-1)', fontWeight: 600 }}>
                                <div style={{ lineHeight: 1.4 }}>
                                  {p.productCategory === 'RAW'
                                    ? '🌱 Green (Raw)'
                                    : `🔥 ${p.roastLevel?.replace('_', ' ')} · ${p.productForm === 'GROUND' ? 'Ground' : 'Whole Bean'}${p.packagingTier ? ` · ${p.packagingTier}` : ''}`}
                                </div>
                                {p.productCategory === 'ROASTED' && (
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      marginTop: 4,
                                      fontSize: 10.5,
                                      fontWeight: 700,
                                      padding: '2px 8px',
                                      borderRadius: 99,
                                      background: p.fulfillmentMode === 'IN_STOCK' ? 'rgba(16,185,129,0.18)' : 'rgba(245,158,11,0.16)',
                                      color: p.fulfillmentMode === 'IN_STOCK' ? '#6ee7b7' : '#fbbf24',
                                    }}
                                  >
                                    {p.fulfillmentMode === 'IN_STOCK' ? '✓ In Stock' : '🔥 Freshly Roasted on Order'}
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: '10px 6px', textAlign: 'right', fontWeight: 800, color: 'var(--portal-accent)', whiteSpace: 'nowrap' }}>
                                {p.pricePerKg.toLocaleString()}
                              </td>
                              <td style={{ padding: '10px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate('/customer-portal/orders/new', {
                                      state: {
                                        originId: origin.id,
                                        productCategory: p.productCategory,
                                        roastLevel: p.roastLevel,
                                        productForm: p.productForm,
                                        packagingTier: p.packagingTier,
                                      },
                                    })
                                  }
                                  style={{
                                    background: 'linear-gradient(135deg, #c87f3d, #8b4c24)',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: 6,
                                    padding: '6px 12px',
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Order →
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
