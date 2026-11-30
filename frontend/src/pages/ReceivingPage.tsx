import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';
import { useAuthStore } from '../store/authStore';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

function QcBadge({ result }: { result?: string }) {
  const map: Record<string,{bg:string;text:string;label:string}> = {
    PASSED:   { bg:'rgba(16,185,129,.18)',  text:'#10b981', label:'QC Passed' },
    REJECTED: { bg:'rgba(244,63,94,.18)',   text:'#f43f5e', label:'QC Failed' },
    PENDING:  { bg:'rgba(245,158,11,.18)',  text:'#f59e0b', label:'QC Pending' },
    PARTIAL:  { bg:'rgba(99,102,241,.18)',  text:'#6366f1', label:'QC Partial' },
  };
  const c = map[result || ''] ?? { bg:'rgba(100,116,139,.12)', text:'#64748b', label:'No QC' };
  return <span style={{ padding:'2px 8px', borderRadius:20, fontSize:9, fontWeight:700, background:c.bg, color:c.text, textTransform:'uppercase', letterSpacing:'0.04em' }}>{c.label}</span>;
}

function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = pct >= 100 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#6366f1';
  return (
    <div>
      {label && <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:4 }}>{label}</div>}
      <div style={{ height:6, background:'rgba(255,255,255,.06)', borderRadius:3, overflow:'hidden' }}>
        <div style={{ width:`${pct}%`, height:'100%', background:color, borderRadius:3, transition:'width .3s ease' }} />
      </div>
      <div style={{ display:'flex', justifyContent:'space-between', fontSize:10, color:'var(--text-muted)', marginTop:2 }}>
        <span>{value.toLocaleString()} kg received</span>
        <span>{pct.toFixed(0)}%</span>
      </div>
    </div>
  );
}

