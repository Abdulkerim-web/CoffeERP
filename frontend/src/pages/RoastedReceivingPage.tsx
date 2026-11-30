import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import Modal, { Badge, SubmitBtn } from '../components/Modal';

export default function RoastedReceivingPage() {
  const user = useAuthStore((s) => s.user);
  const isStorekeeper = user?.role === 'STORE_KEEPER';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'pending' | 'returned' | 'accepted'>('pending');
  const [queue, setQueue] = useState<{
    pendingHandovers: any[];
    returnedHandovers: any[];
    acceptedHandovers: any[];
  }>({ pendingHandovers: [], returnedHandovers: [], acceptedHandovers: [] });

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [modalMode, setModalMode] = useState<'accept' | 'return' | null>(null);
  const [receivedKg, setReceivedKg] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }

  async function loadQueue() {
    setLoading(true);
    try {
      const res = await api.get('/roasted-handover/storekeeper-queue');
      const d = res.data?.data ?? res.data;
      setQueue({
        pendingHandovers: d?.pendingHandovers || [],
        returnedHandovers: d?.returnedHandovers || [],
        acceptedHandovers: d?.acceptedHandovers || [],
      });
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to load roasted receiving queue');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQueue();
  }, []);

  function openModal(item: any, mode: 'accept' | 'return') {
    setSelected(item);
    setModalMode(mode);
    setReceivedKg(String(item.roasterReportedKg ?? ''));
    setReason('');
    setNotes('');
  }

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || saving) return;
    const qty = Number(receivedKg);
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast('error', 'Actual received weight must be greater than zero.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post(
        `/roasted-handover/${selected.id}/accept`,
        { storekeeperReceivedKg: qty, storekeeperNotes: notes || undefined },
        { timeout: 45000 },
      );
      setModalMode(null);
      setSelected(null);
      await loadQueue();
      showToast('success', res.data?.message || `Receipt accepted (${qty} kg in Storekeeper custody).`);
    } catch (err: any) {
      // Authoritative state recovery on ambiguous/timeout errors
      try {
        const check = await api.get(`/roasted-handover/${selected.id}`);
        const latest = check.data?.data ?? check.data;
        await loadQueue();
        if (latest?.status === 'ACCEPTED') {
          setModalMode(null);
          setSelected(null);
          showToast('success', `Receipt already accepted (${latest.storekeeperReceivedKg} kg in Storekeeper custody).`);
          return;
        }
      } catch {}
      showToast('error', err?.response?.data?.message || 'Failed to accept roasted coffee receipt');
    } finally {
      setSaving(false);
    }
  }

  async function handleReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || saving) return;
    if (!reason.trim()) {
      showToast('error', 'A reason is mandatory when returning a transfer for review.');
      return;
    }
    const qty = Number(receivedKg);
    if (!Number.isFinite(qty) || qty < 0) {
      showToast('error', 'Actual weighed quantity must be zero or positive.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post(
        `/roasted-handover/${selected.id}/return`,
        {
          storekeeperReceivedKg: qty,
          returnReason: reason.trim(),
          storekeeperNotes: notes || undefined,
        },
        { timeout: 45000 },
      );
      setModalMode(null);
      setSelected(null);
      await loadQueue();
      showToast('success', res.data?.message || 'Transfer returned to Head Roaster for review.');
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to return roasted coffee transfer');
    } finally {
      setSaving(false);
    }
  }

  const list =
    tab === 'pending'
      ? queue.pendingHandovers
      : tab === 'returned'
        ? queue.returnedHandovers
        : queue.acceptedHandovers;

  const liveDiff =
    selected && receivedKg !== '' && Number.isFinite(Number(receivedKg))
      ? Number((Number(receivedKg) - Number(selected.roasterReportedKg || 0)).toFixed(2))
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800 }}>☕ Roasted Coffee Receiving & Custody</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Independently weigh roasted coffee transferred from Head Roaster before accepting custody for Packaging & Reserve.
          </p>
        </div>
        <button className="btn-secondary" onClick={loadQueue} disabled={loading}>
          🔄 Refresh Queue
        </button>
      </div>

      {toast && (
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: 10,
            background: toast.type === 'success' ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
            border: `1px solid ${toast.type === 'success' ? '#10b981' : '#ef4444'}`,
            color: toast.type === 'success' ? '#34d399' : '#fca5a5',
            fontWeight: 600,
            fontSize: 13,
          }}
        >
          {toast.text}
        </div>
      )}

      {!isStorekeeper && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: 8, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', color: '#fbbf24', fontSize: 12 }}>
          👁️ Read-only monitoring view. Only the <strong>Storekeeper</strong> role may approve receipt or return transfers for review.
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
        {[
          { key: 'pending' as const, label: `📥 Pending Receipt (${queue.pendingHandovers.length})` },
          { key: 'returned' as const, label: `↩️ Returned for Review (${queue.returnedHandovers.length})` },
          { key: 'accepted' as const, label: `✅ Accepted Custody (${queue.acceptedHandovers.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 13,
              background: tab === t.key ? 'rgba(99,102,241,0.2)' : 'transparent',
              color: tab === t.key ? '#818cf8' : 'var(--text-muted)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading roasted coffee custody queue...
        </div>
      ) : list.length === 0 ? (
        <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No transfers in this queue.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {list.map((h: any) => (
            <div key={h.id} className="card" style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 14, color: '#f59e0b' }}>{h.handoverNo}</span>
                  <Badge status={h.status} />
                  {h.order && (
                    <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 6, background: 'rgba(59,130,246,0.15)', color: '#60a5fa', fontWeight: 700 }}>
                      Order {h.order.orderNo} ({h.order.customers?.name || 'Customer'})
                    </span>
                  )}
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Batch {h.roasting_batch?.batchNo} · Lot {h.inventory_lot?.lotNo}
                  </span>
                </div>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Sent by {h.roaster?.name || 'Head Roaster'} · {new Date(h.sentAt).toLocaleString()}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.03)' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Origin / Roast / Form</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{h.coffee_origins?.name} · {h.roastLevel} · {h.productForm}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Reported by Head Roaster</div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: '#fbbf24' }}>{h.roasterReportedKg} kg</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Verified by Storekeeper</div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: h.storekeeperReceivedKg != null ? '#34d399' : 'var(--text-muted)' }}>
                    {h.storekeeperReceivedKg != null ? `${h.storekeeperReceivedKg} kg` : 'Pending weighing'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Customer / Reserve Split</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>
                    {h.acceptedCustomerKg ?? h.customerAllocatedKg} kg Cust · {h.acceptedReserveKg ?? h.reserveAllocatedKg} kg Reserve
                  </div>
                </div>
              </div>

              {h.returnReason && (
                <div style={{ padding: '0.65rem 0.85rem', borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', fontSize: 12, color: '#fca5a5' }}>
                  <strong>Previous Return Reason ({h.returnCount}×):</strong> {h.returnReason}
                </div>
              )}

              {isStorekeeper && (h.status === 'DISPATCHED' || h.status === 'RESUBMITTED') && (
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => openModal(h, 'return')}
                    style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #ef4444', background: 'rgba(239,68,68,0.12)', color: '#f87171', fontWeight: 700, cursor: 'pointer', fontSize: 12 }}
                  >
                    ↩️ RETURN TO ROASTER FOR REVIEW
                  </button>
                  <button
                    onClick={() => openModal(h, 'accept')}
                    style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', fontWeight: 800, cursor: 'pointer', fontSize: 12 }}
                  >
                    ✅ APPROVE & ACCEPT RECEIPT
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(modalMode && selected)}
        onClose={() => { if (!saving) { setModalMode(null); setSelected(null); } }}
        title={modalMode === 'accept' ? `Approve & Accept Receipt — ${selected?.handoverNo}` : `Return to Roaster for Review — ${selected?.handoverNo}`}
        width={520}
      >
        <form onSubmit={modalMode === 'accept' ? handleAccept : handleReturn} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Weight Reported by Head Roaster</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#fbbf24' }}>{selected?.roasterReportedKg} kg</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Difference</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: liveDiff === 0 ? '#34d399' : '#f87171' }}>
                {liveDiff > 0 ? `+${liveDiff}` : liveDiff} kg
              </div>
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>
              Actual Weight Received & Verified by Storekeeper (kg) *
            </label>
            <input
              type="number"
              step="any"
              min={modalMode === 'accept' ? '0.01' : '0'}
              required
              className="form-input"
              value={receivedKg}
              onChange={(e) => setReceivedKg(e.target.value)}
            />
          </div>

          {modalMode === 'return' && (
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>
                Mandatory Reason for Return / Discrepancy *
              </label>
              <textarea
                required
                rows={3}
                className="form-input"
                placeholder="Explain weight discrepancy, moisture/bagging issue, or classification problem..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          )}

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>Storekeeper Notes</label>
            <input
              className="form-input"
              placeholder="Optional weighing or storage remarks..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <SubmitBtn
            loading={saving}
            label={modalMode === 'accept' ? 'APPROVE & ACCEPT RECEIPT' : 'RETURN TO ROASTER FOR REVIEW'}
            onCancel={() => { setModalMode(null); setSelected(null); }}
          />
        </form>
      </Modal>
    </div>
  );
}
