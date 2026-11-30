import { useEffect, useRef, useState } from 'react';
import api from '../lib/api';
import Modal, { Badge } from './Modal';

export default function DriverDeliveryWorkspace() {
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [filter, setFilter] = useState<'ACTIVE' | 'DISPUTED' | 'COMPLETED'>('ACTIVE');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Handover Modal (never pre-populate receivedWeightKg!)
  const [handoverTarget, setHandoverTarget] = useState<any | null>(null);
  const [receivedWeightKg, setReceivedWeightKg] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [handoverPhoto, setHandoverPhoto] = useState<File | null>(null);

  // POD Modal + Touch Signature Pad
  const [podTarget, setPodTarget] = useState<any | null>(null);
  const [podForm, setPodForm] = useState({ recipientName: '', deliveredQtyKg: '', notes: '' });
  const [podFile, setPodFile] = useState<File | null>(null);
  const [podPreview, setPodPreview] = useState<string | null>(null);
  const [hasSignature, setHasSignature] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const r = await api.get('/fulfillment/driver/my-deliveries');
      setDeliveries(Array.isArray(r.data?.data) ? r.data.data : []);
    } catch {
      setDeliveries([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmHandover(e: React.FormEvent) {
    e.preventDefault();
    if (!handoverTarget) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('receivedWeightKg', receivedWeightKg);
      if (handoverNotes) fd.append('notes', handoverNotes);
      if (handoverPhoto) fd.append('photo', handoverPhoto);
      await api.post(`/fulfillment/driver/${handoverTarget.id}/handover`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setHandoverTarget(null);
      setReceivedWeightKg('');
      setHandoverNotes('');
      setHandoverPhoto(null);
      load();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to record handover');
    } finally {
      setSaving(false);
    }
  }

  async function handleStartDelivery(deliveryId: string) {
    if (saving) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      await api.post(`/fulfillment/driver/${deliveryId}/start`);
      load();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Cannot start delivery');
    } finally {
      setSaving(false);
    }
  }

  // Signature Pad Handlers (Mouse + Touch)
  function getPos(e: any, canvas: HTMLCanvasElement) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function startDraw(e: any) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const { x, y } = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function drawMove(e: any) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e, canvas);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#111827';
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  }

  function endDraw() {
    drawingRef.current = false;
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  }

  async function handleSubmitPod(e: React.FormEvent) {
    e.preventDefault();
    if (!podTarget) return;
    setErrorMsg(null);

    const sigData = hasSignature && canvasRef.current ? canvasRef.current.toDataURL('image/png') : '';
    if (!sigData && !podFile) {
      setErrorMsg('Please capture a customer signature OR upload a signed receiving photo/document.');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('recipientName', podForm.recipientName);
      if (podForm.deliveredQtyKg) fd.append('deliveredQtyKg', podForm.deliveredQtyKg);
      if (podForm.notes) fd.append('notes', podForm.notes);
      if (sigData) fd.append('signatureData', sigData);
      if (podFile) fd.append('podDocument', podFile);

      await api.post(`/fulfillment/driver/${podTarget.id}/pod`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPodTarget(null);
      setPodFile(null);
      setPodPreview(null);
      setHasSignature(false);
      load();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to submit Proof of Delivery');
    } finally {
      setSaving(false);
    }
  }

  const filtered = deliveries.filter((d) => {
    if (filter === 'COMPLETED') return d.status === 'DELIVERED';
    if (filter === 'DISPUTED') return d.handoverStatus === 'DISPUTED';
    return d.status !== 'DELIVERED' && d.handoverStatus !== 'DISPUTED';
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: 820, margin: '0 auto' }}>
      <div>
        <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800 }}>🚚 My Delivery Tasks</h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
          Verify warehouse handover weight, start your route, and capture Proof of Delivery
        </p>
      </div>

      {/* Large Mobile-Friendly Filter Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {[
          { key: 'ACTIVE', label: `Active (${deliveries.filter((d) => d.status !== 'DELIVERED' && d.handoverStatus !== 'DISPUTED').length})` },
          { key: 'DISPUTED', label: `Discrepancies (${deliveries.filter((d) => d.handoverStatus === 'DISPUTED').length})` },
          { key: 'COMPLETED', label: `Completed (${deliveries.filter((d) => d.status === 'DELIVERED').length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key as any)}
            style={{
              minHeight: 44,
              borderRadius: 10,
              border: filter === t.key ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.1)',
              background: filter === t.key ? 'rgba(245,158,11,0.16)' : 'rgba(255,255,255,0.03)',
              color: filter === t.key ? '#fbbf24' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading your deliveries...</div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>No deliveries in this view.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((d) => {
            const ord = d.orders;
            const origins = Array.from(new Set((ord?.order_line_items || []).map((l: any) => l.coffee_origins?.name).filter(Boolean))).join(', ');
            const needsHandover = d.status === 'ASSIGNED' && d.handoverStatus === 'PENDING';
            const isDisputed = d.handoverStatus === 'DISPUTED';
            const readyToStart = d.status === 'ASSIGNED' && ['CONFIRMED', 'RESOLVED'].includes(d.handoverStatus);
            const inTransit = d.status === 'OUT_FOR_DELIVERY';

            return (
              <div key={d.id} className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontFamily: 'monospace', fontWeight: 800, color: '#818cf8', fontSize: 13 }}>
                      {d.deliveryNo} · {ord?.orderNo}
                    </div>
                    <div style={{ fontSize: 17, fontWeight: 800, marginTop: 2 }}>{ord?.customers?.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                      📍 {d.deliveryAddress || ord?.deliveryAddress || ord?.customers?.address || 'Customer address'}
                    </div>
                  </div>
                  <Badge status={isDisputed ? 'DISPUTED' : d.status} />
                </div>

                <div style={{ padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.03)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13 }}>
                  <div>Coffee: <strong>{origins || 'Coffee'}</strong></div>
                  <div>Declared Qty: <strong style={{ color: '#f59e0b' }}>{d.declaredWeightKg ?? '—'} kg</strong></div>
                  <div>Storekeeper: <strong>{d.fulfillment?.storekeeper?.name || 'Warehouse'}</strong></div>
                  <div>Handover: <strong>{d.handoverStatus}</strong></div>
                </div>

                {isDisputed && (
                  <div style={{ padding: 12, borderRadius: 10, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', fontSize: 13, color: '#fca5a5' }}>
                    ⚠️ <strong>Delivery Blocked — Handover Discrepancy Open.</strong> Declared {d.declaredWeightKg} kg vs Your Reported {d.driverReceivedWeightKg} kg. Awaiting Manager resolution.
                  </div>
                )}

                {needsHandover && (
                  <button
                    onClick={() => {
                      setHandoverTarget(d);
                      setReceivedWeightKg('');
                      setHandoverNotes('');
                      setHandoverPhoto(null);
                      setErrorMsg(null);
                    }}
                    style={{ minHeight: 48, borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
                  >
                    ⚖️ Verify Custody Handover Weight
                  </button>
                )}

                {readyToStart && (
                  <button
                    onClick={() => handleStartDelivery(d.id)}
                    style={{ minHeight: 48, borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
                  >
                    🚚 START DELIVERY
                  </button>
                )}

                {inTransit && (
                  <button
                    onClick={() => {
                      setPodTarget(d);
                      setPodForm({
                        recipientName: d.recipientName || ord?.customers?.name || '',
                        deliveredQtyKg: String(d.declaredWeightKg || ''),
                        notes: '',
                      });
                      setPodFile(null);
                      setPodPreview(null);
                      setHasSignature(false);
                      setErrorMsg(null);
                    }}
                    style={{ minHeight: 48, borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
                  >
                    ✍️ Capture POD &amp; Complete Handover
                  </button>
                )}

                {d.status === 'DELIVERED' && (
                  <div style={{ fontSize: 13, color: '#34d399', fontWeight: 700 }}>
                    ✅ POD Submitted ({d.deliveredQtyKg ?? d.declaredWeightKg} kg to {d.recipientName}) · Customer Acceptance: {d.customerAcceptanceStatus}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CUSTODY HANDOVER MODAL */}
      <Modal open={!!handoverTarget} onClose={() => setHandoverTarget(null)} title="Custody Handover Verification" icon="⚖️" width={500}>
        <form onSubmit={handleConfirmHandover} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Storekeeper Declared Weight</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: '#818cf8', marginTop: 4 }}>{handoverTarget?.declaredWeightKg} kg</div>
          </div>

          <div className="modal-field">
            <label className="modal-label">My Physically Received Weight (kg) *</label>
            <input
              className="modal-input"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={receivedWeightKg}
              onChange={(e) => setReceivedWeightKg(e.target.value)}
              placeholder="Weigh & enter exact kg received"
              style={{ minHeight: 46, fontSize: 16, fontWeight: 700 }}
            />
          </div>

          <div className="modal-field">
            <label className="modal-label">Handover Notes / Discrepancy Explanation</label>
            <textarea className="modal-input" rows={2} value={handoverNotes} onChange={(e) => setHandoverNotes(e.target.value)} placeholder="Explain if weight differs..." />
          </div>

          <div className="modal-field">
            <label className="modal-label">Scale / Bag Photo (Optional)</label>
            <input className="modal-input" type="file" accept="image/*" capture="environment" onChange={(e) => setHandoverPhoto(e.target.files?.[0] || null)} />
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{ minHeight: 48, borderRadius: 10, border: 'none', background: '#6366f1', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
          >
            {saving ? 'Submitting...' : 'Confirm Physical Handover'}
          </button>
        </form>
      </Modal>

      {/* PROOF OF DELIVERY MODAL WITH TOUCH SIGNATURE PAD */}
      <Modal open={!!podTarget} onClose={() => setPodTarget(null)} title="Proof of Delivery (POD)" icon="✍️" width={540}>
        <form onSubmit={handleSubmitPod} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>⚠️ {errorMsg}</div>}

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Receiver Name *</label>
              <input className="modal-input" required value={podForm.recipientName} onChange={(e) => setPodForm({ ...podForm, recipientName: e.target.value })} style={{ minHeight: 44 }} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Delivered Qty (kg) *</label>
              <input className="modal-input" type="number" step="0.01" min="0.01" required value={podForm.deliveredQtyKg} onChange={(e) => setPodForm({ ...podForm, deliveredQtyKg: e.target.value })} style={{ minHeight: 44 }} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="modal-label" style={{ margin: 0 }}>Customer Touch Signature</label>
              <button type="button" onClick={clearSignature} style={{ fontSize: 12, color: '#f59e0b', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>
                Clear Signature
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={480}
              height={150}
              onMouseDown={startDraw}
              onMouseMove={drawMove}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={drawMove}
              onTouchEnd={endDraw}
              style={{
                width: '100%',
                height: 150,
                background: '#f8fafc',
                borderRadius: 10,
                border: '2px dashed #94a3b8',
                touchAction: 'none',
                cursor: 'crosshair',
              }}
            />
          </div>

          <div className="modal-field">
            <label className="modal-label">Signed Receiving Paper / Photo (Camera or File)</label>
            <input
              className="modal-input"
              type="file"
              accept="image/*,.pdf"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setPodFile(f);
                setPodPreview(f && f.type.startsWith('image/') ? URL.createObjectURL(f) : null);
              }}
            />
            {podPreview && <img src={podPreview} alt="POD preview" style={{ marginTop: 8, maxHeight: 140, borderRadius: 8 }} />}
          </div>

          <div className="modal-field">
            <label className="modal-label">Delivery Notes</label>
            <input className="modal-input" value={podForm.notes} onChange={(e) => setPodForm({ ...podForm, notes: e.target.value })} placeholder="Delivered in good condition..." />
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{ minHeight: 48, borderRadius: 10, border: 'none', background: '#10b981', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
          >
            {saving ? 'Submitting POD...' : 'Submit Proof of Delivery'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
