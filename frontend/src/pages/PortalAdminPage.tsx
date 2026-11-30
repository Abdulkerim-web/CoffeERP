import React, { useState, useEffect, useMemo } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn } from '../components/Modal';

const thStyle: React.CSSProperties = {
  padding: '0.75rem 1rem',
  textAlign: 'left',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.85rem 1rem',
  fontSize: '0.83rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

const ROAST_LEVELS = ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'];
const PRODUCT_FORMS = ['WHOLE_BEAN', 'GROUND'];
const PACKAGING_TIERS = ['BRANDED', 'TRANSPARENT'];

export default function PortalAdminPage() {
  const [activeTab, setActiveTab] = useState<'prices' | 'coverage' | 'origins'>('prices');

  // ─── Origins & Coverage state ─────────────────────────────────────────────
  const [origins, setOrigins] = useState<any[]>([]);
  const [coverage, setCoverage] = useState<any[]>([]);
  const [loadingOrigins, setLoadingOrigins] = useState(true);
  const [originSaving, setOriginSaving] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState<{ id: string; value: string } | null>(null);
  const [expandedOrigin, setExpandedOrigin] = useState<string | null>(null);

  // ─── Price list state ─────────────────────────────────────────────────────
  const [prices, setPrices] = useState<any[]>([]);
  const [loadingPrices, setLoadingPrices] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterOriginId, setFilterOriginId] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterRoast, setFilterRoast] = useState('ALL');
  const [filterForm, setFilterForm] = useState('ALL');
  const [filterPackaging, setFilterPackaging] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Create modal
  const [openAddPrice, setOpenAddPrice] = useState(false);
  const [priceSaving, setPriceSaving] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const initPriceForm = {
    originId: '',
    productCategory: 'RAW',
    roastLevel: 'MEDIUM',
    productForm: 'WHOLE_BEAN',
    packagingTier: 'BRANDED',
    pricePerKg: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    isActive: true,
  };
  const [priceForm, setPriceForm] = useState(initPriceForm);

  // Edit modal
  const [editingPrice, setEditingPrice] = useState<any | null>(null);
  const [editPriceValue, setEditPriceValue] = useState('');
  const [editPriceActive, setEditPriceActive] = useState(true);
  const [editEffectiveFrom, setEditEffectiveFrom] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    await Promise.all([loadOrigins(), loadPrices(), loadCoverage()]);
  }

  async function loadOrigins() {
    setLoadingOrigins(true);
    try {
      const res = await api.get('/portal-admin/origins');
      setOrigins(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setOrigins([]);
    } finally {
      setLoadingOrigins(false);
    }
  }

  async function loadPrices() {
    setLoadingPrices(true);
    try {
      const res = await api.get('/portal-admin/prices');
      setPrices(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setPrices([]);
    } finally {
      setLoadingPrices(false);
    }
  }

  async function loadCoverage() {
    try {
      const res = await api.get('/portal-admin/coverage');
      setCoverage(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setCoverage([]);
    }
  }

  async function toggleVisibility(originId: string, current: boolean) {
    setOriginSaving(originId);
    try {
      await api.patch(`/portal-admin/origins/${originId}/visibility`, { isPortalVisible: !current });
      setOrigins((prev) => prev.map((o) => (o.id === originId ? { ...o, isPortalVisible: !current } : o)));
      await loadCoverage();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to update visibility');
    } finally {
      setOriginSaving(null);
    }
  }

  async function saveDisplayName(originId: string, name: string) {
    setOriginSaving(originId);
    try {
      await api.patch(`/portal-admin/origins/${originId}/display-name`, { portalDisplayName: name });
      setOrigins((prev) => prev.map((o) => (o.id === originId ? { ...o, portalDisplayName: name } : o)));
      setEditDisplayName(null);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to update display name');
    } finally {
      setOriginSaving(null);
    }
  }

  async function submitAddPrice(e: React.FormEvent) {
    e.preventDefault();
    setPriceSaving(true);
    setPriceError(null);
    try {
      const payload: any = {
        originId: priceForm.originId,
        productCategory: priceForm.productCategory,
        pricePerKg: parseFloat(priceForm.pricePerKg),
        isActive: priceForm.isActive,
        effectiveFrom: priceForm.effectiveFrom ? new Date(priceForm.effectiveFrom).toISOString() : undefined,
      };
      if (priceForm.productCategory === 'ROASTED') {
        payload.roastLevel = priceForm.roastLevel;
        payload.productForm = priceForm.productForm;
        payload.packagingTier = priceForm.packagingTier;
      }
      await api.post('/portal-admin/prices', payload);
      setOpenAddPrice(false);
      setPriceForm(initPriceForm);
      await Promise.all([loadPrices(), loadCoverage()]);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setPriceError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to create price');
    } finally {
      setPriceSaving(false);
    }
  }

  function startEditPrice(p: any) {
    setEditingPrice(p);
    setEditPriceValue(String(p.pricePerKg));
    setEditPriceActive(Boolean(p.isActive));
    setEditEffectiveFrom(p.effectiveFrom ? new Date(p.effectiveFrom).toISOString().slice(0, 10) : '');
    setEditError(null);
  }

  async function submitEditPrice(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPrice) return;
    setPriceSaving(true);
    setEditError(null);
    try {
      await api.patch(`/portal-admin/prices/${editingPrice.id}`, {
        pricePerKg: parseFloat(editPriceValue),
        isActive: editPriceActive,
        effectiveFrom: editEffectiveFrom ? new Date(editEffectiveFrom).toISOString() : undefined,
      });
      setEditingPrice(null);
      await Promise.all([loadPrices(), loadCoverage()]);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setEditError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to update price');
    } finally {
      setPriceSaving(false);
    }
  }

  async function togglePriceActive(p: any) {
    try {
      await api.patch(`/portal-admin/prices/${p.id}`, { isActive: !p.isActive });
      await Promise.all([loadPrices(), loadCoverage()]);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to update price status');
    }
  }

  function openQuickPrice(originId: string, category: 'RAW' | 'ROASTED', roast?: string, form?: string, tier?: string) {
    setPriceForm({
      originId,
      productCategory: category,
      roastLevel: roast ?? 'MEDIUM',
      productForm: form ?? 'WHOLE_BEAN',
      packagingTier: tier ?? 'BRANDED',
      pricePerKg: '',
      effectiveFrom: new Date().toISOString().slice(0, 10),
      isActive: true,
    });
    setPriceError(null);
    setOpenAddPrice(true);
  }

  const pf = (k: string, v: any) => setPriceForm((p) => ({ ...p, [k]: v }));

  const filteredPrices = useMemo(() => {
    return prices.filter((p) => {
      if (filterOriginId !== 'ALL' && p.originId !== filterOriginId) return false;
      if (filterCategory !== 'ALL' && p.productCategory !== filterCategory) return false;
      if (filterRoast !== 'ALL' && (p.roastLevel ?? '') !== filterRoast) return false;
      if (filterForm !== 'ALL' && (p.productForm ?? '') !== filterForm) return false;
      if (filterPackaging !== 'ALL' && (p.packagingTier ?? '') !== filterPackaging) return false;
      if (filterStatus === 'ACTIVE' && !p.isActive) return false;
      if (filterStatus === 'INACTIVE' && p.isActive) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const originName = (p.coffee_origins?.portalDisplayName ?? p.coffee_origins?.name ?? '').toLowerCase();
        const region = (p.coffee_origins?.region ?? '').toLowerCase();
        if (!originName.includes(q) && !region.includes(q)) return false;
      }
      return true;
    });
  }, [prices, filterOriginId, filterCategory, filterRoast, filterForm, filterPackaging, filterStatus, searchTerm]);

  const visibleOrigins = origins.filter((o) => o.isPortalVisible).length;
  const activePrices = prices.filter((p) => p.isActive).length;
  const pricedOrigins = new Set(prices.filter((p) => p.isActive).map((p) => p.originId)).size;
  const totalMissingConfigs = coverage.reduce(
    (sum, c) => sum + (c.hasRawPrice ? 0 : 1) + (c.missingRoasted?.length ?? 0),
    0,
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 1360, margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 28 }}>💰</span>
          <div>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Coffee Pricing Management
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
              Centralized pricing source of truth for Customer Portal, Sales Orders, and Finance
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            setPriceForm(initPriceForm);
            setPriceError(null);
            setOpenAddPrice(true);
          }}
          style={{
            padding: '10px 20px',
            background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
            border: 'none',
            borderRadius: 8,
            color: '#fff',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          + Add Price Configuration
        </button>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        <div className="card" style={{ padding: '1.1rem', borderTop: '4px solid #6366f1' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Active Prices</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#6366f1', marginTop: 6 }}>{activePrices}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>across {pricedOrigins} origins</div>
        </div>
        <div className="card" style={{ padding: '1.1rem', borderTop: '4px solid #10b981' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Portal-Visible Origins</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#10b981', marginTop: 6 }}>{visibleOrigins}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>of {origins.length} active origins</div>
        </div>
        <div className="card" style={{ padding: '1.1rem', borderTop: '4px solid #f59e0b' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Missing Configurations</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#f59e0b', marginTop: 6 }}>{totalMissingConfigs}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>unpriced origin combinations</div>
        </div>
        <div className="card" style={{ padding: '1.1rem', borderTop: '4px solid #8b5cf6' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Price Records</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#a78bfa', marginTop: 6 }}>{prices.length}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>active & inactive</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
        {([
          { id: 'prices', label: '💰 Price Configurations' },
          { id: 'coverage', label: '🧩 Coverage & Missing Prices' },
          { id: 'origins', label: '☕ Portal Catalog Visibility' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 20px',
              background: activeTab === tab.id ? 'rgba(99,102,241,0.12)' : 'transparent',
              border: 'none',
              borderBottom: activeTab === tab.id ? '2px solid #6366f1' : '2px solid transparent',
              color: activeTab === tab.id ? '#818cf8' : 'var(--text-muted)',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              borderRadius: '6px 6px 0 0',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── Tab 1: Price Configurations ─────────────────────────────────── */}
      {activeTab === 'prices' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Filter Bar */}
          <div className="card" style={{ padding: '1rem', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              className="modal-input"
              placeholder="🔍 Search origin or region..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ flex: '1 1 200px', minWidth: 180, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
            />
            <select className="modal-input modal-select" value={filterOriginId} onChange={(e) => setFilterOriginId(e.target.value)} style={filterSelectStyle}>
              <option value="ALL">All Origins</option>
              {origins.map((o) => <option key={o.id} value={o.id}>{o.portalDisplayName ?? o.name}</option>)}
            </select>
            <select className="modal-input modal-select" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} style={filterSelectStyle}>
              <option value="ALL">All Categories</option>
              <option value="RAW">RAW (Green)</option>
              <option value="ROASTED">ROASTED</option>
            </select>
            <select className="modal-input modal-select" value={filterRoast} onChange={(e) => setFilterRoast(e.target.value)} style={filterSelectStyle}>
              <option value="ALL">All Roasts</option>
              {ROAST_LEVELS.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
            </select>
            <select className="modal-input modal-select" value={filterForm} onChange={(e) => setFilterForm(e.target.value)} style={filterSelectStyle}>
              <option value="ALL">All Forms</option>
              {PRODUCT_FORMS.map((f) => <option key={f} value={f}>{f.replace('_', ' ')}</option>)}
            </select>
            <select className="modal-input modal-select" value={filterPackaging} onChange={(e) => setFilterPackaging(e.target.value)} style={filterSelectStyle}>
              <option value="ALL">All Packaging</option>
              {PACKAGING_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className="modal-input modal-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={filterSelectStyle}>
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>

          {/* Price Table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              {loadingPrices ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>⏳ Loading prices...</div>
              ) : filteredPrices.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No matching price configurations found.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Origin</th>
                      <th style={thStyle}>Category</th>
                      <th style={thStyle}>Roast Level</th>
                      <th style={thStyle}>Form</th>
                      <th style={thStyle}>Packaging</th>
                      <th style={thStyle}>Price / kg (ETB)</th>
                      <th style={thStyle}>Effective</th>
                      <th style={thStyle}>Status</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPrices.map((p) => (
                      <tr key={p.id} style={{ opacity: p.isActive ? 1 : 0.55 }}>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {p.coffee_origins?.portalDisplayName ?? p.coffee_origins?.name ?? '—'}
                          {p.coffee_origins?.region && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>{p.coffee_origins.region}</div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: 6,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: p.productCategory === 'ROASTED' ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)',
                            color: p.productCategory === 'ROASTED' ? '#f59e0b' : '#10b981',
                          }}>
                            {p.productCategory === 'RAW' ? 'GREEN (RAW)' : 'ROASTED'}
                          </span>
                        </td>
                        <td style={tdStyle}>{p.roastLevel ? p.roastLevel.replace('_', ' ') : '—'}</td>
                        <td style={tdStyle}>{p.productForm ? p.productForm.replace('_', ' ') : '—'}</td>
                        <td style={tdStyle}>{p.packagingTier ?? '—'}</td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#f59e0b', fontSize: '0.92rem' }}>
                          ETB {Number(p.pricePerKg).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.76rem' }}>
                          {p.effectiveFrom ? new Date(p.effectiveFrom).toLocaleDateString() : '—'}
                        </td>
                        <td style={tdStyle}>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: 20,
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            background: p.isActive ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.12)',
                            color: p.isActive ? '#10b981' : '#ef4444',
                          }}>
                            {p.isActive ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => startEditPrice(p)}
                              style={{ padding: '5px 10px', background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', borderRadius: 6, color: '#a5b4fc', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                            >
                              ✏️ Edit
                            </button>
                            <button
                              onClick={() => togglePriceActive(p)}
                              style={{
                                padding: '5px 10px',
                                background: p.isActive ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.12)',
                                border: `1px solid ${p.isActive ? 'rgba(239,68,68,0.28)' : 'rgba(16,185,129,0.3)'}`,
                                borderRadius: 6,
                                color: p.isActive ? '#ef4444' : '#10b981',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {p.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── Tab 2: Coverage & Missing Prices ─────────────────────────────── */}
      {activeTab === 'coverage' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Origin</th>
                  <th style={thStyle}>Portal Visible</th>
                  <th style={thStyle}>Green (RAW) Price</th>
                  <th style={thStyle}>Roasted Coverage</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Missing Configurations</th>
                </tr>
              </thead>
              <tbody>
                {coverage.map((c) => {
                  const isExpanded = expandedOrigin === c.originId;
                  return (
                    <React.Fragment key={c.originId}>
                      <tr>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {c.portalDisplayName ?? c.name}
                          {c.region && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>{c.region}</div>}
                        </td>
                        <td style={tdStyle}>
                          <span style={{ color: c.isPortalVisible ? '#10b981' : '#94a3b8', fontWeight: 700, fontSize: 12 }}>
                            {c.isPortalVisible ? '✅ Visible' : '⭕ Hidden'}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          {c.hasRawPrice ? (
                            <span style={{ color: '#10b981', fontWeight: 700 }}>
                              ETB {Number(c.rawPricePerKg).toLocaleString()}/kg
                            </span>
                          ) : (
                            <button
                              onClick={() => openQuickPrice(c.originId, 'RAW')}
                              style={{ padding: '4px 10px', borderRadius: 6, border: '1px dashed #f59e0b', background: 'rgba(245,158,11,0.1)', color: '#fbbf24', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                            >
                              + Set RAW Price
                            </button>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <span style={{
                            fontWeight: 700,
                            color: c.roastedConfiguredCount === c.roastedTotalCombinations ? '#10b981' : c.roastedConfiguredCount > 0 ? '#f59e0b' : '#ef4444',
                          }}>
                            {c.roastedConfiguredCount} / {c.roastedTotalCombinations} configured
                          </span>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          {c.missingRoasted.length > 0 ? (
                            <button
                              onClick={() => setExpandedOrigin(isExpanded ? null : c.originId)}
                              style={{ padding: '5px 12px', borderRadius: 6, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                            >
                              {isExpanded ? 'Hide Missing ▲' : `View ${c.missingRoasted.length} Missing ▼`}
                            </button>
                          ) : (
                            <span style={{ color: '#10b981', fontWeight: 700, fontSize: 12 }}>Complete ✓</span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={5} style={{ padding: '12px 20px', background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
                              Unpriced Roasted Configurations for {c.portalDisplayName ?? c.name}:
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                              {c.missingRoasted.map((m: any, idx: number) => (
                                <button
                                  key={idx}
                                  onClick={() => openQuickPrice(c.originId, 'ROASTED', m.roastLevel, m.productForm, m.packagingTier)}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: 6,
                                    border: '1px solid rgba(245,158,11,0.3)',
                                    background: 'rgba(245,158,11,0.08)',
                                    color: '#fbbf24',
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  + {m.roastLevel} · {m.productForm.replace('_', ' ')} · {m.packagingTier}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Tab 3: Catalog Visibility ────────────────────────────────────── */}
      {activeTab === 'origins' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            {loadingOrigins ? (
              <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>⏳ Loading origins...</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Origin Name</th>
                    <th style={thStyle}>Portal Display Name</th>
                    <th style={thStyle}>Region</th>
                    <th style={thStyle}>Active Prices</th>
                    <th style={thStyle}>Visible in Catalog</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {origins.map((o) => (
                    <tr key={o.id}>
                      <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>{o.name}</td>
                      <td style={tdStyle}>
                        {editDisplayName?.id === o.id ? (
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <input
                              className="modal-input"
                              value={editDisplayName!.value}
                              onChange={(e) => setEditDisplayName({ id: o.id, value: e.target.value })}
                              style={{ padding: '5px 10px', borderRadius: 6, fontSize: 13, flex: 1 }}
                              autoFocus
                            />
                            <button onClick={() => saveDisplayName(o.id, editDisplayName!.value)} disabled={originSaving === o.id} style={{ padding: '5px 11px', background: 'rgba(99,102,241,0.15)', border: '1px solid #818cf8', borderRadius: 6, color: '#818cf8', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Save</button>
                            <button onClick={() => setEditDisplayName(null)} style={{ padding: '5px 11px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer' }}>✕</button>
                          </div>
                        ) : (
                          <span
                            onClick={() => setEditDisplayName({ id: o.id, value: o.portalDisplayName ?? o.name })}
                            title="Click to edit display name"
                            style={{ cursor: 'pointer', color: o.portalDisplayName ? 'var(--text-primary)' : 'var(--text-muted)', fontStyle: o.portalDisplayName ? 'normal' : 'italic', textDecoration: 'underline dotted rgba(255,255,255,0.2)' }}
                          >
                            {o.portalDisplayName ?? '(same as name)'}
                          </span>
                        )}
                      </td>
                      <td style={tdStyle}>{o.region ?? '—'}</td>
                      <td style={tdStyle}>
                        <span style={{ fontWeight: 700, color: (o.portal_price_lists?.length ?? 0) > 0 ? '#10b981' : 'var(--text-muted)' }}>
                          {o.portal_price_lists?.length ?? 0}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <span style={{ padding: '2px 8px', borderRadius: 20, fontSize: '0.72rem', fontWeight: 700, background: o.isPortalVisible ? 'rgba(16,185,129,0.15)' : 'rgba(100,100,120,0.1)', color: o.isPortalVisible ? '#10b981' : '#94a3b8' }}>
                          {o.isPortalVisible ? '✅ Visible' : '⭕ Hidden'}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <button
                          onClick={() => toggleVisibility(o.id, o.isPortalVisible)}
                          disabled={originSaving === o.id}
                          style={{ padding: '5px 12px', background: o.isPortalVisible ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)', border: `1px solid ${o.isPortalVisible ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`, borderRadius: 6, color: o.isPortalVisible ? '#ef4444' : '#10b981', fontSize: 11, fontWeight: 700, cursor: originSaving === o.id ? 'not-allowed' : 'pointer' }}
                        >
                          {originSaving === o.id ? '...' : o.isPortalVisible ? 'Hide' : 'Show'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Modal: Add Price Configuration */}
      <Modal open={openAddPrice} onClose={() => { setOpenAddPrice(false); setPriceForm(initPriceForm); setPriceError(null); }} title="Add Coffee Price Configuration" icon="💰" width={620}>
        <form onSubmit={submitAddPrice} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {priceError && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {priceError}
            </div>
          )}

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Coffee Origin *</label>
              <select className="modal-input modal-select" required value={priceForm.originId} onChange={(e) => pf('originId', e.target.value)}>
                <option value="">Select origin...</option>
                {origins.map((o) => <option key={o.id} value={o.id}>{o.portalDisplayName ?? o.name}</option>)}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Product Category *</label>
              <select className="modal-input modal-select" value={priceForm.productCategory} onChange={(e) => pf('productCategory', e.target.value)}>
                <option value="RAW">RAW (Green Coffee)</option>
                <option value="ROASTED">ROASTED Coffee</option>
              </select>
            </div>
          </div>

          {priceForm.productCategory === 'ROASTED' ? (
            <div className="modal-row">
              <div className="modal-field">
                <label className="modal-label">Roast Level *</label>
                <select className="modal-input modal-select" required value={priceForm.roastLevel} onChange={(e) => pf('roastLevel', e.target.value)}>
                  {ROAST_LEVELS.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div className="modal-field">
                <label className="modal-label">Product Form *</label>
                <select className="modal-input modal-select" required value={priceForm.productForm} onChange={(e) => pf('productForm', e.target.value)}>
                  {PRODUCT_FORMS.map((f) => <option key={f} value={f}>{f.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div className="modal-field">
                <label className="modal-label">Packaging Type *</label>
                <select className="modal-input modal-select" required value={priceForm.packagingTier} onChange={(e) => pf('packagingTier', e.target.value)}>
                  {PACKAGING_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
          ) : (
            <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', fontSize: '0.78rem', color: '#34d399' }}>
              🌱 Green (RAW) coffee pricing applies directly per origin in kg — no roast, grind, or packaging dimensions required.
            </div>
          )}

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Price per kg (ETB) *</label>
              <input
                className="modal-input"
                required
                type="number"
                min={0.01}
                step={0.01}
                value={priceForm.pricePerKg}
                onChange={(e) => pf('pricePerKg', e.target.value)}
                placeholder="e.g. 450.00"
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Effective Date</label>
              <input
                className="modal-input"
                type="date"
                value={priceForm.effectiveFrom}
                onChange={(e) => pf('effectiveFrom', e.target.value)}
              />
            </div>
          </div>

          <SubmitBtn loading={priceSaving} label="Save Price Configuration" onCancel={() => { setOpenAddPrice(false); setPriceForm(initPriceForm); setPriceError(null); }} />
        </form>
      </Modal>

      {/* Modal: Edit Price Configuration */}
      <Modal open={Boolean(editingPrice)} onClose={() => setEditingPrice(null)} title="Edit Coffee Price" icon="✏️" width={480}>
        {editingPrice && (
          <form onSubmit={submitEditPrice} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {editError && (
              <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
                ⚠️ {editError}
              </div>
            )}

            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.04)', fontSize: 13 }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                {editingPrice.coffee_origins?.portalDisplayName ?? editingPrice.coffee_origins?.name}
              </div>
              <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                {editingPrice.productCategory === 'RAW'
                  ? 'Green Coffee (RAW)'
                  : `ROASTED · ${editingPrice.roastLevel} · ${editingPrice.productForm} · ${editingPrice.packagingTier}`}
              </div>
            </div>

            <div className="modal-field">
              <label className="modal-label">Price per kg (ETB) *</label>
              <input
                className="modal-input"
                required
                type="number"
                min={0.01}
                step={0.01}
                value={editPriceValue}
                onChange={(e) => setEditPriceValue(e.target.value)}
              />
            </div>

            <div className="modal-row">
              <div className="modal-field">
                <label className="modal-label">Effective Date</label>
                <input
                  className="modal-input"
                  type="date"
                  value={editEffectiveFrom}
                  onChange={(e) => setEditEffectiveFrom(e.target.value)}
                />
              </div>
              <div className="modal-field">
                <label className="modal-label">Status</label>
                <select className="modal-input modal-select" value={editPriceActive ? 'ACTIVE' : 'INACTIVE'} onChange={(e) => setEditPriceActive(e.target.value === 'ACTIVE')}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>

            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              💡 Updating this price only affects new orders; existing submitted or approved orders keep their original price snapshot.
            </div>

            <SubmitBtn loading={priceSaving} label="Update Price" onCancel={() => setEditingPrice(null)} />
          </form>
        )}
      </Modal>
    </div>
  );
}

const filterSelectStyle: React.CSSProperties = {
  padding: '8px 10px',
  background: 'rgba(255,255,255,0.04)',
  borderRadius: 8,
  minWidth: 130,
};