export default function ReceivingPage() {
  const user = useAuthStore(s => s.user);
  const isStorekeeper = user?.role === 'STORE_KEEPER';
  const isManager = user?.role === 'GENERAL_MANAGER' || user?.role === 'OPERATIONS_MANAGER';

  const [data, setData] = useState<any[]>([]);
  const [pos, setPOs] = useState<any[]>([]);
  const [loading, setLoad] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSave] = useState(false);
  const [selectedPO, setSelectedPO] = useState<any>(null);
  const [form, setForm] = useState({ 
    purchaseOrderId: '', supplierId: '', numberOfBags: 120, grossWeightKg: 6050, 
    tare: 50, moisturePercent: 11.5, truckNo: '', driverName: '', notes: '' 
  });

  /* Detail modal */
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<any>(null);
  const [detailPO, setDetailPO] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  /* Confirm modal */
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmSaving, setConfirmSaving] = useState(false);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [origins, setOrigins] = useState<any[]>([]);
  const [confirmForm, setConfirmForm] = useState({ originId: '', warehouseId: '', acceptedWeightKg: '' });

  /* Reject modal */
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectSaving, setRejectSaving] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  /* Filters */
  const [poSearch, setPoSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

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
    } catch { setData([]); setPOs([]); } 
    finally { setLoad(false); }
  }

  async function openDetail(record: any) {
    setDetailRecord(record);
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      if (record.purchaseOrderId) {
        const res = await api.get(`/procurement/orders/${record.purchaseOrderId}/for-receiving`);
        setDetailPO(res.data?.data);
      } else {
        setDetailPO(null);
      }
      // Refresh the full record to get latest QC status
      const fullRes = await api.get(`/receiving/${record.id}`);
      setDetailRecord(fullRes.data?.data || record);
    } catch { setDetailPO(null); }
    finally { setDetailLoading(false); }
  }

  async function openConfirm() {
    const qcApproved =
      detailRecord?.quality_inspections?.result === 'PASSED'
        ? detailRecord?.netWeightKg
        : detailRecord?.quality_inspections?.acceptedQuantityKg ?? detailRecord?.netWeightKg ?? '';
    setConfirmForm((prev) => ({ ...prev, acceptedWeightKg: String(qcApproved || '') }));
    setConfirmOpen(true);
    try {
      const wRes = await api.get('/inventory/warehouses');
      setWarehouses(Array.isArray(wRes.data?.data) ? wRes.data.data : []);
    } catch {}
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setConfirmSaving(true);
    try {
      const acceptedQty = Number(confirmForm.acceptedWeightKg);
      await api.put(`/receiving/${detailRecord.id}/confirm`, {
        originId: confirmForm.originId,
        warehouseId: confirmForm.warehouseId,
        ...(Number.isFinite(acceptedQty) && acceptedQty > 0 ? { acceptedWeightKg: acceptedQty } : {}),
      });
      setConfirmOpen(false);
      setDetailOpen(false);
      setConfirmForm({ originId: '', warehouseId: '', acceptedWeightKg: '' });
      load();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to confirm GRN');
    } finally { setConfirmSaving(false); }
  }

  async function handleReject(e: React.FormEvent) {
    e.preventDefault();
    setRejectSaving(true);
    try {
      await api.put(`/receiving/${detailRecord.id}/reject`, { reason: rejectReason });
      setRejectOpen(false);
      setDetailOpen(false);
      setRejectReason('');
      load();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to reject GRN');
    } finally { setRejectSaving(false); }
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
      setForm(prev => ({ ...prev, purchaseOrderId: po.id, supplierId: po.supplierId }));
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to load PO details');
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSave(true);
    try {
      const res = await api.post('/receiving', {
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
      // Show warning if over-delivery
      if (res.data?.data?.warning) {
        alert(`⚠️ ${res.data.data.warning}`);
      }
      setOpen(false);
      load();
      resetForm();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to record GRN');
    } finally { setSave(false); }
  }

  function resetForm() {
    setForm({ purchaseOrderId: '', supplierId: '', numberOfBags: 120, grossWeightKg: 6050, tare: 50, moisturePercent: 11.5, truckNo: '', driverName: '', notes: '' });
    setSelectedPO(null);
  }

  const f = (k: string, v: any) => setForm(p => ({ ...p, [k]: v }));

  // Stats
  const totalBags = data.reduce((s: number, r: any) => s + (r.numberOfBags || 0), 0);
  const totalNet = data.reduce((s: number, r: any) => s + (r.netWeightKg || ((r.grossWeightKg || 0) - (r.tare || 0))), 0);
  const pendingCount = data.filter((r: any) => ['HOLDING', 'PENDING'].includes(r.status)).length;
  const confirmedCount = data.filter((r: any) => ['ACCEPTED', 'CONFIRMED'].includes(r.status)).length;

  // Filtered POs
  const filteredPOs = pos.filter((po: any) => {
    if (!poSearch) return true;
    const s = poSearch.toLowerCase();
    return (po.orderNo?.toLowerCase().includes(s) ||
            po.suppliers?.name?.toLowerCase().includes(s) ||
            po.purchase_requests?.coffee_origins?.name?.toLowerCase().includes(s));
  });

  // Filtered GRN data
  const filteredData = statusFilter === 'ALL' ? data : data.filter((r: any) => r.status === statusFilter);

  // Detail helpers
  const qc = detailRecord?.quality_inspections;
  const qcResult = qc?.result || 'NOT_STARTED';
  // canConfirm: Only Storekeeper can confirm final acceptance; QC must be passed/partial; GRN in holding/pending/awaiting
  const canConfirm = isStorekeeper && ['HOLDING', 'PENDING', 'AWAITING_ACCEPTANCE'].includes(detailRecord?.status) && ['PASSED', 'PARTIAL'].includes(qcResult);
  // canReject: Only Storekeeper can reject/return; QC rejected or no QC yet
  const canReject = isStorekeeper && ['HOLDING', 'PENDING', 'QUARANTINED', 'AWAITING_ACCEPTANCE'].includes(detailRecord?.status) && ['REJECTED', 'NOT_STARTED'].includes(qcResult);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>📥 Goods Receiving & Temporary Holding</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
            {data.length} GRNs · {totalNet.toLocaleString()} kg received · {pos.length} outstanding POs
          </p>
        </div>
        {isStorekeeper ? (
          <button onClick={() => setOpen(true)} style={{ padding: '8px 20px', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', border: 'none', borderRadius: 8, color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            + Record GRN
          </button>
        ) : (
          <div style={{ padding:'6px 14px', background:'rgba(99,102,241,0.1)', borderRadius:20, fontSize:11, fontWeight:700, color:'#818cf8', border:'1px solid rgba(99,102,241,0.2)' }}>
            🔒 Read-Only Receiving View (Storekeeper Required)
          </div>
        )}
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12 }}>
        {[
          ['Total GRNs', data.length, '📋', '#6366f1'],
          ['Outstanding POs', pos.length, '📄', '#f59e0b'],
          ['Pending QC', pendingCount, '⏳', '#8b5cf6'],
          ['Confirmed', confirmedCount, '✅', '#10b981'],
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              📄 Outstanding Purchase Orders
            </h2>
            <input
              placeholder="Search POs by number, supplier, or origin..."
              value={poSearch}
              onChange={e => setPoSearch(e.target.value)}
              style={{ padding: '6px 12px', fontSize: 12, background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)', borderRadius: 6, color: 'var(--text-primary)', outline: 'none', width: 280 }}
            />
          </div>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {filteredPOs.map((po: any) => {
              const receivedQty = po.receiving_records
                ?.filter((r: any) => ['ACCEPTED', 'CONFIRMED'].includes(r.status))
                .reduce((sum: number, r: any) => sum + (r.acceptedWeightKg || r.netWeightKg), 0) || 0;
              const remainingQty = Math.max(0, po.quantityKg - receivedQty);
              const origin = po.purchase_requests?.coffee_origins;

              return (
                <div key={po.id} style={{ padding: '1rem', background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px solid var(--border-subtle)', display: 'grid', gridTemplateColumns: '1fr auto', gap: '1rem', alignItems: 'center' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#6366f1' }}>{po.orderNo}</span>
                      <Badge status={po.status} />
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600 }}>{po.suppliers?.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {origin?.name} · {po.quantityKg.toLocaleString()} kg ordered
                      {receivedQty > 0 && ` · ${receivedQty.toLocaleString()} kg received`}
                    </div>
                    {po.quantityKg > 0 && (
                      <div style={{ marginTop: 6, maxWidth: 300 }}>
                        <ProgressBar value={receivedQty} max={po.quantityKg} />
                      </div>
                    )}
                  </div>
                  {isStorekeeper ? (
                    <button
                      onClick={() => { setOpen(true); handlePOSelect(po.id); }}
                      style={{ padding: '6px 14px', fontSize: 11, fontWeight: 700, borderRadius: 6, border: '1px solid #10b981', background: 'rgba(16,185,129,.12)', color: '#10b981', cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      Record Delivery
                    </button>
                  ) : (
                    <span style={{ padding: '5px 12px', fontSize: 11, fontWeight: 700, borderRadius: 20, background: 'rgba(99,102,241,0.1)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.2)', whiteSpace: 'nowrap' }}>
                      Awaiting Storekeeper
                    </span>
                  )}
                </div>
              );
            })}
            {filteredPOs.length === 0 && poSearch && (
              <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No POs match "{poSearch}"</div>
            )}
          </div>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
        {[
          { key: 'ALL', label: 'All', icon: '📋' },
          { key: 'HOLDING', label: 'In Holding', icon: '📦' },
          { key: 'PENDING', label: 'Pending QC', icon: '⏳' },
          { key: 'AWAITING_ACCEPTANCE', label: 'QC Complete', icon: '✅' },
          { key: 'QUARANTINED', label: 'Quarantined', icon: '🚫' },
          { key: 'ACCEPTED', label: 'Accepted', icon: '🏭' },
          { key: 'REJECTED', label: 'Returned', icon: '❌' },
        ].map(({ key, label, icon }) => (
          <button key={key} onClick={() => setStatusFilter(key)}
            style={{
              padding: '10px 14px', background: 'none', border: 'none',
              borderBottom: statusFilter === key ? '2px solid #6366f1' : '2px solid transparent',
              color: statusFilter === key ? '#6366f1' : 'var(--text-muted)',
              fontWeight: 700, fontSize: 11, cursor: 'pointer', marginBottom: -1, transition: 'color .15s',
              textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap'
            }}>
            {icon} {key === 'ALL' ? `All (${data.length})` : `${label} (${data.filter((r:any) => r.status === key).length})`}
          </button>
        ))}
      </div>

      {/* Receiving Records Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>
          ) : filteredData.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              {statusFilter === 'ALL' ? 'No receiving records. Click "+ Record GRN".' : `No ${statusFilter.toLowerCase()} records.`}
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['GRN No', 'PO No', 'Supplier', 'Bags', 'Net (kg)', 'Moisture%', 'Status', 'QC', 'Date'].map(h => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredData.map((r: any) => {
                  const net = r.netWeightKg ?? ((r.grossWeightKg || 0) - (r.tare || 0));
                  return (
                    <tr 
                      key={r.id} 
                      onClick={() => openDetail(r)}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.03)' }} 
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
                    >
                      <td style={{ ...td, color: '#6366f1', fontWeight: 700, fontSize: '0.75rem' }}>{r.grnNo}</td>
                      <td style={{ ...td, color: '#f59e0b', fontSize: '0.75rem' }}>{r.purchase_orders?.orderNo || '—'}</td>
                      <td style={{ ...td, fontWeight: 600, color: 'var(--text-primary)' }}>{r.suppliers?.name || '—'}</td>
                      <td style={td}>{r.numberOfBags}</td>
                      <td style={{ ...td, color: '#10b981', fontWeight: 700 }}>{net.toLocaleString()}</td>
                      <td style={td}>{r.moisturePercent ? `${r.moisturePercent}%` : '—'}</td>
                      <td style={td}><Badge status={r.status} /></td>
                      <td style={td}><QcBadge result={r.quality_inspections?.result} /></td>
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

      {/* ═══════ GRN DETAIL MODAL ═══════ */}
      <Modal open={detailOpen} onClose={() => { setDetailOpen(false); setDetailRecord(null); setDetailPO(null); }} title={`GRN Detail — ${detailRecord?.grnNo || ''}`} icon="📋" width={680}>
        {detailLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading details...</div>
        ) : detailRecord && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Status & Date */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Badge status={detailRecord.status} />
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Received: {new Date(detailRecord.createdAt).toLocaleString()}
              </span>
              {detailRecord.confirmedAt && (
                <span style={{ fontSize: 12, color: '#10b981' }}>
                  Confirmed: {new Date(detailRecord.confirmedAt).toLocaleString()}
                </span>
              )}
            </div>

            {/* PO Traceability */}
            {(detailPO || detailRecord.purchase_orders) && (
              <div style={{ padding: '1rem', background: 'rgba(99,102,241,0.08)', borderRadius: 8, border: '1px solid rgba(99,102,241,0.2)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#6366f1', marginBottom: 8 }}>📄 Purchase Order Traceability</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8rem' }}>
                  <div><span style={{ color: 'var(--text-muted)' }}>PO No:</span> <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{detailPO?.orderNo || detailRecord.purchase_orders?.orderNo || '—'}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>PO Status:</span> <Badge status={detailPO?.status || detailRecord.purchase_orders?.status || 'UNKNOWN'} /></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Supplier:</span> <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{detailPO?.suppliers?.name || detailRecord.suppliers?.name || '—'}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Origin:</span> <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{detailPO?.purchase_requests?.coffee_origins?.name || '—'}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Ordered:</span> <span style={{ color: '#f59e0b', fontWeight: 700 }}>{detailPO?.quantityKg?.toLocaleString() || '—'} kg</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Agreed Price:</span> <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>ETB {detailPO?.agreedPricePerKg?.toLocaleString() || '—'}/kg</span></div>
                  {detailPO?.deliveryDate && (
                    <div><span style={{ color: 'var(--text-muted)' }}>Delivery Date:</span> <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{new Date(detailPO.deliveryDate).toLocaleDateString()}</span></div>
                  )}
                  {detailPO && (
                    <div><span style={{ color: 'var(--text-muted)' }}>Total Received:</span> <span style={{ color: '#10b981', fontWeight: 700 }}>{detailPO.receivedQuantity?.toLocaleString() || 0} kg</span></div>
                  )}
                </div>
                {detailPO && detailPO.quantityKg > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <ProgressBar value={detailPO.receivedQuantity || 0} max={detailPO.quantityKg} label="Delivery Progress" />
                  </div>
                )}
              </div>
            )}

            {/* Delivery Details */}
            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>📦 Delivery Details</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', fontSize: '0.8rem' }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Bags:</span> <span style={{ fontWeight: 700 }}>{detailRecord.numberOfBags}</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Gross:</span> <span style={{ fontWeight: 700 }}>{detailRecord.grossWeightKg?.toLocaleString()} kg</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Tare:</span> <span style={{ fontWeight: 700 }}>{detailRecord.tare || 0} kg</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Net Weight:</span> <span style={{ color: '#10b981', fontWeight: 700 }}>{detailRecord.netWeightKg?.toLocaleString()} kg</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Moisture:</span> <span style={{ fontWeight: 700 }}>{detailRecord.moisturePercent ? `${detailRecord.moisturePercent}%` : '—'}</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Truck:</span> <span style={{ fontWeight: 600 }}>{detailRecord.truckNo || '—'}</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Driver:</span> <span style={{ fontWeight: 600 }}>{detailRecord.driverName || '—'}</span></div>
              </div>
              {detailRecord.notes && (
                <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic' }}>📝 {detailRecord.notes}</div>
              )}
            </div>

            {/* QC Inspection Status & Discrepancy Reconciliation */}
            <div style={{ padding: '1.2rem', background: qcResult === 'PASSED' ? 'rgba(16,185,129,.08)' : qcResult === 'PARTIAL' ? 'rgba(245,158,11,.08)' : qcResult === 'REJECTED' ? 'rgba(244,63,94,.08)' : 'rgba(99,102,241,.08)', borderRadius: 10, border: `1px solid ${qcResult === 'PASSED' ? 'rgba(16,185,129,.25)' : qcResult === 'PARTIAL' ? 'rgba(245,158,11,.25)' : qcResult === 'REJECTED' ? 'rgba(244,63,94,.25)' : 'rgba(99,102,241,.25)'}` }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <span>🔬 Independent Quality Inspection Decision</span>
                {qc && <Badge status={qc.result || 'PENDING'} />}
              </div>

              {!qc ? (
                <div style={{ fontSize: 13, color: '#f59e0b', fontWeight: 600 }}>
                  📦 Temporary Holding: Physical delivery recorded. Coffee is placed in temporary holding awaiting QC sample inspection.
                </div>
              ) : qcResult === 'PENDING' ? (
                <div style={{ fontSize: 13, color: '#f59e0b', fontWeight: 600 }}>
                  ⏳ QC Inspection In Progress — Inspection #{qc.inspectionNo} is currently being conducted by QC Officer.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, fontSize: 12 }}>
                    <div><span style={{ color: 'var(--text-muted)' }}>Inspection #:</span> <strong style={{ color: '#0d9488' }}>{qc.inspectionNo}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Grade:</span> <strong>{qc.grade?.replace(/_/g, ' ') || '—'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Score:</span> <strong>{qc.overallScore != null ? `${qc.overallScore}/100` : '—'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Moisture:</span> <strong>{qc.moisturePercent}%</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Defects:</span> <strong>{qc.primaryDefects} primary / {qc.secondaryDefects} secondary</strong></div>
                  </div>

                  {/* Quantity Breakdown & Discrepancies */}
                  <div style={{ padding: '10px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: 12, marginTop: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Physical Dock Weight: </span>
                        <strong>{detailRecord.netWeightKg?.toLocaleString()} kg</strong>
                      </div>
                      <div>
                        <span style={{ color: '#10b981', fontWeight: 700 }}>QC Accepted Quantity: </span>
                        <strong>{(qc.acceptedQuantityKg ?? (qcResult === 'PASSED' ? detailRecord.netWeightKg : 0))?.toLocaleString()} kg</strong>
                      </div>
                      <div>
                        <span style={{ color: '#f43f5e', fontWeight: 700 }}>QC Rejected Quantity: </span>
                        <strong>{(qc.rejectedQuantityKg ?? (qcResult === 'REJECTED' ? detailRecord.netWeightKg : 0))?.toLocaleString()} kg</strong>
                      </div>
                    </div>

                    {/* Discrepancy Note */}
                    {(qc.rejectedQuantityKg > 0) && (
                      <div style={{ marginTop: 8, padding: '6px 10px', background: 'rgba(244,63,94,.12)', borderRadius: 6, color: '#f43f5e', fontSize: 11, fontWeight: 700 }}>
                        ⚠️ Discrepancy Warning: {qc.rejectedQuantityKg?.toLocaleString()} kg failed quality requirements and CANNOT enter usable inventory. Only {qc.acceptedQuantityKg?.toLocaleString()} kg is eligible for warehouse intake.
                      </div>
                    )}
                  </div>

                  {(qc.notes || qc.rejectionReasons) && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic', marginTop: 2 }}>
                      <strong>QC Notes:</strong> {qc.notes || qc.rejectionReasons}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Rejection Info */}
            {detailRecord.status === 'REJECTED' && detailRecord.rejectionReason && (
              <div style={{ padding: '1rem', background: 'rgba(239,68,68,.08)', borderRadius: 8, border: '1px solid rgba(239,68,68,.25)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#ef4444', marginBottom: 4 }}>❌ Rejection Reason</div>
                <div style={{ fontSize: 13, color: '#ef4444' }}>{detailRecord.rejectionReason}</div>
                {detailRecord.rejectedAt && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Rejected: {new Date(detailRecord.rejectedAt).toLocaleString()}</div>
                )}
              </div>
            )}

            {/* Inventory Lot Info */}
            {detailRecord.inventory_lots && (
              <div style={{ padding: '1rem', background: 'rgba(16,185,129,.08)', borderRadius: 8, border: '1px solid rgba(16,185,129,.25)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#10b981', marginBottom: 4 }}>📦 Inventory Lot Created</div>
                <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                  Lot: <span style={{ fontWeight: 700, color: '#10b981' }}>{detailRecord.inventory_lots.lotNo}</span>
                  {' · '}{detailRecord.inventory_lots.availableWeightKg?.toLocaleString()} kg available
                  {detailRecord.inventory_lots.grade && <> · Grade: {detailRecord.inventory_lots.grade}</>}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              {isStorekeeper ? (
                <>
                  {canConfirm && (
                    <button onClick={openConfirm} style={{ flex: 1, padding: '10px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                      ✅ Confirm Final Acceptance & Post Accepted Coffee to Inventory
                    </button>
                  )}
                  {canReject && qcResult === 'REJECTED' && (
                    <button onClick={() => setRejectOpen(true)} style={{ flex: 1, padding: '10px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg,#f43f5e,#e11d48)', color: '#fff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                      ❌ Complete Quarantine Return to Supplier
                    </button>
                  )}
                  {['HOLDING', 'PENDING'].includes(detailRecord.status) && qcResult === 'NOT_STARTED' && (
                    <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.3)', color: '#f59e0b', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                      📦 In Temporary Holding — Awaiting QC Sampling & Inspection
                    </div>
                  )}
                  {['HOLDING', 'PENDING'].includes(detailRecord.status) && qcResult === 'PENDING' && (
                    <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.3)', color: '#f59e0b', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                      ⏳ QC Inspection In Progress
                    </div>
                  )}
                </>
              ) : (
                <>
                  {detailRecord.status === 'AWAITING_ACCEPTANCE' && (
                    <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(99,102,241,.1)', border: '1px solid rgba(99,102,241,.3)', color: '#818cf8', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                      🔒 Storekeeper Final Acceptance Required (Managers cannot bypass or finalize receiving)
                    </div>
                  )}
                  {['HOLDING', 'PENDING'].includes(detailRecord.status) && (
                    <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.3)', color: '#f59e0b', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                      📦 In Temporary Holding — Under QC Review
                    </div>
                  )}
                  {detailRecord.status === 'QUARANTINED' && (
                    <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)', color: '#ef4444', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                      🚫 Shipment Quarantined — Awaiting Storekeeper Return to Supplier
                    </div>
                  )}
                </>
              )}
              {detailRecord.status === 'CONFIRMED' && (
                <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(16,185,129,.1)', border: '1px solid rgba(16,185,129,.3)', color: '#10b981', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                  ✅ GRN Confirmed — Inventory Created
                </div>
              )}
              {detailRecord.status === 'ACCEPTED' && (
                <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(16,185,129,.1)', border: '1px solid rgba(16,185,129,.3)', color: '#10b981', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                  ✅ Coffee Accepted & Stored in Green Coffee Warehouse Inventory
                </div>
              )}
              {detailRecord.status === 'REJECTED' && (
                <div style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)', color: '#ef4444', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
                  ❌ GRN Rejected — Coffee Returned to Supplier
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ═══════ CONFIRM MODAL ═══════ */}
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Final Acceptance — Create Green Coffee Inventory Lot" icon="✅" width={520}>
        <form onSubmit={handleConfirm}>
          {/* QC Summary */}
          {detailRecord?.quality_inspections && (
            <div style={{ padding: '12px 16px', background: 'rgba(13,148,136,.08)', borderRadius: 8, border: '1px solid rgba(13,148,136,.2)', marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#0d9488', marginBottom: 6 }}>✅ QC Inspection Summary</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12 }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Inspection No:</span> <span style={{ fontWeight: 600 }}>{detailRecord.quality_inspections.inspectionNo}</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Result:</span> <span style={{ fontWeight: 700, color: detailRecord.quality_inspections.result === 'PASSED' ? '#10b981' : '#f59e0b' }}>{detailRecord.quality_inspections.result}</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Accepted Qty:</span> <span style={{ fontWeight: 700, color: '#10b981' }}>{(detailRecord.quality_inspections.acceptedQuantityKg ?? detailRecord.netWeightKg)?.toLocaleString()} kg</span></div>
                {(detailRecord.quality_inspections.rejectedQuantityKg > 0) && (
                  <div><span style={{ color: 'var(--text-muted)' }}>Rejected Qty:</span> <span style={{ fontWeight: 700, color: '#f43f5e' }}>{detailRecord.quality_inspections.rejectedQuantityKg?.toLocaleString()} kg</span></div>
                )}
                {detailRecord.quality_inspections.grade && (
                  <div><span style={{ color: 'var(--text-muted)' }}>Grade:</span> <span style={{ fontWeight: 700 }}>{detailRecord.quality_inspections.grade?.replace(/_/g, ' ')}</span></div>
                )}
              </div>
            </div>
          )}
          <div style={{ padding: '10px 14px', background: 'rgba(16,185,129,.08)', borderRadius: 8, fontSize: 13, color: '#10b981', fontWeight: 600, marginBottom: 16 }}>
            Confirming will post <strong>{(detailRecord?.quality_inspections?.acceptedQuantityKg ?? detailRecord?.netWeightKg)?.toLocaleString()} kg</strong> of green coffee to the selected warehouse inventory.
            {(detailRecord?.quality_inspections?.rejectedQuantityKg > 0) && (
              <div style={{ marginTop: 4, color: '#f59e0b' }}>⚠️ {detailRecord.quality_inspections.rejectedQuantityKg?.toLocaleString()} kg rejected portion will NOT enter inventory.</div>
            )}
          </div>
          <div style={{ padding: '10px 14px', background: 'rgba(99,102,241,.06)', borderRadius: 8, fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16, border: '1px solid rgba(99,102,241,.15)' }}>
            <strong>Coffee Origin & Supplier</strong> are automatically inherited from the Purchase Order linked to this GRN — no manual selection required.
          </div>
          <div className="modal-field">
            <label className="modal-label">Destination Warehouse *</label>
            <select className="modal-input modal-select" required value={confirmForm.warehouseId} onChange={e => setConfirmForm(p => ({ ...p, warehouseId: e.target.value }))}>
              <option value="">— Select Green Coffee Warehouse —</option>
              {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}{w.location ? ` — ${w.location}` : ''}</option>)}
            </select>
          </div>
          <div className="modal-field">
            <label className="modal-label">Confirmed Accepted Weight (kg) *</label>
            <input
              className="modal-input"
              type="number"
              step="0.01"
              min="0.01"
              max={qcResult === 'PASSED' ? detailRecord?.netWeightKg : qc?.acceptedQuantityKg ?? detailRecord?.netWeightKg}
              required
              value={confirmForm.acceptedWeightKg}
              onChange={e => setConfirmForm(p => ({ ...p, acceptedWeightKg: e.target.value }))}
            />
          </div>
          <SubmitBtn loading={confirmSaving} label="Confirm Final Acceptance & Create Inventory Lot" onCancel={() => setConfirmOpen(false)} />
        </form>
      </Modal>

      {/* ═══════ REJECT MODAL ═══════ */}
      <Modal open={rejectOpen} onClose={() => { setRejectOpen(false); setRejectReason(''); }} title="Reject GRN" icon="❌" width={440}>
        <form onSubmit={handleReject}>
          <div style={{ padding: '10px 14px', background: 'rgba(244,63,94,.08)', borderRadius: 8, fontSize: 13, color: '#f43f5e', fontWeight: 600, marginBottom: 16 }}>
            This will reject the GRN and initiate a return to supplier if QC failed.
          </div>
          <div className="modal-field">
            <label className="modal-label">Rejection Reason *</label>
            <textarea className="modal-input" required value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3} style={{ resize: 'vertical' }} placeholder="Reason for rejection..." />
          </div>
          <SubmitBtn loading={rejectSaving} label="Confirm Rejection" onCancel={() => { setRejectOpen(false); setRejectReason(''); }} />
        </form>
      </Modal>

      {/* ═══════ CREATE GRN MODAL ═══════ */}
      <Modal open={open} onClose={() => { setOpen(false); resetForm(); }} title="Record GRN — Goods Received Note" icon="📥" width={600}>
        <form onSubmit={submit}>
          {/* Purchase Order Selection */}
          <div className="modal-field">
            <label className="modal-label">Purchase Order * <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: 11 }}>(required — coffee origin and supplier are auto-linked from PO)</span></label>
            <select className="modal-input modal-select" required value={form.purchaseOrderId} onChange={e => handlePOSelect(e.target.value)}>
              <option value="">— Select Purchase Order —</option>
              {pos.map((po: any) => {
                const origin = po.purchase_requests?.coffee_origins;
                const receivedQty = po.receiving_records
                  ?.filter((r: any) => ['ACCEPTED', 'CONFIRMED'].includes(r.status))
                  .reduce((sum: number, r: any) => sum + (r.acceptedWeightKg || r.netWeightKg), 0) || 0;
                const remaining = Math.max(0, po.quantityKg - receivedQty);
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
            <div style={{ padding: '1rem', background: 'rgba(99,102,241,0.1)', borderRadius: 8, marginBottom: '1rem', border: '1px solid rgba(99,102,241,0.3)' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#6366f1', marginBottom: 8 }}>📄 Purchase Order Details</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8rem' }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Supplier:</span>{' '}<span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{selectedPO.suppliers?.name}</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Origin:</span>{' '}<span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{selectedPO.purchase_requests?.coffee_origins?.name || '—'}</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Ordered:</span>{' '}<span style={{ color: '#f59e0b', fontWeight: 700 }}>{selectedPO.quantityKg?.toLocaleString()} kg</span></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Remaining:</span>{' '}<span style={{ color: '#10b981', fontWeight: 700 }}>{selectedPO.remainingQuantity?.toLocaleString()} kg</span></div>
              </div>
            </div>
          )}

          {/* Form Fields */}
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Number of Bags *</label>
              <input className="modal-input" type="number" required min={1} value={form.numberOfBags} onChange={e => f('numberOfBags', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Gross Weight (kg) *</label>
              <input className="modal-input" type="number" required min={1} value={form.grossWeightKg} onChange={e => f('grossWeightKg', e.target.value)} />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Tare Weight (kg)</label>
              <input className="modal-input" type="number" min={0} value={form.tare} onChange={e => f('tare', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Moisture %</label>
              <input className="modal-input" type="number" step="0.1" min={0} max={30} value={form.moisturePercent} onChange={e => f('moisturePercent', e.target.value)} />
            </div>
          </div>

          {/* Net Weight Display */}
          {(Number(form.grossWeightKg) - Number(form.tare)) > 0 && (
            <div style={{ padding: '10px 14px', background: 'rgba(16,185,129,.1)', borderRadius: 8, fontSize: 13, color: '#10b981', fontWeight: 700, marginBottom: '1rem' }}>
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
              <input className="modal-input" value={form.driverName} onChange={e => f('driverName', e.target.value)} placeholder="Tesfaye Bekele" />
            </div>
            <div className="modal-field">
              <label className="modal-label">Truck No</label>
              <input className="modal-input" value={form.truckNo} onChange={e => f('truckNo', e.target.value)} placeholder="AA-12345" />
            </div>
          </div>
          <div className="modal-field">
            <label className="modal-label">Notes / Remarks</label>
            <textarea className="modal-input" value={form.notes} onChange={e => f('notes', e.target.value)} rows={2} style={{ resize: 'vertical' }} placeholder="Quality observations, issues, etc." />
          </div>
          <SubmitBtn loading={saving} label="Record GRN" onCancel={() => { setOpen(false); resetForm(); }} />
        </form>
      </Modal>
    </div>
  );
}
