import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../lib/api';
import NoCoffeeAvailableState from '../../components/NoCoffeeAvailableState';

interface PriceEntry {
  id: string;
  productCategory: 'RAW' | 'ROASTED';
  roastLevel: string | null;
  productForm: string | null;
  packagingTier: string | null;
  pricePerKg: number;
  available?: boolean;
  fulfillmentMode?: 'IN_STOCK' | 'PRODUCTION_REQUIRED';
  urgentEligibleMaxKg?: number;
}

interface Origin {
  id: string;
  name: string;
  displayName: string;
  region?: string;
  portal_price_lists: PriceEntry[];
}

interface CartLine {
  key: string;
  originId: string;
  originName: string;
  productCategory: 'RAW' | 'ROASTED';
  roastLevel?: string;
  productForm?: string;
  packagingTier?: string;
  quantityKg: number;
  unitPrice: number;
}

const ROAST_LABELS: Record<string, string> = {
  LIGHT: 'Light Roast',
  MEDIUM: 'Medium Roast',
  MEDIUM_DARK: 'Medium-Dark Roast',
  DARK: 'Dark Roast',
};

const FORM_LABELS: Record<string, string> = {
  WHOLE_BEAN: 'Whole Bean',
  GROUND: 'Ground',
};

const PKG_LABELS: Record<string, string> = {
  BRANDED: 'Branded Packaging',
  TRANSPARENT: 'Transparent Packaging',
};

