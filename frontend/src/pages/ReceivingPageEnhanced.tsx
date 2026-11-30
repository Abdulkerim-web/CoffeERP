import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function ReceivingPage() {
  const [data, setData] = useState<any[]>([]);
  const [pos, setPOs] = useState<any[]>([]);
  const [loading, setLoad] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSave] = useState(false);
  const [selectedPO, setSelectedPO] = useState<any>(null);
  const [form, setForm] = useState({ 
    purchaseOrderId: '', 
    supplierId: '', 
    numberOfBags: 120, 
    grossWeightKg: 6050, 
    tare: 50, 
    moisturePercent: 11.5, 
    truckNo: '', 
    driverName: '', 
    notes: '' 
  });

  useEffect(() => { load(); }, []);
  
  async function load() {
    setLoad(true);
    try {
      const [r, p] = await Promise.all([
        api.get('/receiving'),
        api.get('/procurement/orders/outstanding')
      ]);
      setData(Array.isArray(r.data?.data) ? r.data.data : []);
      setPOs(Array.isArray(p.data?.data) ? p.data.data : []);
    } catch { 
      setData([]); 
      setPOs([]);
    } finally { 
      setLoad(false); 
    }
  }

  async function handlePOSelect(poId: string) {
    if (!poId) {
      setSelectedPO(null);
      setForm(prev => ({ ...prev, purchaseOrderId: '', supplierId: '' }));
      return;
    }

    try {
      const res = await api.get(`/procurement/orders/${poId}/for-receiving`);
      const po = res.data?.data;
      setSelectedPO(po);
      setForm(prev => ({ 
        ...prev, 
        purchaseOrderId: po.id,
        supplierId: po.supplierId 
      }));
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to load PO details');
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSave(true);
    try {
      await api.post('/receiving', {
        purchaseOrderId: form.purchaseOrderId || undefined,
        supplierId: form.supplierId,
        numberOfBags: Number(form.numberOfBags),
        grossWeightKg: Number(form.grossWeightKg),
        tare: Number(form.tare) || 0,
        moisturePercent: Number(form.moisturePercent) || undefined,
        truckNo: form.truckNo || undefined,
        driverName: form.driverName || undefined,
        notes: form.notes || undefined,
      });
      setOpen(false);
      load();
      resetForm();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to record GRN');
    } finally {
      setSave(false);
    }
  }

  function resetForm() {
    setForm({ 
      purchaseOrderId: '', 
      supplierId: '', 
      numberOfBags: 120, 
      grossWeightKg: 6050, 
      tare: 50, 
      moisturePercent: 11.5, 
      truckNo: '', 
      driverName: '', 
      notes: '' 
    });
    setSelectedPO(null);
  }

  const f = (k: string, v: any) => setForm(p => ({ ...p, [k]: v }));

  const totalBags = data.reduce((s: number, r: any) => s + (r.numberOfBags || 0), 0);
  const totalNet = data.reduce((s: number, r: any) => s + (r.netWeightKg || ((r.grossWeightKg || 0) - (r.tare || 0))), 0);
  const thisMonth = data.filter((r: any) => {
    const d = new Date(r.createdAt || '');
    const n = new Date();
    return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>📥 Goods Receiving</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
            {data.length} GRNs · {totalNet.toLocaleString()} kg received · {pos.length} outstanding POs
          </p>
        </div>
        <button 
          onClick={() => setOpen(true)} 
          style={{ 
            padding: '8px 20px', 
            background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', 
            border: 'none', 
            borderRadius: 8, 
            color: '#fff', 
            fontSize: 13, 
            fontWeight: 700, 
            cursor: 'pointer' 
          }}
        >
          + Record GRN
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12 }}>
        {[
          ['Total GRNs', data.length, '📋', '#6366f1'],
          ['Outstanding POs', pos.length, '📄', '#f59e0b'],
          ['Total Bags', totalBags.toLocaleString(), '📦', '#10b981'],
          ['Net Weight', `${Number(totalNet || 0).toLocaleString()} kg`, '⚖️', '#06b6d4']
        ].map(([l, v, i, c]) => (
          <div key={l as string} className="card" style={{ padding: '1rem', borderTop: `3px solid ${c}`, textAlign: 'center' }}>
            <div style={{ fontSize: 20, marginBottom: 4 }}>{i}</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Outstanding Purchase Orders Section */}
      {pos.length > 0 && (
        <div className="card" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 1rem' }}>
            📄 Outstanding Purchase Orders
          </h2>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {pos.map((po: any) => {
              const receivedQty = po.receiving_records
                ?.filter((r: any) => r.status === 'CONFIRMED')
                .reduce((sum: number, r: any) => sum + r.netWeightKg, 0) || 0;
              const remainingQty = po.quantityKg - receivedQty;
              const origin = po.purchase_requests?.coffee_origins;

              return (
                <div 
                  key={po.id} 
                  style={{ 
                    padding: '1rem', 
                    background: 'rgba(255,255,255,0.02)', 
                    borderRadius: 8, 
                    border: '1px solid var(--border-subtle)',
                    display: 'grid',
                    gridTemplateColumns: 'auto 1fr auto',
                    gap: '1rem',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#6366f1' }}>{po.orderNo}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {new Date(po.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {po.suppliers?.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {origin?.name} · {po.quantityKg.toLocaleString()} kg ordered
                      {receivedQty > 0 && ` · ${receivedQty.toLocaleString()} kg received`}
                      {remainingQty > 0 && ` · ${remainingQty.toLocaleString()} kg remaining`}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setOpen(true);
                      handlePOSelect(po.id);
                    }}
                    style={{
                      padding: '6px 14px',
                      fontSize: 11,
                      fontWeight: 700,
                      borderRadius: 6,
                      border: '1px solid #10b981',
                      background: 'rgba(16,185,129,.12)',
                      color: '#10b981',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    Record Delivery
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Receiving Records Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>
          ) : data.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No receiving records. Click "+ Record GRN".
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['GRN No', 'PO No', 'Supplier', 'Bags', 'Gross (kg)', 'Tare', 'Net (kg)', 'Moisture%', 'Status', 'Date'].map(h => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((r: any) => {
                  const net = r.netWeightKg ?? ((r.grossWeightKg || 0) - (r.tare || 0));
                  return (
                    <tr 
                      key={r.id} 
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.03)' }} 
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
                    >
                      <td style={{ ...td, color: '#6366f1', fontWeight: 700, fontSize: '0.75rem' }}>{r.grnNo}</td>
                      <td style={{ ...td, color: '#f59e0b', fontSize: '0.75rem' }}>{r.purchase_orders?.orderNo || '—'}</td>
                      <td style={{ ...td, fontWeight: 600, color: 'var(--text-primary)' }}>{r.suppliers?.name || '—'}</td>
                      <td style={td}>{r.numberOfBags}</td>
                      <td style={td}>{r.grossWeightKg?.toLocaleString()}</td>
                      <td style={td}>{r.tare || 0}</td>
                      <td style={{ ...td, color: '#10b981', fontWeight: 700 }}>{net.toLocaleString()}</td>
                      <td style={td}>{r.moisturePercent ? `${r.moisturePercent}%` : '—'}</td>
                      <td style={td}><Badge status={r.status} /></td>
                      <td style={{ ...td, fontSize: '0.75rem' }}>
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal 
        open={open} 
        onClose={() => { setOpen(false); resetForm(); }} 
        title="Record GRN — Goods Received Note" 
        icon="📥" 
        width={600}
      >
        <form onSubmit={submit}>
          {/* Purchase Order Selection */}
          <div className="modal-field">
            <label className="modal-label">Purchase Order (Optional)</label>
            <select 
              className="modal-input modal-select" 
              value={form.purchaseOrderId} 
              onChange={e => handlePOSelect(e.target.value)}
            >
              <option value="">— No PO / Manual Entry —</option>
              {pos.map((po: any) => {
                const origin = po.purchase_requests?.coffee_origins;
                const receivedQty = po.receiving_records
                  ?.filter((r: any) => r.status === 'CONFIRMED')
                  .reduce((sum: number, r: any) => sum + r.netWeightKg, 0) || 0;
                const remaining = po.quantityKg - receivedQty;
                
                return (
                  <option key={po.id} value={po.id}>
                    {po.orderNo} - {po.suppliers?.name} - {origin?.name} - {remaining.toLocaleString()} kg remaining
                  </option>
                );
              })}
            </select>
          </div>

          {/* PO Details Display */}
          {selectedPO && (
            <div style={{ 
              padding: '1rem', 
              background: 'rgba(99,102,241,0.1)', 
              borderRadius: 8, 
              marginBottom: '1rem',
              border: '1px solid rgba(99,102,241,0.3)'
            }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#6366f1', marginBottom: 8 }}>
                📄 Purchase Order Details
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8rem' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Supplier:</span>{' '}
                  <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{selectedPO.suppliers?.name}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Origin:</span>{' '}
                  <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                    {selectedPO.purchase_requests?.coffee_origins?.name || '—'}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Ordered:</span>{' '}
                  <span style={{ color: '#f59e0b', fontWeight: 700 }}>{selectedPO.quantityKg?.toLocaleString()} kg</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Remaining:</span>{' '}
                  <span style={{ color: '#10b981', fontWeight: 700 }}>{selectedPO.remainingQuantity?.toLocaleString()} kg</span>
                </div>
              </div>
            </div>
          )}

          {/* Form Fields */}
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Number of Bags *</label>
              <input 
                className="modal-input" 
                type="number" 
                required 
                min={1} 
                value={form.numberOfBags} 
                onChange={e => f('numberOfBags', e.target.value)} 
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Gross Weight (kg) *</label>
              <input 
                className="modal-input" 
                type="number" 
                required 
                min={1} 
                value={form.grossWeightKg} 
                onChange={e => f('grossWeightKg', e.target.value)} 
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Tare Weight (kg)</label>
              <input 
                className="modal-input" 
                type="number" 
                min={0} 
                value={form.tare} 
                onChange={e => f('tare', e.target.value)} 
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Moisture %</label>
              <input 
                className="modal-input" 
                type="number" 
                step="0.1" 
                min={0} 
                max={30} 
                value={form.moisturePercent} 
                onChange={e => f('moisturePercent', e.target.value)} 
              />
            </div>
          </div>

          {/* Net Weight Display */}
          {(Number(form.grossWeightKg) - Number(form.tare)) > 0 && (
            <div style={{ 
              padding: '10px 14px', 
              background: 'rgba(16,185,129,.1)', 
              borderRadius: 8, 
              fontSize: 13, 
              color: '#10b981', 
              fontWeight: 700,
              marginBottom: '1rem'
            }}>
              ⚖️ Net Weight: {(Number(form.grossWeightKg) - Number(form.tare)).toLocaleString()} kg
              {selectedPO && selectedPO.remainingQuantity && (
                <>
                  {' · '}
                  {(Number(form.grossWeightKg) - Number(form.tare)) <= selectedPO.remainingQuantity ? (
                    <span style={{ color: '#10b981' }}>✓ Within PO limit</span>
                  ) : (
                    <span style={{ color: '#f59e0b' }}>⚠️ Exceeds PO by {((Number(form.grossWeightKg) - Number(form.tare)) - selectedPO.remainingQuantity).toLocaleString()} kg</span>
                  )}
                </>
              )}
            </div>
          )}

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Driver Name</label>
              <input 
                className="modal-input" 
                value={form.driverName} 
                onChange={e => f('driverName', e.target.value)} 
                placeholder="Tesfaye Bekele" 
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Truck No</label>
              <input 
                className="modal-input" 
                value={form.truckNo} 
                onChange={e => f('truckNo', e.target.value)} 
                placeholder="AA-12345" 
              />
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Notes / Remarks</label>
            <textarea 
              className="modal-input" 
              value={form.notes} 
              onChange={e => f('notes', e.target.value)} 
              rows={2} 
              style={{ resize: 'vertical' }} 
              placeholder="Quality observations, issues, etc." 
            />
          </div>

          <SubmitBtn 
            loading={saving} 
            label="Record GRN" 
            onCancel={() => { setOpen(false); resetForm(); }} 
          />
        </form>
      </Modal>
    </div>
  );
}
