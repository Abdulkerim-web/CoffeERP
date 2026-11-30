import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import Modal, { SubmitBtn } from '../components/Modal';
import { useAuthStore } from '../store/authStore';

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  AWAITING_PREPARATION: { bg: 'rgba(245,158,11,0.16)', color: '#d97706', label: 'Awaiting Green Prep' },
  SHORTAGE_BLOCKED: { bg: 'rgba(239,68,68,0.16)', color: '#dc2626', label: 'Reserve / Stock Shortage' },
  DISPATCHED: { bg: 'rgba(59,130,246,0.16)', color: '#2563eb', label: 'Sent · Awaiting Roaster' },
  RETURNED_FOR_CORRECTION: { bg: 'rgba(245,158,11,0.2)', color: '#b45309', label: '↩️ Returned for Correction' },
  VERIFIED: { bg: 'rgba(16,185,129,0.16)', color: '#059669', label: 'Verified · Ready to Roast' },
  DISCREPANCY: { bg: 'rgba(220,38,38,0.18)', color: '#b91c1c', label: 'Weight Discrepancy' },
  RESOLVED: { bg: 'rgba(16,185,129,0.16)', color: '#059669', label: 'Discrepancy Resolved' },
  CANCELLED: { bg: 'rgba(107,114,128,0.16)', color: '#6b7280', label: 'Cancelled / Returned' },
};