export default function CustomerPlaceOrderPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state as any) || {};
  const preselectedOrigin = navState.originId ?? '';

  const [origins, setOrigins] = useState<Origin[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [productCategory, setProductCategory] = useState<'RAW' | 'ROASTED'>(navState.productCategory || 'ROASTED');
  const [originId, setOriginId] = useState(preselectedOrigin);
  const [roastLevel, setRoastLevel] = useState(navState.roastLevel || '');
  const [productForm, setProductForm] = useState(navState.productForm || '');
  const [packagingTier, setPackagingTier] = useState(navState.packagingTier || '');
  const [quantityKg, setQuantityKg] = useState(10);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function loadCatalog(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoadingCatalog(true);
    try {
      const res = await api.get('/portal/catalog');
      const data = res.data?.data ?? res.data;
      const list: Origin[] = Array.isArray(data)
        ? data.filter((o: Origin) => o.portal_price_lists && o.portal_price_lists.length > 0)
        : [];
      setOrigins(list);

      if (list.length > 0) {
        const hasRequestedCat = list.some((o) =>
          o.portal_price_lists.some((p) => p.productCategory === productCategory),
        );
        const activeCat: 'RAW' | 'ROASTED' = hasRequestedCat
          ? productCategory
          : list[0].portal_price_lists[0].productCategory;
        if (activeCat !== productCategory) setProductCategory(activeCat);

        const catOrigins = list.filter((o) =>
          o.portal_price_lists.some((p) => p.productCategory === activeCat),
        );
        const chosenOrigin =
          catOrigins.find((o) => o.id === (originId || preselectedOrigin)) ?? catOrigins[0];
        if (chosenOrigin) {
          setOriginId(chosenOrigin.id);
          if (activeCat === 'ROASTED') {
            const firstRoasted =
              chosenOrigin.portal_price_lists.find(
                (p) =>
                  p.productCategory === 'ROASTED' &&
                  (!roastLevel || p.roastLevel === roastLevel) &&
                  (!productForm || p.productForm === productForm) &&
                  (!packagingTier || p.packagingTier === packagingTier),
              ) ?? chosenOrigin.portal_price_lists.find((p) => p.productCategory === 'ROASTED');
            if (firstRoasted) {
              setRoastLevel(firstRoasted.roastLevel || '');
              setProductForm(firstRoasted.productForm || '');
              setPackagingTier(firstRoasted.packagingTier || '');
            }
          }
        }
      }
    } catch {
      setOrigins([]);
    } finally {
      setLoadingCatalog(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadCatalog(false);
  }, []);

  const availableCategories = useMemo(() => {
    const cats = new Set<'RAW' | 'ROASTED'>();
    origins.forEach((o) => o.portal_price_lists.forEach((p) => cats.add(p.productCategory)));
    return Array.from(cats);
  }, [origins]);

  const availableOrigins = useMemo(() => {
    return origins.filter((o) =>
      o.portal_price_lists.some((p) => p.productCategory === productCategory),
    );
  }, [origins, productCategory]);

  const selectedOrigin = availableOrigins.find((o) => o.id === originId) ?? null;

  const roastedOptionsForOrigin = useMemo(() => {
    if (!selectedOrigin || productCategory !== 'ROASTED') return [];
    return selectedOrigin.portal_price_lists.filter((p) => p.productCategory === 'ROASTED');
  }, [selectedOrigin, productCategory]);

  const availableRoastLevels = useMemo(() => {
    return Array.from(new Set(roastedOptionsForOrigin.map((p) => p.roastLevel).filter(Boolean))) as string[];
  }, [roastedOptionsForOrigin]);

  const availableForms = useMemo(() => {
    return Array.from(
      new Set(
        roastedOptionsForOrigin
          .filter((p) => !roastLevel || p.roastLevel === roastLevel)
          .map((p) => p.productForm)
          .filter(Boolean),
      ),
    ) as string[];
  }, [roastedOptionsForOrigin, roastLevel]);

  const availablePackaging = useMemo(() => {
    return Array.from(
      new Set(
        roastedOptionsForOrigin
          .filter((p) => (!roastLevel || p.roastLevel === roastLevel) && (!productForm || p.productForm === productForm))
          .map((p) => p.packagingTier)
          .filter(Boolean),
      ),
    ) as string[];
  }, [roastedOptionsForOrigin, roastLevel, productForm]);

  const matchedPrice = useMemo(() => {
    if (!selectedOrigin) return null;
    if (productCategory === 'RAW') {
      return selectedOrigin.portal_price_lists.find((p) => p.productCategory === 'RAW') ?? null;
    }
    return (
      selectedOrigin.portal_price_lists.find(
        (p) =>
          p.productCategory === 'ROASTED' &&
          p.roastLevel === roastLevel &&
          p.productForm === productForm &&
          p.packagingTier === packagingTier,
      ) ?? null
    );
  }, [selectedOrigin, productCategory, roastLevel, productForm, packagingTier]);

  function handleCategoryChange(cat: 'RAW' | 'ROASTED') {
    setProductCategory(cat);
    setError('');
    const matchingOrigins = origins.filter((o) =>
      o.portal_price_lists.some((p) => p.productCategory === cat),
    );
    const nextOrig = matchingOrigins.find((o) => o.id === originId) ?? matchingOrigins[0];
    setOriginId(nextOrig?.id ?? '');
    if (cat === 'ROASTED' && nextOrig) {
      const firstRoasted = nextOrig.portal_price_lists.find((p) => p.productCategory === 'ROASTED');
      if (firstRoasted) {
        setRoastLevel(firstRoasted.roastLevel || '');
        setProductForm(firstRoasted.productForm || '');
        setPackagingTier(firstRoasted.packagingTier || '');
      }
    }
  }

  function handleOriginChange(newOriginId: string) {
    setOriginId(newOriginId);
    setError('');
    if (productCategory === 'ROASTED') {
      const orig = availableOrigins.find((o) => o.id === newOriginId);
      const firstRoasted = orig?.portal_price_lists.find((p) => p.productCategory === 'ROASTED');
      if (firstRoasted) {
        setRoastLevel(firstRoasted.roastLevel || '');
        setProductForm(firstRoasted.productForm || '');
        setPackagingTier(firstRoasted.packagingTier || '');
      }
    }
  }

  function handleRoastChange(nextRoast: string) {
    setRoastLevel(nextRoast);
    const match = roastedOptionsForOrigin.find((p) => p.roastLevel === nextRoast);
    if (match) {
      setProductForm(match.productForm || '');
      setPackagingTier(match.packagingTier || '');
    }
  }

  function handleFormChange(nextForm: string) {
    setProductForm(nextForm);
    const match = roastedOptionsForOrigin.find(
      (p) => p.roastLevel === roastLevel && p.productForm === nextForm,
    );
    if (match) {
      setPackagingTier(match.packagingTier || '');
    }
  }

  function buildCurrentLine(): CartLine | null {
    if (!selectedOrigin || !matchedPrice) return null;
    const qty = Math.floor(Number(quantityKg));
    if (!Number.isFinite(qty) || qty < 1) return null;
    const key =
      productCategory === 'RAW'
        ? `RAW:${selectedOrigin.id}`
        : `ROASTED:${selectedOrigin.id}:${roastLevel}:${productForm}:${packagingTier}`;
    return {
      key,
      originId: selectedOrigin.id,
      originName: selectedOrigin.displayName,
      productCategory,
      ...(productCategory === 'ROASTED' ? { roastLevel, productForm, packagingTier } : {}),
      quantityKg: qty,
      unitPrice: matchedPrice.pricePerKg,
    };
  }

  function addToOrder() {
    setError('');
    const line = buildCurrentLine();
    if (!line) {
      setError('Please select a valid available coffee configuration and whole-number quantity (min 1 kg).');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.key === line.key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantityKg: next[idx].quantityKg + line.quantityKg };
        return next;
      }
      return [...prev, line];
    });
  }

  const effectiveLines = useMemo(() => {
    if (cart.length > 0) return cart;
    const single = buildCurrentLine();
    return single ? [single] : [];
  }, [cart, selectedOrigin, matchedPrice, productCategory, roastLevel, productForm, packagingTier, quantityKg]);

  const roastedTotalKg = useMemo(
    () =>
      effectiveLines
        .filter((l) => l.productCategory === 'ROASTED')
        .reduce((s, l) => s + l.quantityKg, 0),
    [effectiveLines],
  );
  const urgentEligible = roastedTotalKg > 0 && roastedTotalKg <= 20;

  useEffect(() => {
    if (!urgentEligible && isUrgent) {
      setIsUrgent(false);
    }
  }, [urgentEligible, isUrgent]);

  const subtotal = Number(
    effectiveLines.reduce((s, l) => s + l.unitPrice * l.quantityKg, 0).toFixed(2),
  );
  const vatAmount = Number((subtotal * 0.15).toFixed(2));
  const grandTotal = Number((subtotal + vatAmount).toFixed(2));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (effectiveLines.length === 0) {
      setError('Please select an available coffee configuration and quantity (at least 1 kg).');
      return;
    }
    if (fulfillmentType === 'DELIVERY' && !deliveryAddress.trim()) {
      setError('Please enter a delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/portal/orders', {
        lines: effectiveLines.map((l) => ({
          originId: l.originId,
          productCategory: l.productCategory,
          ...(l.productCategory === 'ROASTED'
            ? {
                roastLevel: l.roastLevel,
                productForm: l.productForm,
                packagingTier: l.packagingTier,
              }
            : {}),
          quantityKg: l.quantityKg,
        })),
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress.trim() : undefined,
        customerInstructions: notes.trim() || undefined,
        isUrgent: urgentEligible ? isUrgent : false,
      });
      window.dispatchEvent(new Event('notifications:updated'));
      const createdId = res.data?.data?.id ?? res.data?.id;
      navigate(createdId ? `/customer-portal/orders/${createdId}` : '/customer-portal/orders');
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message;
      const msgText = Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to submit order.';
      setError(msgText);
      if (status === 409 || msgText.toLowerCase().includes('available')) {
        await loadCatalog(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingCatalog) {
    return (
      <div className="portal-card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-2)' }}>
        Checking live coffee availability...
      </div>
    );
  }

  if (origins.length === 0) {
    return (
      <div className="portal-page">
        <div className="portal-header">
          <h2>🛒 Place New Order</h2>
          <button
            type="button"
            onClick={() => navigate('/customer-portal/catalog')}
            className="portal-btn-secondary"
          >
            ← Back to Catalog
          </button>
        </div>
        <NoCoffeeAvailableState onRefresh={() => loadCatalog(true)} refreshing={refreshing} />
      </div>
    );
  }

  return (
    <div className="portal-page" style={{ maxWidth: 860 }}>
      <div className="portal-header">
        <div>
          <h2>🛒 Place New Order</h2>
          <p>Only currently available, priced coffee selections are shown below.</p>
        </div>
        <button
          type="button"
          onClick={() => loadCatalog(true)}
          disabled={refreshing}
          className="portal-btn-secondary"
        >
          {refreshing ? 'Refreshing...' : '↻ Refresh Availability'}
        </button>
      </div>

      {error && (
        <div
          style={{
            background: 'rgba(239,68,68,0.14)',
            color: '#fca5a5',
            border: '1px solid rgba(239,68,68,0.4)',
            padding: '12px 16px',
            borderRadius: 10,
            fontSize: 13.5,
            fontWeight: 500,
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={submit} className="portal-card">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
          {/* Category */}
          <div>
            <label className="portal-label">Product Category *</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: 8,
                    border: productCategory === cat ? '1.5px solid #d4955a' : '1px solid var(--border2)',
                    background: productCategory === cat ? 'var(--portal-accent-dim)' : 'var(--bg-card2)',
                    color: productCategory === cat ? '#f3c391' : 'var(--text-2)',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {cat === 'ROASTED' ? '🔥 Roasted' : '🌱 Green (Raw)'}
                </button>
              ))}
            </div>
          </div>

          {/* Origin */}
          <div>
            <label className="portal-label">Coffee Origin *</label>
            <select
              value={originId}
              onChange={(e) => handleOriginChange(e.target.value)}
              className="portal-select"
            >
              {availableOrigins.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.displayName} ({o.region || 'Ethiopia'})
                </option>
              ))}
            </select>
          </div>

          {productCategory === 'ROASTED' && (
            <>
              <div>
                <label className="portal-label">Roast Level *</label>
                <select value={roastLevel} onChange={(e) => handleRoastChange(e.target.value)} className="portal-select">
                  {availableRoastLevels.map((r) => (
                    <option key={r} value={r}>{ROAST_LABELS[r] || r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="portal-label">Product Form *</label>
                <select value={productForm} onChange={(e) => handleFormChange(e.target.value)} className="portal-select">
                  {availableForms.map((f) => (
                    <option key={f} value={f}>{FORM_LABELS[f] || f}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="portal-label">Packaging *</label>
                <select value={packagingTier} onChange={(e) => setPackagingTier(e.target.value)} className="portal-select">
                  {availablePackaging.map((pkg) => (
                    <option key={pkg} value={pkg}>{PKG_LABELS[pkg] || pkg}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Quantity */}
          <div>
            <label className="portal-label">Quantity (kg) *</label>
            <input
              type="number"
              min={1}
              step={1}
              value={quantityKg}
              onChange={(e) => setQuantityKg(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
              className="portal-input"
              required
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: 13.5, color: 'var(--portal-accent)', fontWeight: 700 }}>
            {matchedPrice ? `Unit Price: ETB ${matchedPrice.pricePerKg.toLocaleString()} / kg` : 'Configuration unavailable'}
          </div>
          <button
            type="button"
            onClick={addToOrder}
            disabled={!matchedPrice}
            className="portal-btn-secondary"
            style={{ borderColor: 'var(--portal-accent-border)', color: 'var(--portal-accent)' }}
          >
            + Add Item to Order
          </button>
        </div>

        {/* Cart items if added */}
        {cart.length > 0 && (
          <div className="portal-subpanel" style={{ marginTop: 18 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--portal-accent)', marginBottom: 8 }}>
              Order Items ({cart.length})
            </div>
            {cart.map((item) => (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '8px 0',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 13.5,
                  color: 'var(--text-1)',
                }}
              >
                <div>
                  <strong>{item.originName}</strong> ·{' '}
                  <span style={{ color: 'var(--text-2)' }}>
                    {item.productCategory === 'RAW'
                      ? 'Green (Raw)'
                      : `${ROAST_LABELS[item.roastLevel || ''] || item.roastLevel} · ${FORM_LABELS[item.productForm || ''] || item.productForm} · ${PKG_LABELS[item.packagingTier || ''] || item.packagingTier}`}
                  </span>
                  {' '}× <strong>{item.quantityKg} kg</strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <strong style={{ color: 'var(--text-1)' }}>ETB {(item.unitPrice * item.quantityKg).toLocaleString()}</strong>
                  <button
                    type="button"
                    onClick={() => setCart((prev) => prev.filter((x) => x.key !== item.key))}
                    style={{ background: 'transparent', border: 'none', color: '#fca5a5', cursor: 'pointer', fontWeight: 700 }}
                    title="Remove item"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Fulfillment */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginTop: 20 }}>
          <div>
            <label className="portal-label">Fulfillment Type *</label>
            <select value={fulfillmentType} onChange={(e) => setFulfillmentType(e.target.value as any)} className="portal-select">
              <option value="DELIVERY">Delivery</option>
              <option value="PICKUP">Customer Pickup</option>
            </select>
          </div>
          {fulfillmentType === 'DELIVERY' && (
            <div>
              <label className="portal-label">Delivery Address *</label>
              <input
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Sub-city, street, landmark..."
                className="portal-input"
                required
              />
            </div>
          )}
        </div>

        <div style={{ marginTop: 14 }}>
          <label className="portal-label">Order Instructions (Optional)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any special delivery or packaging notes..."
            className="portal-textarea"
          />
        </div>

        {/* Fulfillment & Urgent Priority Notice */}
        {matchedPrice && productCategory === 'ROASTED' && (
          <div
            style={{
              marginTop: 14,
              padding: '11px 14px',
              borderRadius: 10,
              background: matchedPrice.fulfillmentMode === 'IN_STOCK' ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)',
              border: `1px solid ${matchedPrice.fulfillmentMode === 'IN_STOCK' ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.35)'}`,
              fontSize: 13,
              color: matchedPrice.fulfillmentMode === 'IN_STOCK' ? '#6ee7b7' : '#fbbf24',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <span>
              {matchedPrice.fulfillmentMode === 'IN_STOCK'
                ? '✓ This roasted selection has finished stock available for fulfillment.'
                : '🔥 Freshly Roasted Upon Order — Production will be scheduled immediately upon Manager approval.'}
            </span>
            <strong>ETB {matchedPrice.pricePerKg.toLocaleString()} / kg</strong>
          </div>
        )}

        {roastedTotalKg > 0 && (
          <div
            style={{
              marginTop: 14,
              padding: '12px 14px',
              borderRadius: 10,
              border: isUrgent && urgentEligible ? '1.5px solid rgba(239,68,68,0.55)' : '1px solid var(--border2)',
              background: isUrgent && urgentEligible ? 'rgba(239,68,68,0.12)' : 'var(--bg-card2)',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: urgentEligible ? 'pointer' : 'not-allowed',
                opacity: urgentEligible ? 1 : 0.7,
                fontSize: 13.5,
                fontWeight: 700,
                color: 'var(--text-1)',
              }}
            >
              <input
                type="checkbox"
                checked={urgentEligible && isUrgent}
                disabled={!urgentEligible}
                onChange={(e) => setIsUrgent(e.target.checked)}
              />
              <span>⚡ Urgent Priority Order (Eligible up to 20 kg roasted coffee)</span>
            </label>
            <div style={{ fontSize: 12.5, color: urgentEligible ? 'var(--portal-accent)' : '#fbbf24', marginTop: 4, paddingLeft: 24 }}>
              {urgentEligible
                ? `Eligible (${roastedTotalKg} kg roasted ≤ 20 kg limit). Prioritized across Manager approval, roasting, packaging, and fulfillment.`
                : `Total roasted quantity is ${roastedTotalKg} kg (exceeds the 20 kg urgent limit). Orders above 20 kg are submitted as standard orders.`}
            </div>
          </div>
        )}

        {/* Summary */}
        <div className="portal-subpanel" style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: 'var(--text-2)', marginBottom: 6 }}>
            <span>Subtotal</span>
            <strong style={{ color: 'var(--text-1)' }}>ETB {subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: 'var(--text-2)', marginBottom: 8 }}>
            <span>VAT (15%)</span>
            <strong style={{ color: 'var(--text-1)' }}>ETB {vatAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16.5, color: 'var(--portal-accent)', borderTop: '1px solid var(--border2)', paddingTop: 10 }}>
            <strong>Estimated Total</strong>
            <strong>ETB {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
          </div>
        </div>

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate('/customer-portal/catalog')}
            className="portal-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || effectiveLines.length === 0}
            className="portal-btn-primary"
          >
            {submitting ? 'Submitting Order...' : 'Submit Order →'}
          </button>
        </div>
      </form>
    </div>
  );
}
