import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All Tasks' },
  { key: 'AWAITING_PREPARATION', label: 'Awaiting Prep' },
  { key: 'RETURNED_FOR_CORRECTION', label: 'Returned' },
  { key: 'SUBMITTED_FOR_REVIEW', label: 'Pending Review' },
  { key: 'PREPARATION_APPROVED', label: 'Approved (Assign Driver)' },
  { key: 'DRIVER_ASSIGNED', label: 'Awaiting Handover' },
  { key: 'HANDOVER_DISPUTED', label: 'Disputed Handover' },
  { key: 'HANDOVER_CONFIRMED', label: 'Handover Confirmed' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'POD_SUBMITTED', label: 'POD Submitted' },
  { key: 'CUSTOMER_ACCEPTED', label: 'Customer Accepted' },
  { key: 'COMPLETED', label: 'Completed' },
];

export default function FulfillmentWorkspacePage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role || '';
  const isStorekeeper = role === 'STORE_KEEPER';
  const isManager = ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'].includes(role);

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [section, setSection] = useState<'fulfillment' | 'discrepancies' | 'payment_review'>(
    initialTab === 'payment_review' ? 'payment_review' : initialTab === 'discrepancies' ? 'discrepancies' : 'fulfillment',
  );
  const [items, setItems] = useState<any[]>([]);
  const [paymentSubs, setPaymentSubs] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [pathFilter, setPathFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Storekeeper Preparation Modal
  const [prepTarget, setPrepTarget] = useState<any | null>(null);
  const [eligibleLots, setEligibleLots] = useState<any[]>([]);
  const [loadingLots, setLoadingLots] = useState(false);
  const [prepForm, setPrepForm] = useState({
    grossWeightKg: '',
    tareWeightKg: '0',
    netWeightKg: '',
    bagCount: '1',
    bagDetails: '',
    notes: '',
  });
  const [lotInputs, setLotInputs] = useState<Record<string, string>>({});
  const [prepPhotos, setPrepPhotos] = useState<File[]>([]);

  // Manager Review Modal
  const [reviewTarget, setReviewTarget] = useState<any | null>(null);
  const [reviewReason, setReviewReason] = useState('');

  // Assign Driver Modal
  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [assignForm, setAssignForm] = useState({
    driverId: '',
    vehicleNo: '',
    scheduledDate: '',
    deliveryAddress: '',
    notes: '',
  });

  // Discrepancy Resolution Modal
  const [discTarget, setDiscTarget] = useState<any | null>(null);
  const [discForm, setDiscForm] = useState({
    outcome: 'ACCEPT_DRIVER_WEIGHT',
    authorizedQtyKg: '',
    reason: '',
    notes: '',
  });

  // Payment Review Modal
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payBankId, setPayBankId] = useState('');
  const [payReason, setPayReason] = useState('');
  const [payNotes, setPayNotes] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'payment_review' || t === 'discrepancies' || t === 'fulfillment') {
      setSection(t);
    }
  }, [searchParams]);

  useEffect(() => {
    loadAll();
  }, [statusFilter, pathFilter]);

  async function loadAll() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (pathFilter !== 'ALL') params.set('pathType', pathFilter);
      if (search.trim()) params.set('search', search.trim());

      const reqs: Promise<any>[] = [
        api.get(`/fulfillment/queue?${params.toString()}`).catch(() => ({ data: { data: [] } })),
      ];
      if (isManager) {
        reqs.push(api.get('/delivery/drivers').catch(() => ({ data: { data: [] } })));
        reqs.push(api.get('/fulfillment/payment-submissions').catch(() => ({ data: { data: [] } })));
        reqs.push(api.get('/banking/accounts').catch(() => ({ data: { data: [] } })));
      }
      const [qRes, dRes, pRes, bRes] = await Promise.all(reqs);
      setItems(Array.isArray(qRes.data?.data) ? qRes.data.data : []);
      if (dRes) setDrivers(Array.isArray(dRes.data?.data) ? dRes.data.data : []);
      if (pRes) setPaymentSubs(Array.isArray(pRes.data?.data) ? pRes.data.data : []);
      if (bRes) {
        const banks = Array.isArray(bRes.data?.data) ? bRes.data.data : [];
        setBankAccounts(banks);
        if (banks.length > 0 && !payBankId) setPayBankId(banks[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  async function openPrepModal(item: any) {
    setPrepTarget(item);
    setErrorMsg(null);
    setPrepPhotos([]);
    setPrepForm({
      grossWeightKg: item.grossWeightKg ? String(item.grossWeightKg) : '',
      tareWeightKg: item.tareWeightKg !== null && item.tareWeightKg !== undefined ? String(item.tareWeightKg) : '0',
      netWeightKg: item.netWeightKg ? String(item.netWeightKg) : String(item.orderedQtyKg || ''),
      bagCount: item.bagCount ? String(item.bagCount) : '1',
      bagDetails: item.bagDetails || '',
      notes: item.prepNotes || '',
    });

    setEligibleLots([]);
    setLotInputs({});
    setLoadingLots(true);
    try {
      const res = await api.get(`/fulfillment/${item.id}/eligible-lots`);
      const lots = Array.isArray(res.data?.data) ? res.data.data : [];
      setEligibleLots(lots);
      const initialAlloc: Record<string, string> = {};
      if (Array.isArray(item.lotAllocations) && item.lotAllocations.length > 0) {
        for (const a of item.lotAllocations) initialAlloc[a.lotId] = String(a.quantityKg);
      } else {
        for (const l of lots) {
          if (l.reservedForThisOrderKg > 0) initialAlloc[l.id] = String(l.reservedForThisOrderKg);
        }
      }
      setLotInputs(initialAlloc);
    } catch {
      setEligibleLots([]);
    } finally {
      setLoadingLots(false);
    }
  }

  function handleGrossOrTareChange(field: 'grossWeightKg' | 'tareWeightKg', val: string) {
    const next = { ...prepForm, [field]: val };
    const g = parseFloat(next.grossWeightKg);
    const t = parseFloat(next.tareWeightKg || '0');
    if (Number.isFinite(g) && g > 0 && Number.isFinite(t) && t >= 0) {
      next.netWeightKg = Math.max(0, Number((g - t).toFixed(2))).toString();
    }
    setPrepForm(next);
  }

  async function handleSubmitPrep(e: React.FormEvent) {
    e.preventDefault();
    if (!prepTarget) return;
    setErrorMsg(null);

    const lotAllocations = Object.entries(lotInputs)
      .map(([lotId, qty]) => ({ lotId, quantityKg: parseFloat(qty) }))
      .filter((a) => Number.isFinite(a.quantityKg) && a.quantityKg > 0);

    if (lotAllocations.length === 0) {
      setErrorMsg('Allocate weight from at least one eligible inventory lot.');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('preparedQtyKg', prepForm.netWeightKg);
      if (prepForm.grossWeightKg) fd.append('grossWeightKg', prepForm.grossWeightKg);
      if (prepForm.tareWeightKg) fd.append('tareWeightKg', prepForm.tareWeightKg);
      fd.append('netWeightKg', prepForm.netWeightKg);
      fd.append('bagCount', prepForm.bagCount);
      if (prepForm.bagDetails) fd.append('bagDetails', prepForm.bagDetails);
      if (prepForm.notes) fd.append('notes', prepForm.notes);
      fd.append('lotAllocations', JSON.stringify(lotAllocations));
      for (const f of prepPhotos) fd.append('photos', f);

      await api.post(`/fulfillment/${prepTarget.id}/submit-preparation`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPrepTarget(null);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to submit preparation');
    } finally {
      setSaving(false);
    }
  }

  async function handleReview(decision: 'APPROVE' | 'RETURN' | 'REJECT') {
    if (!reviewTarget) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      await api.post(`/fulfillment/${reviewTarget.id}/review`, {
        decision,
        reason: reviewReason || undefined,
      });
      setReviewTarget(null);
      setReviewReason('');
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Review action failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignDriver(e: React.FormEvent) {
    e.preventDefault();
    if (!assignTarget || saving) return;
    if (assignForm.scheduledDate) {
      const y = new Date(assignForm.scheduledDate).getUTCFullYear();
      if (Number.isNaN(y) || y < 2000 || y > 2100) {
        setErrorMsg('Scheduled date must have a valid year between 2000 and 2100.');
        return;
      }
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      await api.post(`/fulfillment/${assignTarget.id}/assign-driver`, assignForm);
      setAssignTarget(null);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Driver assignment failed');
      loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleResolveDiscrepancy(e: React.FormEvent) {
    e.preventDefault();
    if (!discTarget) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      await api.post(`/fulfillment/discrepancies/${discTarget.id}/resolve`, {
        outcome: discForm.outcome,
        authorizedQtyKg: discForm.authorizedQtyKg ? Number(discForm.authorizedQtyKg) : undefined,
        reason: discForm.reason,
        notes: discForm.notes || undefined,
      });
      setDiscTarget(null);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to resolve discrepancy');
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewPayment(decision: 'APPROVE' | 'RETURN' | 'REJECT') {
    if (!payTarget) return;
    if (decision === 'APPROVE' && !payBankId) {
      setErrorMsg('Please select the receiving company bank/cash account.');
      return;
    }
    setErrorMsg(null);
    setSuccessBanner(null);
    setSaving(true);
    try {
      const res = await api.post(`/fulfillment/payment-submissions/${payTarget.id}/review`, {
        decision,
        bankAccountId: decision === 'APPROVE' ? payBankId : undefined,
        reason: payReason || undefined,
        notes: payNotes || undefined,
      });
      const d = res.data?.data;
      if (decision === 'APPROVE' && d?.paymentTransaction) {
        setSuccessBanner(
          `Payment ${d.paymentTransaction.paymentNo} (ETB ${Number(d.paymentTransaction.amount).toLocaleString()}) verified & posted via ${d.bankTransaction?.transactionNo || 'BankTx'}. Bank balance: ETB ${Number(d.bankBalanceAfter || 0).toLocaleString()} · Receivable balance: ETB ${Number(d.receivableBalanceAfter || 0).toLocaleString()}.`,
        );
      } else {
        setSuccessBanner(`Payment submission ${payTarget.submissionNo} ${decision.toLowerCase()}ed.`);
      }
      setPayTarget(null);
      setPayReason('');
      setPayNotes('');
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Payment review failed');
    } finally {
      setSaving(false);
    }
  }

  const openDiscrepancies = items.flatMap((i) =>
    (i.discrepancies || []).filter((d: any) => d.status === 'OPEN').map((d: any) => ({ ...d, fulfillment: i })),
  );
  const pendingPayments = paymentSubs.filter((p) => p.status === 'PENDING_MANAGER_REVIEW');

  const allocatedSum = Object.values(lotInputs).reduce((s, v) => s + (parseFloat(v) || 0), 0);
  const netTarget = parseFloat(prepForm.netWeightKg) || 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800 }}>
            {isStorekeeper ? '📦 Warehouse Fulfillment & Weighing Workspace' : '📋 Order Fulfillment, Handover & Payment Verification'}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Direct Green Coffee preparation, roasted fulfillment, custody handover verification, discrepancy resolution &amp; receipt review
          </p>
        </div>
        {isManager && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => setSection('fulfillment')}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: section === 'fulfillment' ? '1px solid #6366f1' : '1px solid rgba(255,255,255,0.1)',
                background: section === 'fulfillment' ? 'rgba(99,102,241,0.16)' : 'transparent',
                color: section === 'fulfillment' ? '#818cf8' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              📦 Fulfillment Queue ({items.length})
            </button>
            <button
              onClick={() => setSection('discrepancies')}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: section === 'discrepancies' ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.1)',
                background: section === 'discrepancies' ? 'rgba(239,68,68,0.16)' : 'transparent',
                color: section === 'discrepancies' ? '#f87171' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              ⚠️ Discrepancies ({openDiscrepancies.length})
            </button>
            <button
              onClick={() => setSection('payment_review')}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: section === 'payment_review' ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.1)',
                background: section === 'payment_review' ? 'rgba(16,185,129,0.16)' : 'transparent',
                color: section === 'payment_review' ? '#34d399' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              🧾 Payment Receipts ({pendingPayments.length})
            </button>
          </div>
        )}
      </div>

      {/* SECTION 1: FULFILLMENT QUEUE */}
      {section === 'fulfillment' && (
        <>
          <div className="card" style={{ padding: '0.9rem', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="modal-input"
              placeholder="🔍 Search order #, fulfillment #, customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAll()}
              style={{ flex: 1, minWidth: 220 }}
            />
            <select className="modal-input modal-select" value={pathFilter} onChange={(e) => setPathFilter(e.target.value)} style={{ width: 190 }}>
              <option value="ALL">All Coffee Paths</option>
              <option value="GREEN_DIRECT">🌿 Green Coffee Direct</option>
              <option value="ROASTED_PRODUCTION">🔥 Roasted Production</option>
            </select>
            <select className="modal-input modal-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 220 }}>
              {STATUS_FILTERS.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
            <button onClick={loadAll} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', color: 'var(--text-primary)', fontWeight: 700, cursor: 'pointer' }}>
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading fulfillment tasks...</div>
          ) : items.length === 0 ? (
            <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No fulfillment tasks match the selected filters.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1rem' }}>
              {items.map((item) => {
                const ord = item.order;
                const lines = ord?.order_line_items || [];
                const origins = Array.from(new Set(lines.map((l: any) => l.coffee_origins?.name).filter(Boolean))).join(', ');
                const isGreen = item.pathType === 'GREEN_DIRECT';
                const canPrepare = isStorekeeper && ['AWAITING_PREPARATION', 'PREPARATION_IN_PROGRESS', 'RETURNED_FOR_CORRECTION'].includes(item.status);
                const canReview = isManager && item.status === 'SUBMITTED_FOR_REVIEW';
                const canAssign = isManager && item.status === 'PREPARATION_APPROVED';

                return (
                  <div key={item.id} className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#f59e0b', fontSize: 14 }}>{ord?.orderNo}</span>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: 6,
                            fontSize: 10,
                            fontWeight: 800,
                            background: isGreen ? 'rgba(16,185,129,0.16)' : 'rgba(249,115,22,0.16)',
                            color: isGreen ? '#34d399' : '#fb923c',
                          }}>
                            {isGreen ? '🌿 GREEN DIRECT' : '🔥 ROASTED'}
                          </span>
                          {ord?.isUrgent && (
                            <span style={{
                              padding: '2px 8px',
                              borderRadius: 99,
                              fontSize: 10,
                              fontWeight: 800,
                              background: 'rgba(239,68,68,0.2)',
                              color: '#f87171',
                              border: '1px solid rgba(239,68,68,0.45)',
                            }}>
                              🚨 URGENT
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>{ord?.customers?.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.fulfillmentNo} · {origins || 'Coffee'}</div>
                      </div>
                      <Badge status={item.status} />
                    </div>

                    <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', fontSize: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Ordered:</span>{' '}
                        <strong>{item.orderedQtyKg} kg</strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Prepared Net:</span>{' '}
                        <strong style={{ color: item.netWeightKg ? '#10b981' : 'var(--text-muted)' }}>
                          {item.netWeightKg ? `${item.netWeightKg} kg (${item.bagCount || 0} bags)` : 'Pending'}
                        </strong>
                      </div>
                      <div style={{ gridColumn: '1 / -1', color: 'var(--text-muted)' }}>
                        📍 {ord?.deliveryAddress || ord?.customers?.address || 'Customer address on file'}
                      </div>
                      {ord?.customerInstructions && (
                        <div style={{ gridColumn: '1 / -1', color: '#fbbf24' }}>
                          📝 Note: {ord.customerInstructions}
                        </div>
                      )}
                    </div>

                    {item.status === 'RETURNED_FOR_CORRECTION' && item.returnReason && (
                      <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', fontSize: 12, color: '#fca5a5' }}>
                        <strong>Returned by Manager:</strong> {item.returnReason}
                      </div>
                    )}

                    {item.delivery && (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>🚚 Driver: <strong>{item.delivery.users_delivery_records_driverIdTousers?.name || 'Assigned'}</strong></span>
                        <span>Handover: <strong>{item.delivery.handoverStatus}</strong></span>
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
                      {canPrepare && (
                        <button
                          onClick={() => openPrepModal(item)}
                          style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
                        >
                          ⚖️ {item.status === 'RETURNED_FOR_CORRECTION' ? 'Correct & Resubmit' : 'Weigh & Prepare'}
                        </button>
                      )}
                      {canReview && (
                        <button
                          onClick={() => { setReviewTarget(item); setReviewReason(''); setErrorMsg(null); }}
                          style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
                        >
                          🔍 Review Preparation
                        </button>
                      )}
                      {canAssign && (
                        <button
                          onClick={() => {
                            setAssignTarget(item);
                            setErrorMsg(null);
                            setAssignForm({
                              driverId: drivers[0]?.id || '',
                              vehicleNo: '',
                              scheduledDate: '',
                              deliveryAddress: ord?.deliveryAddress || ord?.customers?.address || '',
                              notes: '',
                            });
                          }}
                          style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
                        >
                          🚚 Assign Delivery Person
                        </button>
                      )}
                      {!canPrepare && !canReview && !canAssign && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '6px 0' }}>
                          {item.status === 'AWAITING_PRODUCTION'
                            ? '⏳ In Roasting / Packaging pipeline'
                            : item.status === 'SUBMITTED_FOR_REVIEW'
                              ? '⏳ Awaiting Manager review'
                              : `Current stage: ${item.status.replace(/_/g, ' ')}`}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* SECTION 2: DISCREPANCIES (MANAGER) */}
      {section === 'discrepancies' && isManager && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 800 }}>⚠️ Open Handover Weight Discrepancies</h3>
          {openDiscrepancies.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No open handover discrepancies.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {openDiscrepancies.map((d: any) => (
                <div key={d.id} style={{ padding: 14, borderRadius: 10, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 800, color: '#fca5a5' }}>{d.discrepancyNo} — {d.fulfillment?.order?.orderNo}</div>
                    <div style={{ fontSize: 13, marginTop: 4 }}>
                      Storekeeper Declared: <strong>{d.declaredWeightKg} kg</strong> · Driver Received: <strong>{d.receivedWeightKg} kg</strong> · Difference: <strong style={{ color: '#ef4444' }}>{d.differenceKg} kg</strong>
                    </div>
                    {d.explanation && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Driver Note: {d.explanation}</div>}
                  </div>
                  <button
                    onClick={() => {
                      setDiscTarget(d);
                      setErrorMsg(null);
                      setDiscForm({ outcome: 'ACCEPT_DRIVER_WEIGHT', authorizedQtyKg: String(d.receivedWeightKg), reason: '', notes: '' });
                    }}
                    style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: '#ef4444', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Investigate &amp; Resolve
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: PAYMENT RECEIPT VERIFICATION (MANAGER) */}
      {section === 'payment_review' && isManager && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 800 }}>🧾 Customer Payment Receipt Verification &amp; Posting</h3>
          {successBanner && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#34d399', fontSize: 13, fontWeight: 700, marginBottom: 12 }}>
              ✅ {successBanner}
            </div>
          )}
          {paymentSubs.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No customer payment submissions yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', fontSize: 11, color: 'var(--text-muted)' }}>
                    <th style={{ padding: 10 }}>Submission #</th>
                    <th style={{ padding: 10 }}>Customer &amp; Order</th>
                    <th style={{ padding: 10 }}>Submitted Amount</th>
                    <th style={{ padding: 10 }}>Method / Ref</th>
                    <th style={{ padding: 10 }}>Status</th>
                    <th style={{ padding: 10, textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentSubs.map((s) => (
                    <tr key={s.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', fontSize: 13 }}>
                      <td style={{ padding: 10, fontFamily: 'monospace', fontWeight: 700, color: '#818cf8' }}>{s.submissionNo}</td>
                      <td style={{ padding: 10 }}>
                        <div style={{ fontWeight: 700 }}>{s.customer?.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.order?.orderNo} · Inv: {s.receivable?.invoiceNo || '—'}</div>
                      </td>
                      <td style={{ padding: 10, fontWeight: 800, color: '#10b981' }}>ETB {Number(s.submittedAmount).toLocaleString()}</td>
                      <td style={{ padding: 10, fontSize: 12 }}>
                        <div>{s.paymentMethod}</div>
                        <div style={{ color: 'var(--text-muted)' }}>{s.bankReference || 'No ref'}</div>
                      </td>
                      <td style={{ padding: 10 }}><Badge status={s.status} /></td>
                      <td style={{ padding: 10, textAlign: 'right' }}>
                        {s.status === 'PENDING_MANAGER_REVIEW' ? (
                          <button
                            onClick={() => { setPayTarget(s); setPayReason(''); setPayNotes(''); setErrorMsg(null); }}
                            style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #6366f1', background: 'rgba(99,102,241,0.15)', color: '#818cf8', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                          >
                            🔍 Inspect Receipt &amp; Verify
                          </button>
                        ) : (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.reviewed_by?.name ? `Reviewed by ${s.reviewed_by.name}` : '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STOREKEEPER WEIGHING & PREPARATION MODAL */}
      <Modal open={!!prepTarget} onClose={() => setPrepTarget(null)} title={`Weigh & Prepare: ${prepTarget?.order?.orderNo || ''}`} icon="⚖️" width={680}>
        <form onSubmit={handleSubmitPrep} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.15)', color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}
          <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
            <span>Customer: <strong>{prepTarget?.order?.customers?.name}</strong></span>
            <span>Ordered Qty: <strong style={{ color: '#f59e0b' }}>{prepTarget?.orderedQtyKg} kg</strong></span>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Gross Weight (kg)</label>
              <input className="modal-input" type="number" step="0.01" min="0" value={prepForm.grossWeightKg} onChange={(e) => handleGrossOrTareChange('grossWeightKg', e.target.value)} placeholder="Total scale weight" />
            </div>
            <div className="modal-field">
              <label className="modal-label">Tare Weight (kg)</label>
              <input className="modal-input" type="number" step="0.01" min="0" value={prepForm.tareWeightKg} onChange={(e) => handleGrossOrTareChange('tareWeightKg', e.target.value)} placeholder="Sack/pallet weight" />
            </div>
            <div className="modal-field">
              <label className="modal-label">Net Coffee Weight (kg) *</label>
              <input className="modal-input" type="number" step="0.01" min="0.01" required value={prepForm.netWeightKg} onChange={(e) => setPrepForm({ ...prepForm, netWeightKg: e.target.value })} />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Number of Bags / Sacks *</label>
              <input className="modal-input" type="number" min="1" required value={prepForm.bagCount} onChange={(e) => setPrepForm({ ...prepForm, bagCount: e.target.value })} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Bag / Container Details</label>
              <input className="modal-input" value={prepForm.bagDetails} onChange={(e) => setPrepForm({ ...prepForm, bagDetails: e.target.value })} placeholder="e.g. 2 jute sacks, sealed" />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12, fontWeight: 700 }}>
              <span>Select Eligible Inventory Lots *</span>
              <span style={{ color: Math.abs(allocatedSum - netTarget) <= 0.1 ? '#10b981' : '#f59e0b' }}>
                Allocated: {allocatedSum.toFixed(2)} kg / Net: {netTarget.toFixed(2)} kg
              </span>
            </div>
            <div style={{ maxHeight: 170, overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {loadingLots ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: 8 }}>Loading eligible inventory lots...</div>
              ) : eligibleLots.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: 8 }}>No eligible lots found for this origin.</div>
              ) : eligibleLots.map((lot) => (
                <div key={lot.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 12, padding: '6px 8px', background: 'rgba(255,255,255,0.02)', borderRadius: 6 }}>
                  <div>
                    <strong style={{ fontFamily: 'monospace', color: '#818cf8' }}>{lot.lotNo}</strong> · {lot.coffee_origins?.name} ({lot.type})
                    <div style={{ color: 'var(--text-muted)' }}>Max for order: {lot.maxAllocatableForOrderKg} kg (Reserved: {lot.reservedForThisOrderKg} kg)</div>
                  </div>
                  <input
                    className="modal-input"
                    type="number"
                    step="0.01"
                    min="0"
                    max={lot.maxAllocatableForOrderKg}
                    placeholder="0 kg"
                    value={lotInputs[lot.id] || ''}
                    onChange={(e) => setLotInputs({ ...lotInputs, [lot.id]: e.target.value })}
                    style={{ width: 110 }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Preparation Notes</label>
              <input className="modal-input" value={prepForm.notes} onChange={(e) => setPrepForm({ ...prepForm, notes: e.target.value })} placeholder="Scale ticket #, condition..." />
            </div>
            <div className="modal-field">
              <label className="modal-label">Supporting Photos (Optional)</label>
              <input className="modal-input" type="file" multiple accept="image/*" onChange={(e) => setPrepPhotos(Array.from(e.target.files || []))} />
            </div>
          </div>

          <SubmitBtn loading={saving} label="Submit Preparation for Manager Review" onCancel={() => setPrepTarget(null)} />
        </form>
      </Modal>

      {/* MANAGER PREPARATION REVIEW MODAL */}
      <Modal open={!!reviewTarget} onClose={() => setReviewTarget(null)} title={`Review Preparation: ${reviewTarget?.order?.orderNo || ''}`} icon="🔍" width={640}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.15)', color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.03)', fontSize: 13 }}>
            <div>Ordered Qty: <strong>{reviewTarget?.orderedQtyKg} kg</strong></div>
            <div>Prepared Net Weight: <strong style={{ color: '#10b981' }}>{reviewTarget?.netWeightKg} kg</strong></div>
            <div>Gross / Tare: <strong>{reviewTarget?.grossWeightKg ?? '—'} / {reviewTarget?.tareWeightKg ?? '—'} kg</strong></div>
            <div>Bags: <strong>{reviewTarget?.bagCount}</strong> ({reviewTarget?.bagDetails || 'standard'})</div>
            <div>Storekeeper: <strong>{reviewTarget?.storekeeper?.name}</strong></div>
            <div>Submitted: <strong>{reviewTarget?.preparedAt ? new Date(reviewTarget.preparedAt).toLocaleString() : '—'}</strong></div>
          </div>

          {Array.isArray(reviewTarget?.lotAllocations) && (
            <div style={{ fontSize: 12 }}>
              <strong>Lots Used:</strong>{' '}
              {reviewTarget.lotAllocations.map((a: any) => `${a.lotNo} (${a.quantityKg} kg)`).join(', ')}
            </div>
          )}

          {Array.isArray(reviewTarget?.prepPhotos) && reviewTarget.prepPhotos.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {reviewTarget.prepPhotos.map((url: string, idx: number) => (
                <a key={idx} href={url} target="_blank" rel="noreferrer">
                  <img src={url} alt="Preparation" style={{ width: 88, height: 88, objectFit: 'cover', borderRadius: 8, border: '1px solid rgba(255,255,255,0.15)' }} />
                </a>
              ))}
            </div>
          )}

          <div className="modal-field">
            <label className="modal-label">Review Notes / Return Reason (required for Return or Reject)</label>
            <textarea className="modal-input" rows={2} value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} placeholder="Reason if returning for correction..." />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
            <button disabled={saving} onClick={() => handleReview('RETURN')} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #f59e0b', background: 'rgba(245,158,11,0.15)', color: '#fbbf24', fontWeight: 700, cursor: 'pointer' }}>
              ↩️ Return for Correction
            </button>
            <button disabled={saving} onClick={() => handleReview('REJECT')} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #ef4444', background: 'rgba(239,68,68,0.15)', color: '#f87171', fontWeight: 700, cursor: 'pointer' }}>
              ❌ Reject Order
            </button>
            <button disabled={saving} onClick={() => handleReview('APPROVE')} style={{ padding: '8px 18px', borderRadius: 8, border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              ✅ Approve Preparation
            </button>
          </div>
        </div>
      </Modal>

      {/* ASSIGN DRIVER MODAL */}
      <Modal open={!!assignTarget} onClose={() => setAssignTarget(null)} title={`Assign Delivery Person: ${assignTarget?.order?.orderNo || ''}`} icon="🚚" width={540}>
        <form onSubmit={handleAssignDriver} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}
          <div className="modal-field">
            <label className="modal-label">Select Eligible Delivery Person *</label>
            <select className="modal-input modal-select" required value={assignForm.driverId} onChange={(e) => setAssignForm({ ...assignForm, driverId: e.target.value })}>
              <option value="">Choose Delivery Person...</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.phone || d.email})</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Vehicle #</label>
              <input className="modal-input" value={assignForm.vehicleNo} onChange={(e) => setAssignForm({ ...assignForm, vehicleNo: e.target.value })} placeholder="e.g. AA-3-44210" />
            </div>
            <div className="modal-field">
              <label className="modal-label">Scheduled Date</label>
              <input className="modal-input" type="date" min="2020-01-01" max="2099-12-31" value={assignForm.scheduledDate} onChange={(e) => setAssignForm({ ...assignForm, scheduledDate: e.target.value })} />
            </div>
          </div>
          <div className="modal-field">
            <label className="modal-label">Delivery Destination</label>
            <input className="modal-input" value={assignForm.deliveryAddress} onChange={(e) => setAssignForm({ ...assignForm, deliveryAddress: e.target.value })} />
          </div>
          <SubmitBtn loading={saving} label="Confirm Driver Assignment" onCancel={() => setAssignTarget(null)} />
        </form>
      </Modal>

      {/* DISCREPANCY RESOLUTION MODAL */}
      <Modal open={!!discTarget} onClose={() => setDiscTarget(null)} title={`Resolve Discrepancy: ${discTarget?.discrepancyNo || ''}`} icon="⚠️" width={560}>
        <form onSubmit={handleResolveDiscrepancy} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}
          <div style={{ padding: 12, borderRadius: 8, background: 'rgba(239,68,68,0.1)', fontSize: 13 }}>
            Declared: <strong>{discTarget?.declaredWeightKg} kg</strong> vs Received: <strong>{discTarget?.receivedWeightKg} kg</strong> (Diff: <strong>{discTarget?.differenceKg} kg</strong>)
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Resolution Outcome *</label>
              <select className="modal-input modal-select" value={discForm.outcome} onChange={(e) => setDiscForm({ ...discForm, outcome: e.target.value })}>
                <option value="ACCEPT_DRIVER_WEIGHT">Accept Driver Received Weight</option>
                <option value="RECOUNT_CONFIRMED">Recount Confirmed Storekeeper Weight</option>
                <option value="ADJUST_ORDER_QTY">Adjust Authorized Dispatch Qty</option>
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Final Authorized Qty (kg) *</label>
              <input className="modal-input" type="number" step="0.01" min="0.01" required value={discForm.authorizedQtyKg} onChange={(e) => setDiscForm({ ...discForm, authorizedQtyKg: e.target.value })} />
            </div>
          </div>
          <div className="modal-field">
            <label className="modal-label">Mandatory Resolution Reason *</label>
            <textarea className="modal-input" rows={2} required value={discForm.reason} onChange={(e) => setDiscForm({ ...discForm, reason: e.target.value })} placeholder="Document investigation finding & resolution..." />
          </div>
          <SubmitBtn loading={saving} label="Confirm Resolution & Unblock Delivery" onCancel={() => setDiscTarget(null)} />
        </form>
      </Modal>

      {/* MANAGER PAYMENT RECEIPT REVIEW MODAL */}
      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title={`Verify Payment Receipt: ${payTarget?.submissionNo || ''}`} icon="🧾" width={640}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.03)', fontSize: 13 }}>
            <div>Customer: <strong>{payTarget?.customer?.name}</strong></div>
            <div>Order / Invoice: <strong>{payTarget?.order?.orderNo} / {payTarget?.receivable?.invoiceNo || '—'}</strong></div>
            <div>Submitted Amount: <strong style={{ color: '#10b981' }}>ETB {Number(payTarget?.submittedAmount || 0).toLocaleString()}</strong></div>
            <div>Outstanding Balance: <strong style={{ color: '#f59e0b' }}>ETB {Number(payTarget?.receivable?.balance ?? payTarget?.order?.totalAmount ?? 0).toLocaleString()}</strong></div>
            <div>Method / Ref: <strong>{payTarget?.paymentMethod} · {payTarget?.bankReference || '—'}</strong></div>
            <div>Payment Date: <strong>{payTarget?.paymentDate ? new Date(payTarget.paymentDate).toLocaleDateString() : '—'}</strong></div>
          </div>

          {payTarget?.receiptUrl && (
            <div style={{ textAlign: 'center', padding: 10, borderRadius: 8, background: 'rgba(0,0,0,0.25)' }}>
              {payTarget.receiptUrl.endsWith('.pdf') ? (
                <a href={payTarget.receiptUrl} target="_blank" rel="noreferrer" style={{ color: '#818cf8', fontWeight: 700 }}>📄 Open Submitted PDF Receipt</a>
              ) : (
                <a href={payTarget.receiptUrl} target="_blank" rel="noreferrer">
                  <img src={payTarget.receiptUrl} alt="Payment Receipt" style={{ maxHeight: 260, maxWidth: '100%', borderRadius: 8 }} />
                </a>
              )}
            </div>
          )}

          <div className="modal-field">
            <label className="modal-label">Receiving Company Bank / Cash Account *</label>
            <select className="modal-input modal-select" value={payBankId} onChange={(e) => setPayBankId(e.target.value)}>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>{b.bankName} - {b.accountName} (Balance: ETB {Number(b.balance || 0).toLocaleString()})</option>
              ))}
            </select>
          </div>

          <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)', fontSize: 12, color: '#a7f3d0' }}>
            Clicking <strong>Verify &amp; Post Payment</strong> will atomically credit the selected company account, reduce Accounts Receivable, and update the order payment balance.
          </div>

          <div className="modal-field">
            <label className="modal-label">Review Notes / Rejection Reason</label>
            <textarea className="modal-input" rows={2} value={payReason} onChange={(e) => setPayReason(e.target.value)} placeholder="Required if rejecting or returning to customer..." />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button disabled={saving} onClick={() => handleReviewPayment('RETURN')} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #f59e0b', background: 'rgba(245,158,11,0.15)', color: '#fbbf24', fontWeight: 700, cursor: 'pointer' }}>
              ↩️ Return
            </button>
            <button disabled={saving} onClick={() => handleReviewPayment('REJECT')} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #ef4444', background: 'rgba(239,68,68,0.15)', color: '#f87171', fontWeight: 700, cursor: 'pointer' }}>
              ❌ Reject
            </button>
            <button disabled={saving || !payBankId} onClick={() => handleReviewPayment('APPROVE')} style={{ padding: '8px 18px', borderRadius: 8, border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {saving ? 'Posting...' : '✅ Verify & Post Payment'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