export default function GreenPreparationPage() {
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: 'demand' | 'returned' | 'reserve' | 'handovers' =
    tabParam === 'handovers'
      ? 'handovers'
      : tabParam === 'reserve'
        ? 'reserve'
        : tabParam === 'returned'
          ? 'returned'
          : 'demand';
  const [tab, setTab] = useState<'demand' | 'returned' | 'reserve' | 'handovers'>(initialTab);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [policy, setPolicy] = useState({ reservePolicyKg: 20, toleranceKg: 0.05 });
  const [roasters, setRoasters] = useState<any[]>([]);
  const [demandItems, setDemandItems] = useState<any[]>([]);
  const [returnedItems, setReturnedItems] = useState<any[]>([]);
  const [handovers, setHandovers] = useState<any[]>([]);
  const [reserveOverview, setReserveOverview] = useState<any>(null);

  // Edit & Resubmit Returned Handover modal
  const [editReturnedTarget, setEditReturnedTarget] = useState<any>(null);
  const [editLotAllocs, setEditLotAllocs] = useState<Record<string, number>>({});
  const [editDispatchedKg, setEditDispatchedKg] = useState<number>(0);
  const [editRoasterId, setEditRoasterId] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');

  // Standalone Reserve Replenishment modal
  const [reserveTargetOrigin, setReserveTargetOrigin] = useState<any>(null);
  const [reserveRoastLevel, setReserveRoastLevel] = useState<string>('MEDIUM');
  const [reservePreview, setReservePreview] = useState<any>(null);
  const [reservePreviewLoading, setReservePreviewLoading] = useState(false);
  const [reserveLotAllocs, setReserveLotAllocs] = useState<Record<string, number>>({});
  const [reserveDispatchedKg, setReserveDispatchedKg] = useState<number>(0);
  const [reserveRoasterId, setReserveRoasterId] = useState<string>('');
  const [reserveNotes, setReserveNotes] = useState<string>('');

  // Prepare / Weigh / Send modal
  const [prepTarget, setPrepTarget] = useState<any>(null);
  const [lotAllocs, setLotAllocs] = useState<Record<string, number>>({});
  const [dispatchedWeightKg, setDispatchedWeightKg] = useState<number>(0);
  const [selectedRoasterId, setSelectedRoasterId] = useState<string>('');
  const [prepNotes, setPrepNotes] = useState<string>('');

  // Manager Discrepancy Resolution modal
  const [resolveTarget, setResolveTarget] = useState<any>(null);
  const [resolveOutcome, setResolveOutcome] = useState<
    'RECOUNT_CONFIRMED' | 'ACCEPT_ROASTER_WEIGHT' | 'RETURN_TO_STOREKEEPER'
  >('ACCEPT_ROASTER_WEIGHT');
  const [authorizedWeightKg, setAuthorizedWeightKg] = useState<string>('');
  const [resolveReason, setResolveReason] = useState<string>('');
  const [resolveNotes, setResolveNotes] = useState<string>('');

  const isStorekeeper = user?.role === 'STORE_KEEPER';
  const isManager = ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'].includes(user?.role || '');

  if (!isStorekeeper) {
    return (
      <div className="card" style={{ padding: 32, maxWidth: 560, margin: '40px auto', textAlign: 'center' }}>
        <div style={{ fontSize: 36, marginBottom: 10 }}>🔒</div>
        <h3 style={{ margin: '0 0 8px' }}>Storekeeper Authorization Required</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: 0 }}>
          Green Coffee Preparation &amp; Handover is exclusively restricted to the <strong>STORE_KEEPER</strong> role.
          Managers and Head Roasters cannot prepare or dispatch green coffee on behalf of the Storekeeper.
        </p>
      </div>
    );
  }

  function showToast(type: 'success' | 'error', msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  }

  async function loadAll() {
    setLoading(true);
    try {
      const [demRes, hoRes, resOvRes, retRes] = await Promise.all([
        api.get('/green-handovers/demand'),
        api.get('/green-handovers'),
        api.get('/green-handovers/reserve-overview'),
        api.get('/green-handovers/returned'),
      ]);
      const demData = demRes.data?.data || {};
      if (demData.policy) setPolicy(demData.policy);
      setRoasters(demData.eligibleRoasters || []);
      setDemandItems(demData.items || []);
      setHandovers(Array.isArray(hoRes.data?.data) ? hoRes.data.data : []);
      setReserveOverview(resOvRes.data?.data || null);
      setReturnedItems(Array.isArray(retRes.data?.data?.items) ? retRes.data.data.items : []);
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to load green preparation queue');
    } finally {
      setLoading(false);
    }
  }

  function openEditReturnedModal(item: any) {
    const initialAllocs: Record<string, number> = {};
    for (const l of item.lots || []) {
      initialAllocs[l.inventoryLotId] = Number(l.quantityKg || 0);
    }
    const origSum = Object.values(initialAllocs).reduce((s, v) => s + Number(v || 0), 0);
    setEditLotAllocs(initialAllocs);
    setEditDispatchedKg(Number((origSum || item.dispatchedWeightKg || 0).toFixed(2)));
    setEditRoasterId(item.roasterId || roasters[0]?.id || '');
    setEditNotes(item.notes || '');
    setEditReturnedTarget(item);
  }

  function updateEditLotAlloc(lotId: string, val: number) {
    setEditLotAllocs((prev) => {
      const next = { ...prev, [lotId]: val };
      const sum = Object.values(next).reduce((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0);
      setEditDispatchedKg(Number(sum.toFixed(2)));
      return next;
    });
  }

  async function handleResubmitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editReturnedTarget || saving) return;
    const lots = Object.entries(editLotAllocs)
      .filter(([, q]) => Number(q) > 0)
      .map(([lotId, quantityKg]) => ({ lotId, quantityKg: Number(quantityKg) }));
    if (lots.length === 0) {
      showToast('error', 'Allocate at least one green coffee lot.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put(`/green-handovers/${editReturnedTarget.id}/resubmit`, {
        roasterId: editRoasterId || undefined,
        dispatchedWeightKg: Number(editDispatchedKg),
        lots,
        notes: editNotes.trim() || undefined,
      });
      showToast(
        'success',
        `Handover ${res.data?.data?.handoverNo || editReturnedTarget.handoverNo} corrected and resubmitted to Head Roaster!`,
      );
      setEditReturnedTarget(null);
      await loadAll();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to resubmit corrected handover');
    } finally {
      setSaving(false);
    }
  }

  async function fetchReservePreview(originId: string, roastLevel: string) {
    setReservePreviewLoading(true);
    try {
      const res = await api.get('/green-handovers/reserve-preview', {
        params: { originId, roastLevel },
      });
      const pv = res.data?.data;
      setReservePreview(pv);
      const init: Record<string, number> = {};
      for (const a of pv?.suggestedAllocations || []) {
        init[a.lotId] = Number(a.quantityKg);
      }
      const sum = Object.values(init).reduce((s, v) => s + Number(v || 0), 0);
      setReserveLotAllocs(init);
      setReserveDispatchedKg(Number((sum || pv?.requiredGreenKg || 0).toFixed(2)));
      if (!reserveRoasterId && pv?.eligibleRoasters?.[0]?.id) {
        setReserveRoasterId(pv.eligibleRoasters[0].id);
      }
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to calculate reserve replenishment preview');
      setReservePreview(null);
    } finally {
      setReservePreviewLoading(false);
    }
  }

  function openReserveReplenishModal(originRow: any) {
    const defaultRoast = 'MEDIUM';
    setReserveTargetOrigin(originRow);
    setReserveRoastLevel(defaultRoast);
    setReserveRoasterId(roasters[0]?.id || '');
    setReserveNotes('');
    fetchReservePreview(originRow.originId, defaultRoast);
  }

  function updateReserveLotAlloc(lotId: string, val: number) {
    setReserveLotAllocs((prev) => {
      const next = { ...prev, [lotId]: val };
      const sum = Object.values(next).reduce((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0);
      setReserveDispatchedKg(Number(sum.toFixed(2)));
      return next;
    });
  }

  async function handleReserveReplenishSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reserveTargetOrigin || saving) return;
    const lots = Object.entries(reserveLotAllocs)
      .filter(([, q]) => Number(q) > 0)
      .map(([lotId, quantityKg]) => ({ lotId, quantityKg: Number(quantityKg) }));
    if (lots.length === 0) {
      showToast('error', 'Allocate at least one green coffee lot.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/green-handovers/reserve-replenish', {
        originId: reserveTargetOrigin.originId,
        roastLevel: reserveRoastLevel,
        roasterId: reserveRoasterId || undefined,
        dispatchedWeightKg: Number(reserveDispatchedKg),
        lots,
        notes: reserveNotes.trim() || undefined,
      });
      showToast(
        'success',
        `Standalone reserve replenishment ${res.data?.data?.handoverNo || ''} dispatched to Head Roaster!`,
      );
      setReserveTargetOrigin(null);
      setReservePreview(null);
      await loadAll();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to dispatch standalone reserve replenishment');
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openPrepareModal(item: any) {
    const initialAllocs: Record<string, number> = {};
    for (const a of item.suggestedAllocations || []) {
      initialAllocs[a.lotId] = Number(a.quantityKg);
    }
    const suggestedSum = Object.values(initialAllocs).reduce((s, v) => s + Number(v || 0), 0);
    setLotAllocs(initialAllocs);
    setDispatchedWeightKg(Number((suggestedSum || item.requiredGreenKg || 0).toFixed(2)));
    setSelectedRoasterId(roasters[0]?.id || '');
    setPrepNotes('');
    setPrepTarget(item);
  }

  function updateLotAlloc(lotId: string, val: number) {
    setLotAllocs((prev) => {
      const next = { ...prev, [lotId]: val };
      const sum = Object.values(next).reduce((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0);
      setDispatchedWeightKg(Number(sum.toFixed(2)));
      return next;
    });
  }

  async function handleDispatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!prepTarget) return;
    const lots = Object.entries(lotAllocs)
      .filter(([, q]) => Number(q) > 0)
      .map(([lotId, quantityKg]) => ({ lotId, quantityKg: Number(quantityKg) }));

    if (lots.length === 0) {
      showToast('error', 'Select at least one eligible green coffee lot and positive kg quantity.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/green-handovers/dispatch', {
        orderId: prepTarget.orderId,
        orderLineItemId: prepTarget.orderLineItemId,
        roasterId: selectedRoasterId || undefined,
        dispatchedWeightKg: Number(dispatchedWeightKg),
        lots,
        notes: prepNotes || undefined,
      });
      setPrepTarget(null);
      showToast(
        'success',
        `Handover ${res.data?.data?.handoverNo || ''} weighed (${dispatchedWeightKg} kg) and sent to Head Roaster.`,
      );
      await loadAll();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to dispatch green coffee handover');
    } finally {
      setSaving(false);
    }
  }

  async function handleReportShortage(item: any) {
    setSaving(true);
    try {
      await api.post('/green-handovers/report-shortage', {
        orderId: item.orderId,
        orderLineItemId: item.orderLineItemId,
        notes: `Available green: ${item.availableGreenKg} kg, Required: ${item.requiredGreenKg} kg, Reserve policy: ${item.protectedReserveKg} kg.`,
      });
      showToast('success', `Shortage alert for ${item.orderNo} sent to Manager and Inventory Manager.`);
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to report green shortage');
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelHandover(handoverId: string) {
    setSaving(true);
    try {
      await api.put(`/green-handovers/${handoverId}/cancel`, {
        reason: 'Cancelled by Storekeeper for re-weighing',
      });
      showToast('success', 'Handover cancelled and reserved green coffee restored to available stock.');
      await loadAll();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to cancel handover');
    } finally {
      setSaving(false);
    }
  }

  async function handleResolveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!resolveTarget) return;
    setSaving(true);
    try {
      await api.post(`/green-handovers/${resolveTarget.id}/resolve-discrepancy`, {
        outcome: resolveOutcome,
        authorizedWeightKg:
          resolveOutcome !== 'RETURN_TO_STOREKEEPER' && authorizedWeightKg
            ? Number(authorizedWeightKg)
            : undefined,
        reason: resolveReason,
        notes: resolveNotes || undefined,
      });
      setResolveTarget(null);
      showToast('success', `Discrepancy on ${resolveTarget.handoverNo} resolved cleanly.`);
      await loadAll();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to resolve discrepancy');
    } finally {
      setSaving(false);
    }
  }

  const awaitingPrepCount = demandItems.filter((i) => i.preparationStatus === 'AWAITING_PREPARATION').length;
  const urgentCount = demandItems.filter((i) => i.isUrgent).length;
  const dispatchedCount = handovers.filter((h) => h.status === 'DISPATCHED').length;
  const discrepancyCount = handovers.filter((h) => h.status === 'DISCREPANCY').length;

  // Live calculations inside Prepare modal
  const modalAllocatedSum = Number(
    Object.values(lotAllocs)
      .reduce((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0)
      .toFixed(2),
  );
  const modalRemainingAfter = prepTarget
    ? Number((prepTarget.availableGreenKg - modalAllocatedSum).toFixed(2))
    : 0;
  const modalInsufficientGreen = prepTarget ? modalRemainingAfter < -0.01 : false;
  const modalWeightMismatch =
    Math.abs(Number(dispatchedWeightKg || 0) - modalAllocatedSum) > (policy.toleranceKg || 0.05);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {toast && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            fontWeight: 700,
            fontSize: 13,
            background: toast.type === 'success' ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
            border: `1px solid ${toast.type === 'success' ? '#10b981' : '#ef4444'}`,
            color: toast.type === 'success' ? '#047857' : '#dc2626',
          }}
        >
          {toast.type === 'success' ? '✓ ' : '⚠️ '}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#059669', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            Storekeeper-Only Green Coffee Workspace · Fresh Roasted Reserve Target: {policy.reservePolicyKg.toFixed(2)} kg / Preferred Origin · Tolerance: ±{policy.toleranceKg} kg
          </div>
          <h2 style={{ margin: '4px 0 4px', fontSize: '1.25rem', fontWeight: 800 }}>
            🌿 Green Coffee Preparation &amp; Handover to Head Roaster
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            Manager-approved roasted orders enter here first. Calculates yield-adjusted green input for BOTH customer demand and the {policy.reservePolicyKg} kg finished roasted reserve replenishment (for Jimma, Guji, Bench Maji, Harar, Yirgacheffe), weighs lots, and dispatches to the Head Roaster.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadAll} disabled={loading}>
          {loading ? 'Refreshing...' : '↻ Refresh'}
        </button>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Awaiting Green Prep</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#d97706', marginTop: 4 }}>{awaitingPrepCount}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Urgent Demand (≤20kg)</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#dc2626', marginTop: 4 }}>{urgentCount}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Sent · Awaiting Roaster</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#2563eb', marginTop: 4 }}>{dispatchedCount}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Open Discrepancies</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: discrepancyCount > 0 ? '#b91c1c' : '#059669', marginTop: 4 }}>{discrepancyCount}</div>
        </div>
      </div>

      {/* Section Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          onClick={() => setTab('demand')}
          style={{
            padding: '9px 16px',
            borderRadius: 9,
            border: 'none',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 13,
            background: tab === 'demand' ? 'linear-gradient(135deg,#059669,#10b981)' : 'var(--bg-card)',
            color: tab === 'demand' ? '#fff' : 'var(--text-1)',
          }}
        >
          📋 Approved Orders Demand ({demandItems.length})
        </button>
        <button
          onClick={() => setTab('returned')}
          style={{
            padding: '9px 16px',
            borderRadius: 9,
            border: returnedItems.length > 0 && tab !== 'returned' ? '1px solid #f59e0b' : 'none',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 13,
            background: tab === 'returned' ? 'linear-gradient(135deg,#b45309,#f59e0b)' : 'var(--bg-card)',
            color: tab === 'returned' ? '#fff' : returnedItems.length > 0 ? '#d97706' : 'var(--text-1)',
          }}
        >
          ↩️ Returned for Correction ({returnedItems.length})
        </button>
        <button
          onClick={() => setTab('reserve')}
          style={{
            padding: '9px 16px',
            borderRadius: 9,
            border: 'none',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 13,
            background: tab === 'reserve' ? 'linear-gradient(135deg,#d97706,#f59e0b)' : 'var(--bg-card)',
            color: tab === 'reserve' ? '#fff' : 'var(--text-1)',
          }}
        >
          🛡️ Fresh Reserve Replenishment ({(reserveOverview?.origins || []).filter((o: any) => o.effectiveDeficitKg > 0.01).length} deficits)
        </button>
        <button
          onClick={() => setTab('handovers')}
          style={{
            padding: '9px 16px',
            borderRadius: 9,
            border: 'none',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 13,
            background: tab === 'handovers' ? 'linear-gradient(135deg,#2563eb,#4f46e5)' : 'var(--bg-card)',
            color: tab === 'handovers' ? '#fff' : 'var(--text-1)',
          }}
        >
          🚚 Handover &amp; Verification Tracker ({handovers.length})
        </button>
      </div>

      {/* TAB 1: APPROVED DEMAND QUEUE */}
      {tab === 'demand' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {demandItems.length === 0 ? (
            <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
              No approved orders currently awaiting green coffee preparation.
            </div>
          ) : (
            demandItems.map((item) => {
              const st = STATUS_STYLE[item.preparationStatus] || STATUS_STYLE.AWAITING_PREPARATION;
              return (
                <div
                  key={`${item.orderId}-${item.orderLineItemId}`}
                  className="card"
                  style={{
                    padding: 18,
                    border: item.isUrgent ? '2px solid rgba(220,38,38,0.45)' : '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 15 }}>{item.orderNo}</strong>
                        {item.isUrgent && (
                          <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: 'rgba(220,38,38,0.16)', color: '#dc2626' }}>
                            🚨 URGENT PRIORITY (≤20kg)
                          </span>
                        )}
                        <span style={{ padding: '2px 9px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: st.bg, color: st.color }}>
                          {st.label}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, marginTop: 4, color: 'var(--text-2)' }}>
                        Customer: <strong>{item.customer?.name || 'Customer'}</strong> · Order Date:{' '}
                        {new Date(item.orderDate).toLocaleDateString()} · Spec:{' '}
                        <strong>
                          {item.origin?.name} — {item.roastLevel} — {item.productForm}
                        </strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {item.canPrepare && (
                        <button
                          onClick={() => openPrepareModal(item)}
                          style={{
                            padding: '9px 16px',
                            borderRadius: 8,
                            border: 'none',
                            background: item.isUrgent
                              ? 'linear-gradient(135deg,#dc2626,#ea580c)'
                              : 'linear-gradient(135deg,#059669,#10b981)',
                            color: '#fff',
                            fontWeight: 800,
                            fontSize: 13,
                            cursor: 'pointer',
                          }}
                        >
                          ⚖️ Prepare Green Coffee
                        </button>
                      )}
                      {!item.isOperationPermitted && !item.activeHandover && (
                        <button
                          onClick={() => handleReportShortage(item)}
                          disabled={saving}
                          style={{
                            padding: '9px 14px',
                            borderRadius: 8,
                            border: '1px solid #ef4444',
                            background: 'rgba(239,68,68,0.1)',
                            color: '#dc2626',
                            fontWeight: 700,
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          ⚠️ Report Reserve Shortage
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Calculation Summary Strip */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                      gap: 10,
                      marginTop: 14,
                      padding: 12,
                      borderRadius: 10,
                      background: 'rgba(15,23,42,0.03)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Customer To Produce</div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>
                        {Number(item.customerProductionKg ?? item.remainingProductionKg ?? 0).toFixed(2)} kg
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        (Ordered {item.orderedKg} kg, Stock {item.reservedFromStockKg} kg)
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Fresh Reserve ({item.isPreferredOrigin ? '20 kg Target' : 'Non-Preferred'})
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: item.reserveDeficitKg > 0 ? '#d97706' : '#059669' }}>
                        {item.isPreferredOrigin
                          ? `Deficit ${Number(item.reserveDeficitKg ?? 0).toFixed(2)} kg`
                          : 'N/A (0 kg)'}
                      </div>
                      {item.isPreferredOrigin && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          Eligible Reserve: {Number(item.existingEligibleReserveKg ?? 0).toFixed(2)} / {Number(item.reserveTargetKg ?? 20).toFixed(0)} kg
                        </div>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Expected Yield / Loss</div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>
                        {item.expectedYieldPct}% / {item.expectedLossPct}%
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Loss: {Number(item.expectedTotalLossKg ?? 0).toFixed(2)} kg
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Green Input Required</div>
                      <div style={{ fontWeight: 900, fontSize: 15, color: '#059669' }}>
                        {Number(item.requiredGreenKg ?? 0).toFixed(2)} kg
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Target Roasted: {Number(item.targetRoastedKg ?? item.remainingProductionKg ?? 0).toFixed(2)} kg
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Available Green Stock</div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>{Number(item.availableGreenKg ?? 0).toFixed(2)} kg</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Shortage / Remaining</div>
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: 14,
                          color: item.shortageKg > 0 ? '#dc2626' : '#059669',
                        }}
                      >
                        {item.shortageKg > 0
                          ? `Shortage ${Number(item.shortageKg).toFixed(2)} kg`
                          : `Remaining ${Number(item.remainingGreenAfterKg ?? 0).toFixed(2)} kg`}
                      </div>
                    </div>
                  </div>

                  {/* Authoritative Customer + Reserve Breakdown Table */}
                  <div style={{ marginTop: 10, overflowX: 'auto' }}>
                    <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', textAlign: 'left' }}>
                          <th style={{ padding: '4px 8px' }}>Planning Component</th>
                          <th style={{ padding: '4px 8px', textAlign: 'right' }}>Roasted Target (kg)</th>
                          <th style={{ padding: '4px 8px', textAlign: 'right' }}>Expected Loss (kg)</th>
                          <th style={{ padding: '4px 8px', textAlign: 'right' }}>Green Input Required (kg)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <td style={{ padding: '4px 8px' }}>Customer demand to produce</td>
                          <td style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 700 }}>
                            {Number(item.customerProductionKg ?? item.remainingProductionKg ?? 0).toFixed(2)}
                          </td>
                          <td style={{ padding: '4px 8px', textAlign: 'right', color: 'var(--text-muted)' }}>
                            {Number(item.expectedCustomerLossKg ?? 0).toFixed(2)}
                          </td>
                          <td style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 700 }}>
                            {Number(item.customerGreenKg ?? item.requiredGreenKg ?? 0).toFixed(2)}
                          </td>
                        </tr>
                        {item.isPreferredOrigin && (
                          <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ padding: '4px 8px' }}>Fresh reserve replenishment ({item.origin?.name})</td>
                            <td style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 700 }}>
                              {Number(item.reserveReplenishmentTargetKg ?? 0).toFixed(2)}
                            </td>
                            <td style={{ padding: '4px 8px', textAlign: 'right', color: 'var(--text-muted)' }}>
                              {Number(item.expectedReserveLossKg ?? 0).toFixed(2)}
                            </td>
                            <td style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 700 }}>
                              {Number(item.reserveGreenKg ?? 0).toFixed(2)}
                            </td>
                          </tr>
                        )}
                        <tr style={{ fontWeight: 800, background: 'rgba(16,185,129,0.06)' }}>
                          <td style={{ padding: '5px 8px' }}>Total planned production ({item.expectedYieldPct}% yield)</td>
                          <td style={{ padding: '5px 8px', textAlign: 'right' }}>
                            {Number(item.targetRoastedKg ?? item.remainingProductionKg ?? 0).toFixed(2)}
                          </td>
                          <td style={{ padding: '5px 8px', textAlign: 'right' }}>
                            {Number(item.expectedTotalLossKg ?? 0).toFixed(2)}
                          </td>
                          <td style={{ padding: '5px 8px', textAlign: 'right', color: '#059669' }}>
                            {Number(item.requiredGreenKg ?? 0).toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Cancelled handover notice (ready for Storekeeper re-dispatch) */}
                  {!item.activeHandover && (item.handoverHistory || []).some((h: any) => h.status === 'CANCELLED') && (() => {
                    const lastCancelled = (item.handoverHistory || []).find((h: any) => h.status === 'CANCELLED');
                    return (
                      <div
                        style={{
                          marginTop: 10,
                          padding: '9px 12px',
                          borderRadius: 8,
                          background: 'rgba(245,158,11,0.1)',
                          border: '1px solid rgba(245,158,11,0.35)',
                          color: '#d97706',
                          fontSize: 12,
                        }}
                      >
                        <strong>↩️ Previous Handover {lastCancelled.handoverNo} Cancelled:</strong>{' '}
                        {lastCancelled.resolutionNotes || 'Green coffee reservation was released back to available stock.'}{' '}
                        You can prepare and dispatch a new handover below.
                      </div>
                    );
                  })()}

                  {/* Active handover banner if dispatched / discrepancy / verified */}
                  {item.activeHandover && (
                    <div
                      style={{
                        marginTop: 10,
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: 'rgba(59,130,246,0.08)',
                        fontSize: 12.5,
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <span>
                        <strong>Handover {item.activeHandover.handoverNo}</strong> · Sent:{' '}
                        <strong>{item.activeHandover.dispatchedWeightKg} kg</strong>
                        {item.activeHandover.receivedWeightKg != null && (
                          <>
                            {' '}
                            · Roaster Weighed: <strong>{item.activeHandover.receivedWeightKg} kg</strong> (Diff:{' '}
                            {item.activeHandover.weightDifferenceKg} kg)
                          </>
                        )}
                        {item.activeHandover.roaster?.name && (
                          <> · Recipient: <strong>{item.activeHandover.roaster.name}</strong></>
                        )}
                        {item.activeHandover.roasting_job?.jobNo && (
                          <> · Unlocked Job: <strong>{item.activeHandover.roasting_job.jobNo}</strong></>
                        )}
                      </span>
                      <span>
                        Lots:{' '}
                        {(item.activeHandover.lots || [])
                          .map((l: any) => `${l.inventory_lot?.lotNo} (${l.quantityKg} kg)`)
                          .join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: RETURNED FOR CORRECTION */}
      {tab === 'returned' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {returnedItems.length === 0 ? (
            <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
              No handovers currently returned for correction.
            </div>
          ) : (
            returnedItems.map((h: any) => {
              const plan = h.recalculatedPlan;
              return (
                <div
                  key={h.id}
                  className="card"
                  style={{
                    padding: 18,
                    border: '2px solid rgba(245,158,11,0.55)',
                    background: 'rgba(245,158,11,0.03)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 15, fontFamily: 'monospace' }}>{h.handoverNo}</strong>
                        <span style={{ padding: '2px 9px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: 'rgba(245,158,11,0.2)', color: '#b45309' }}>
                          ↩️ Returned for Correction (Rev #{h.returnCount || 1})
                        </span>
                        {!h.order && (
                          <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 10.5, fontWeight: 800, background: 'rgba(16,185,129,0.16)', color: '#059669' }}>
                            🛡️ Standalone Reserve
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 13, marginTop: 4, color: 'var(--text-2)' }}>
                        <strong>Context:</strong> {h.order ? `${h.order.orderNo} (${h.order.customers?.name || 'Customer'})` : 'Standalone Reserve Replenishment'} ·{' '}
                        <strong>Spec:</strong> {h.coffee_origins?.name} — {h.roastLevel} — {h.productForm}
                      </div>
                    </div>

                    <button
                      onClick={() => openEditReturnedModal(h)}
                      style={{
                        padding: '9px 16px',
                        borderRadius: 8,
                        border: 'none',
                        background: 'linear-gradient(135deg,#d97706,#f59e0b)',
                        color: '#fff',
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      ✏️ Edit &amp; Correct Handover
                    </button>
                  </div>

                  {/* Roaster Return Reason */}
                  <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', fontSize: 12.5 }}>
                    <div style={{ fontWeight: 800, color: '#dc2626' }}>
                      Roaster Return Reason ({h.returned_by?.name || 'Head Roaster'} · {h.returnedAt ? new Date(h.returnedAt).toLocaleString() : ''}):
                    </div>
                    <div style={{ marginTop: 4, color: 'var(--text-1)' }}>{h.returnReason}</div>
                  </div>

                  {/* Original vs Recalculated Summary */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 12, padding: 10, borderRadius: 8, background: 'rgba(15,23,42,0.03)', border: '1px solid var(--border)', fontSize: 12 }}>
                    <div>
                      <div style={{ color: 'var(--text-muted)' }}>Original Dispatched</div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#dc2626' }}>{Number(h.dispatchedWeightKg).toFixed(2)} kg</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)' }}>Authoritative Required Green</div>
                      <div style={{ fontWeight: 900, fontSize: 14, color: '#059669' }}>
                        {Number(plan?.requiredGreenKg ?? h.requiredGreenKg).toFixed(2)} kg
                      </div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)' }}>Target Roasted (Cust + Res)</div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>
                        {Number(plan?.targetRoastedKg ?? h.targetRoastedKg).toFixed(2)} kg
                      </div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)' }}>Previous Lots</div>
                      <div style={{ fontWeight: 700 }}>
                        {(h.lots || []).map((l: any) => `${l.inventory_lot?.lotNo} (${l.quantityKg} kg)`).join(', ')}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: STANDALONE FRESH RESERVE REPLENISHMENT */}
      {tab === 'reserve' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ padding: 16, overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>
                  🛡️ Preferred Origins — Fresh Roasted Reserve Status (20 kg Target Each)
                </h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Initiate standalone reserve replenishment when reserve stock is depleted and no customer order requires roasting.
                </div>
              </div>
              {reserveOverview?.summary && (
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)' }}>
                  Eligible: {Number(reserveOverview.summary.totalEligibleReserveKg || 0).toFixed(2)} / {Number(reserveOverview.summary.totalTargetKg || 100).toFixed(0)} kg · In-Flight: {Number(reserveOverview.summary.totalInFlightKg || 0).toFixed(2)} kg · Effective Deficit: <span style={{ color: reserveOverview.summary.totalEffectiveDeficitKg > 0 ? '#dc2626' : '#059669' }}>{Number(reserveOverview.summary.totalEffectiveDeficitKg || 0).toFixed(2)} kg</span>
                </div>
              )}
            </div>

            <table className="data-table" style={{ width: '100%', fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th>Origin</th>
                  <th style={{ textAlign: 'right' }}>Target (kg)</th>
                  <th style={{ textAlign: 'right' }}>Eligible Reserve (kg)</th>
                  <th style={{ textAlign: 'right' }}>Outstanding Replenishment (kg)</th>
                  <th style={{ textAlign: 'right' }}>Effective Deficit (kg)</th>
                  <th style={{ textAlign: 'right' }}>Oldest Lot Age</th>
                  <th>Status &amp; Active Jobs</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(reserveOverview?.origins || []).map((o: any) => {
                  const badge =
                    o.status === 'HEALTHY'
                      ? { bg: 'rgba(16,185,129,0.16)', color: '#059669', label: 'HEALTHY' }
                      : o.status === 'REPLENISHING'
                        ? { bg: 'rgba(59,130,246,0.16)', color: '#2563eb', label: 'REPLENISHING' }
                        : o.status === 'CRITICAL'
                          ? { bg: 'rgba(220,38,38,0.16)', color: '#dc2626', label: 'CRITICAL' }
                          : { bg: 'rgba(245,158,11,0.16)', color: '#d97706', label: 'LOW' };
                  return (
                    <tr key={o.originId}>
                      <td>
                        <strong>{o.originName}</strong>{' '}
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({o.originCode})</span>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{Number(o.reserveTargetKg).toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{Number(o.currentEligibleReserveKg).toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: o.outstandingReplenishmentKg > 0 ? '#2563eb' : 'var(--text-muted)' }}>
                        {Number(o.outstandingReplenishmentKg || 0).toFixed(2)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 900, color: o.effectiveDeficitKg > 0.01 ? '#dc2626' : '#059669' }}>
                        {Number(o.effectiveDeficitKg || 0).toFixed(2)}
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {o.oldestLotAgeDays != null ? `${o.oldestLotAgeDays}d` : '—'}
                      </td>
                      <td>
                        <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: badge.bg, color: badge.color }}>
                          {badge.label}
                        </span>
                        {(o.activeReplenishments || []).map((ar: any) => (
                          <div key={ar.id} style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                            {ar.handoverNo} ({ar.roastLevel}) · {ar.reserveTargetRoastedKg} kg · {ar.status}
                            {ar.roastingJobNo ? ` · 🔥 ${ar.roastingJobNo} (${ar.roastingJobStatus})` : ''}
                          </div>
                        ))}
                      </td>
                      <td>
                        {o.effectiveDeficitKg > 0.01 ? (
                          <button
                            onClick={() => openReserveReplenishModal(o)}
                            style={{
                              padding: '7px 12px',
                              borderRadius: 8,
                              border: 'none',
                              background: 'linear-gradient(135deg,#d97706,#f59e0b)',
                              color: '#fff',
                              fontWeight: 800,
                              fontSize: 12,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            🛡️ Replenish Reserve
                          </button>
                        ) : (
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {o.status === 'REPLENISHING' ? 'Replenishment Active' : 'Target Met ✓'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Standalone Reserve Replenishment History */}
          <div className="card" style={{ padding: 16, overflowX: 'auto' }}>
            <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 800 }}>
              📜 Standalone Reserve Replenishment History
            </h4>
            {(reserveOverview?.recentReplenishmentHistory || []).length === 0 ? (
              <div style={{ padding: 16, fontSize: 12.5, color: 'var(--text-muted)' }}>
                No standalone reserve replenishments recorded yet.
              </div>
            ) : (
              <table className="data-table" style={{ width: '100%', fontSize: 12 }}>
                <thead>
                  <tr>
                    <th>Handover #</th>
                    <th>Origin &amp; Roast</th>
                    <th style={{ textAlign: 'right' }}>Target (kg)</th>
                    <th style={{ textAlign: 'right' }}>Green Dispatched (kg)</th>
                    <th>Handover Status</th>
                    <th>Roasting Job / Actual Output</th>
                  </tr>
                </thead>
                <tbody>
                  {(reserveOverview?.recentReplenishmentHistory || []).map((rh: any) => {
                    const st = STATUS_STYLE[rh.status] || STATUS_STYLE.DISPATCHED;
                    return (
                      <tr key={rh.id}>
                        <td>
                          <strong>{rh.handoverNo}</strong>
                          <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                            {new Date(rh.dispatchedAt).toLocaleString()}
                          </div>
                        </td>
                        <td>{rh.coffee_origins?.name} · {rh.roastLevel}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{Number(rh.reserveTargetRoastedKg).toFixed(2)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{Number(rh.dispatchedWeightKg).toFixed(2)}</td>
                        <td>
                          <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 10.5, fontWeight: 800, background: st.bg, color: st.color }}>
                            {st.label}
                          </span>
                        </td>
                        <td>
                          {rh.roasting_job ? (
                            <span>
                              🔥 {rh.roasting_job.jobNo} ({rh.roasting_job.status})
                              {rh.roasting_job.status === 'COMPLETED' && (
                                <> · Output: <strong>{Number(rh.roasting_job.reserveProducedKg || 0).toFixed(2)} kg</strong></>
                              )}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Awaiting Verification</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: HANDOVER & VERIFICATION TRACKER */}
      {tab === 'handovers' && (
        <div className="card" style={{ padding: 16, overflowX: 'auto' }}>
          {handovers.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
              No green coffee handovers recorded yet.
            </div>
          ) : (
            <table className="data-table" style={{ width: '100%', fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th>Handover #</th>
                  <th>Order &amp; Spec</th>
                  <th>Lots Sent</th>
                  <th>Storekeeper Sent</th>
                  <th>Roaster Weighed</th>
                  <th>Diff / Tol.</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {handovers.map((h) => {
                  const st = STATUS_STYLE[h.status] || STATUS_STYLE.DISPATCHED;
                  return (
                    <tr key={h.id}>
                      <td>
                        <strong>{h.handoverNo}</strong>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {new Date(h.dispatchedAt).toLocaleString()}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong>{h.order?.orderNo || '🛡️ Standalone Reserve'}</strong>
                          {h.isUrgent && (
                            <span style={{ fontSize: 10, fontWeight: 800, color: '#dc2626' }}>🚨 URGENT</span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {h.coffee_origins?.name} · {h.roastLevel} · {h.productForm} (Target {h.targetRoastedKg} kg roasted)
                        </div>
                      </td>
                      <td>
                        {(h.lots || []).map((l: any) => `${l.inventory_lot?.lotNo} (${l.quantityKg} kg)`).join(', ')}
                      </td>
                      <td>
                        <strong>{Number(h.dispatchedWeightKg).toFixed(2)} kg</strong>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.storekeeper?.name}</div>
                      </td>
                      <td>
                        {h.receivedWeightKg != null ? (
                          <>
                            <strong>{Number(h.receivedWeightKg).toFixed(2)} kg</strong>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.roaster?.name || 'Head Roaster'}</div>
                          </>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Pending weighing</span>
                        )}
                      </td>
                      <td>
                        {h.weightDifferenceKg != null
                          ? `${h.weightDifferenceKg > 0 ? '+' : ''}${Number(h.weightDifferenceKg).toFixed(2)} kg (±${h.toleranceKg})`
                          : `±${h.toleranceKg} kg`}
                      </td>
                      <td>
                        <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: st.bg, color: st.color }}>
                          {st.label}
                        </span>
                        {h.roasting_job?.jobNo && (
                          <div style={{ fontSize: 11, marginTop: 3 }}>🔥 {h.roasting_job.jobNo}</div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {h.status === 'DISCREPANCY' && isManager && (
                            <button
                              onClick={() => {
                                setResolveTarget(h);
                                setResolveOutcome('ACCEPT_ROASTER_WEIGHT');
                                setAuthorizedWeightKg(String(h.receivedWeightKg || h.dispatchedWeightKg));
                                setResolveReason('');
                                setResolveNotes('');
                              }}
                              style={{
                                padding: '5px 10px',
                                borderRadius: 6,
                                border: 'none',
                                background: '#dc2626',
                                color: '#fff',
                                fontWeight: 700,
                                fontSize: 11.5,
                                cursor: 'pointer',
                              }}
                            >
                              🔧 Resolve Discrepancy
                            </button>
                          )}
                          {h.status === 'DISPATCHED' && (
                            <button
                              onClick={() => handleCancelHandover(h.id)}
                              disabled={saving}
                              style={{
                                padding: '5px 10px',
                                borderRadius: 6,
                                border: '1px solid var(--border)',
                                background: 'transparent',
                                color: 'var(--text-1)',
                                fontWeight: 600,
                                fontSize: 11.5,
                                cursor: 'pointer',
                              }}
                            >
                              Cancel Handover
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* PREPARE, WEIGH & SEND GREEN COFFEE MODAL */}
      <Modal
        open={!!prepTarget}
        onClose={() => setPrepTarget(null)}
        title={`⚖️ Prepare & Weigh Green Coffee — ${prepTarget?.orderNo || ''}`}
        width={680}
      >
        {prepTarget && (
          <form onSubmit={handleDispatchSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 13 }}>
              <strong>Customer:</strong> {prepTarget.customer?.name} ·{' '}
              <strong>Coffee:</strong> {prepTarget.origin?.name} — {prepTarget.roastLevel} — {prepTarget.productForm}
            </div>

            {/* Structured ERP Calculation Table */}
            <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse', background: 'rgba(15,23,42,0.03)', borderRadius: 8 }}>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '7px 10px' }}>Customer demand to produce</td>
                  <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700 }}>
                    {Number(prepTarget.customerProductionKg ?? prepTarget.remainingProductionKg ?? 0).toFixed(2)} kg roasted → {Number(prepTarget.customerGreenKg ?? prepTarget.requiredGreenKg ?? 0).toFixed(2)} kg green
                  </td>
                </tr>
                {prepTarget.isPreferredOrigin && (
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '7px 10px' }}>Fresh reserve replenishment ({prepTarget.origin?.name})</td>
                    <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700 }}>
                      {Number(prepTarget.reserveReplenishmentTargetKg ?? 0).toFixed(2)} kg roasted → {Number(prepTarget.reserveGreenKg ?? 0).toFixed(2)} kg green
                    </td>
                  </tr>
                )}
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '7px 10px' }}>Expected roasting yield / loss</td>
                  <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700 }}>
                    {prepTarget.expectedYieldPct}% yield / {prepTarget.expectedLossPct}% loss ({Number(prepTarget.expectedTotalLossKg ?? 0).toFixed(2)} kg)
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '7px 10px' }}><strong>Total green coffee required</strong></td>
                  <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 900, color: '#059669' }}>
                    {Number(prepTarget.requiredGreenKg ?? 0).toFixed(2)} kg (for {Number(prepTarget.targetRoastedKg ?? prepTarget.remainingProductionKg ?? 0).toFixed(2)} kg roasted)
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '7px 10px' }}>Available QC-approved green stock</td>
                  <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700 }}>{Number(prepTarget.availableGreenKg ?? 0).toFixed(2)} kg</td>
                </tr>
                <tr>
                  <td style={{ padding: '7px 10px' }}>Projected green stock remaining after handover</td>
                  <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: modalInsufficientGreen ? '#dc2626' : '#059669' }}>
                    {modalRemainingAfter.toFixed(2)} kg {modalInsufficientGreen ? '(INSUFFICIENT GREEN STOCK!)' : '(Stock OK ✓)'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Green Coffee Lot Selection */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                Select Eligible {prepTarget.origin?.name} GREEN Lots (FIFO) — Total Allocated: <strong>{modalAllocatedSum.toFixed(2)} kg</strong>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(prepTarget.eligibleGreenLots || []).map((lot: any) => (
                  <div
                    key={lot.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div>
                      <strong>{lot.lotNo}</strong> · Grade {lot.grade || 'STANDARD'} · {lot.warehouses?.name || 'Warehouse'}
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        Available: {Number(lot.availableWeightKg).toFixed(2)} kg
                      </div>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={lot.availableWeightKg}
                      className="form-input"
                      style={{ width: 120 }}
                      value={lotAllocs[lot.id] ?? 0}
                      onChange={(e) => updateLotAlloc(lot.id, Number(e.target.value))}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Actual Weighed Quantity (kg) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  className="form-input"
                  value={dispatchedWeightKg}
                  onChange={(e) => setDispatchedWeightKg(Number(e.target.value))}
                />
                {modalWeightMismatch && (
                  <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3 }}>
                    Must be within ±{policy.toleranceKg} kg of allocated lot weight ({modalAllocatedSum.toFixed(2)} kg).
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Destination: Head Roaster
                </label>
                <select
                  className="form-input"
                  value={selectedRoasterId}
                  onChange={(e) => setSelectedRoasterId(e.target.value)}
                >
                  {roasters.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.email})
                    </option>
                  ))}
                  {roasters.length === 0 && <option value="">Head Roaster Role Queue</option>}
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                Storekeeper Preparation / Scale Notes
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Verified jute bags sealed & labeled for batch prep"
                value={prepNotes}
                onChange={(e) => setPrepNotes(e.target.value)}
              />
            </div>

            <SubmitBtn loading={saving} label="🚚 Weigh & Send Green Coffee to Head Roaster" />
          </form>
        )}
      </Modal>

      {/* MANAGER DISCREPANCY RESOLUTION MODAL */}
      <Modal
        open={!!resolveTarget}
        onClose={() => setResolveTarget(null)}
        title={`🔧 Resolve Handover Discrepancy — ${resolveTarget?.handoverNo || ''}`}
        width={560}
      >
        {resolveTarget && (
          <form onSubmit={handleResolveSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(220,38,38,0.08)', fontSize: 13 }}>
              <div><strong>Order:</strong> {resolveTarget.order?.orderNo} ({resolveTarget.coffee_origins?.name})</div>
              <div><strong>Storekeeper Sent:</strong> {resolveTarget.dispatchedWeightKg} kg</div>
              <div><strong>Head Roaster Received:</strong> {resolveTarget.receivedWeightKg} kg</div>
              <div><strong>Difference:</strong> {resolveTarget.weightDifferenceKg} kg</div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Resolution Outcome</label>
              <select
                className="form-input"
                value={resolveOutcome}
                onChange={(e) => {
                  const val = e.target.value as any;
                  setResolveOutcome(val);
                  if (val === 'ACCEPT_ROASTER_WEIGHT') {
                    setAuthorizedWeightKg(String(resolveTarget.receivedWeightKg || resolveTarget.dispatchedWeightKg));
                  } else if (val === 'RECOUNT_CONFIRMED') {
                    setAuthorizedWeightKg(String(resolveTarget.dispatchedWeightKg));
                  }
                }}
              >
                <option value="ACCEPT_ROASTER_WEIGHT">Accept Roaster Weight &amp; Reconcile Reserve</option>
                <option value="RECOUNT_CONFIRMED">Confirm Storekeeper Weight (Recount Verified)</option>
                <option value="RETURN_TO_STOREKEEPER">Return to Storekeeper &amp; Release Reservation</option>
              </select>
            </div>

            {resolveOutcome !== 'RETURN_TO_STOREKEEPER' && (
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Authorized Green Weight (kg)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  className="form-input"
                  value={authorizedWeightKg}
                  onChange={(e) => setAuthorizedWeightKg(e.target.value)}
                />
              </div>
            )}

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Mandatory Resolution Reason (min 5 chars) *</label>
              <input
                type="text"
                required
                minLength={5}
                className="form-input"
                placeholder="Explain physical recount or variance authorization"
                value={resolveReason}
                onChange={(e) => setResolveReason(e.target.value)}
              />
            </div>

            <SubmitBtn loading={saving} label="Confirm Resolution" />
          </form>
        )}
      </Modal>

      {/* STANDALONE RESERVE REPLENISHMENT MODAL */}
      <Modal
        open={!!reserveTargetOrigin}
        onClose={() => { setReserveTargetOrigin(null); setReservePreview(null); }}
        title={`🛡️ Standalone Reserve Replenishment — ${reserveTargetOrigin?.originName || ''}`}
        width={680}
      >
        {reserveTargetOrigin && (
          <form onSubmit={handleReserveReplenishSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Roast Level *
                </label>
                <select
                  className="form-input"
                  value={reserveRoastLevel}
                  onChange={(e) => {
                    const rl = e.target.value;
                    setReserveRoastLevel(rl);
                    fetchReservePreview(reserveTargetOrigin.originId, rl);
                  }}
                >
                  <option value="LIGHT">LIGHT</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="MEDIUM_DARK">MEDIUM_DARK</option>
                  <option value="DARK">DARK</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Destination: Head Roaster
                </label>
                <select
                  className="form-input"
                  value={reserveRoasterId}
                  onChange={(e) => setReserveRoasterId(e.target.value)}
                >
                  {roasters.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.email})</option>
                  ))}
                  {roasters.length === 0 && <option value="">Head Roaster Role Queue</option>}
                </select>
              </div>
            </div>

            {reservePreviewLoading ? (
              <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>
                Calculating reserve deficit &amp; yield requirements...
              </div>
            ) : reservePreview ? (
              <>
                <table style={{ width: '100%', fontSize: 12.5, borderCollapse: 'collapse', background: 'rgba(15,23,42,0.03)', borderRadius: 8 }}>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '6px 10px' }}>Origin Reserve Target</td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}>{Number(reservePreview.reserveTargetKg).toFixed(2)} kg</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '6px 10px' }}>Existing Eligible Reserve / Outstanding</td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}>
                        {Number(reservePreview.existingEligibleReserveKg).toFixed(2)} kg / {Number(reservePreview.outstandingReplenishmentKg).toFixed(2)} kg
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '6px 10px' }}>Net Effective Reserve Deficit (Roasted Target)</td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 800, color: '#d97706' }}>
                        {Number(reservePreview.netDeficitKg).toFixed(2)} kg
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '6px 10px' }}>Configured Roast Yield / Expected Loss</td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}>
                        {reservePreview.expectedYieldPct}% yield / {reservePreview.expectedLossPct}% ({Number(reservePreview.expectedLossKg).toFixed(2)} kg)
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '6px 10px' }}><strong>Green Coffee Input Required</strong></td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 900, color: '#059669' }}>
                        {Number(reservePreview.requiredGreenKg).toFixed(2)} kg
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: '6px 10px' }}>Available QC-Approved Green Stock</td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: reservePreview.shortageKg > 0 ? '#dc2626' : '#059669' }}>
                        {Number(reservePreview.availableGreenKg).toFixed(2)} kg {reservePreview.shortageKg > 0 ? `(Shortage ${Number(reservePreview.shortageKg).toFixed(2)} kg)` : ''}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                    Select Green Coffee Lots (FIFO · {reservePreview.origin?.name})
                  </div>
                  {(reservePreview.eligibleGreenLots || []).length === 0 ? (
                    <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.1)', color: '#dc2626', fontSize: 12 }}>
                      No QC-approved green lots available for {reservePreview.origin?.name}.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
                      {(reservePreview.eligibleGreenLots || []).map((lot: any) => (
                        <div key={lot.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
                          <div style={{ fontSize: 12 }}>
                            <strong>{lot.lotNo}</strong> · Grade {lot.grade || '—'} · Avail: <strong>{Number(lot.availableWeightKg).toFixed(2)} kg</strong>
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={lot.availableWeightKg}
                            className="form-input"
                            style={{ width: 110 }}
                            value={reserveLotAllocs[lot.id] ?? 0}
                            onChange={(e) => updateReserveLotAlloc(lot.id, Number(e.target.value))}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                    Actual Weighed Quantity (kg) * (Tolerance ±{policy.toleranceKg} kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    className="form-input"
                    value={reserveDispatchedKg}
                    onChange={(e) => setReserveDispatchedKg(Number(e.target.value))}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                    Storekeeper Preparation Notes
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Optional batch/scale notes for Head Roaster"
                    value={reserveNotes}
                    onChange={(e) => setReserveNotes(e.target.value)}
                  />
                </div>

                {reservePreview.isOperationPermitted && reservePreview.netDeficitKg > 0.01 ? (
                  <SubmitBtn
                    loading={saving}
                    label="⚖️ Weigh & Dispatch Reserve Replenishment"
                    onCancel={() => { setReserveTargetOrigin(null); setReservePreview(null); }}
                  />
                ) : (
                  <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.1)', color: '#dc2626', fontSize: 12.5, fontWeight: 700 }}>
                    {reservePreview.netDeficitKg <= 0.01
                      ? 'No effective reserve deficit remains for this origin.'
                      : `Insufficient green coffee (${Number(reservePreview.shortageKg || 0).toFixed(2)} kg short).`}
                  </div>
                )}
              </>
            ) : null}
          </form>
        )}
      </Modal>

      {/* EDIT & RESUBMIT RETURNED HANDOVER MODAL */}
      <Modal
        open={!!editReturnedTarget}
        onClose={() => setEditReturnedTarget(null)}
        title={`✏️ Edit & Resubmit Handover — ${editReturnedTarget?.handoverNo || ''}`}
        width={680}
      >
        {editReturnedTarget && (() => {
          const plan = editReturnedTarget.recalculatedPlan;
          const editAllocSum = Number(
            Object.values(editLotAllocs).reduce((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0).toFixed(2),
          );
          const editWeightMismatch = Math.abs(Number(editDispatchedKg || 0) - editAllocSum) > (policy.toleranceKg || 0.05);
          const editBelowRequired = editAllocSum + (policy.toleranceKg || 0.05) < Number(plan?.requiredGreenKg ?? editReturnedTarget.requiredGreenKg ?? 0);

          return (
            <form onSubmit={handleResubmitSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', fontSize: 12.5 }}>
                <strong>Return Reason:</strong> {editReturnedTarget.returnReason}
              </div>

              <table style={{ width: '100%', fontSize: 12.5, borderCollapse: 'collapse', background: 'rgba(15,23,42,0.03)', borderRadius: 8 }}>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '6px 10px' }}>Customer Demand / Reserve Replenishment</td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}>
                      {Number(plan?.customerProductionKg ?? editReturnedTarget.customerTargetRoastedKg ?? 0).toFixed(2)} kg + {Number(plan?.reserveReplenishmentTargetKg ?? editReturnedTarget.reserveTargetRoastedKg ?? 0).toFixed(2)} kg = {Number(plan?.targetRoastedKg ?? editReturnedTarget.targetRoastedKg).toFixed(2)} kg roasted
                    </td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '6px 10px' }}>Expected Yield / Loss</td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700 }}>
                      {plan?.expectedYieldPct ?? editReturnedTarget.expectedYieldPct}% yield / {plan?.expectedLossPct ?? editReturnedTarget.expectedLossPct}% loss
                    </td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '6px 10px' }}>Original Dispatched</td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: '#dc2626' }}>
                      {Number(editReturnedTarget.dispatchedWeightKg).toFixed(2)} kg
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '6px 10px' }}><strong>Required Green Input (Authoritative)</strong></td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 900, color: '#059669' }}>
                      {Number(plan?.requiredGreenKg ?? editReturnedTarget.requiredGreenKg).toFixed(2)} kg
                    </td>
                  </tr>
                </tbody>
              </table>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                  Correct Green Coffee Lot Allocations (FIFO · {editReturnedTarget.coffee_origins?.name})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 190, overflowY: 'auto' }}>
                  {(editReturnedTarget.eligibleGreenLots || []).map((lot: any) => (
                    <div key={lot.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 12 }}>
                        <strong>{lot.lotNo}</strong> · Grade {lot.grade || '—'} · Max Editable: <strong>{Number(lot.editableAvailableKg ?? lot.availableWeightKg).toFixed(2)} kg</strong>
                        {lot.heldByThisHandoverKg > 0 && (
                          <span style={{ color: '#2563eb', fontSize: 11 }}> (includes {lot.heldByThisHandoverKg} kg held here)</span>
                        )}
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={lot.editableAvailableKg ?? lot.availableWeightKg}
                        className="form-input"
                        style={{ width: 115 }}
                        value={editLotAllocs[lot.id] ?? 0}
                        onChange={(e) => updateEditLotAlloc(lot.id, Number(e.target.value))}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                    Corrected Weighed Quantity (kg) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    className="form-input"
                    value={editDispatchedKg}
                    onChange={(e) => setEditDispatchedKg(Number(e.target.value))}
                  />
                  {editWeightMismatch && (
                    <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3 }}>
                      Must match allocated lots ({editAllocSum.toFixed(2)} kg) within ±{policy.toleranceKg} kg.
                    </div>
                  )}
                  {editBelowRequired && (
                    <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3 }}>
                      Must be at least {Number(plan?.requiredGreenKg ?? editReturnedTarget.requiredGreenKg).toFixed(2)} kg.
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                    Destination: Head Roaster
                  </label>
                  <select
                    className="form-input"
                    value={editRoasterId}
                    onChange={(e) => setEditRoasterId(e.target.value)}
                  >
                    {roasters.map((r) => (
                      <option key={r.id} value={r.id}>{r.name} ({r.email})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Correction / Scale Notes
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Describe correction made (e.g. added 3.78 kg for reserve yield loss)"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>

              <SubmitBtn
                loading={saving}
                label="📤 Resubmit to Head Roaster"
                onCancel={() => setEditReturnedTarget(null)}
              />
            </form>
          );
        })()}
      </Modal>
    </div>
  );
}
