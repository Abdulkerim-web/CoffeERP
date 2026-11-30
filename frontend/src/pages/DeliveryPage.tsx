import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';
import { useAuthStore } from '../store/authStore';
import DriverDeliveryWorkspace from '../components/DriverDeliveryWorkspace';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function DeliveryPage() {
  const user = useAuthStore((s) => s.user);
  const isDriver = user?.role === 'DELIVERY_DRIVER';
  const canAssign = user?.role === 'GENERAL_MANAGER' || user?.role === 'OPERATIONS_MANAGER';
  if (isDriver) {
    return <DriverDeliveryWorkspace />;
  }

  const [data, setData]       = useState<any[]>([]);
  const [readyQueue, setReadyQueue] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [orders, setOrders]   = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [stageFilter, setStageFilter] = useState<'ALL' | 'ASSIGNED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'FAILED'>('ALL');
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [toast, setToast]     = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [form, setForm]       = useState({ orderId:'', driverId:'', vehicleNo:'', scheduledDate:'', deliveryAddress:'', recipientName:'', notes:'' });

  // Assign / Reassign Driver modal (via Fulfillment)
  const [assignTarget, setAssignTarget] = useState<{ mode: 'assign' | 'reassign'; fulfillmentId: string; orderNo: string; customerName: string; weightKg: number; deliveryAddress: string } | null>(null);
  const [assignForm, setAssignForm] = useState({ driverId: '', vehicleNo: '', scheduledDate: '', deliveryAddress: '', notes: '' });
  const [assignErr, setAssignErr] = useState<string | null>(null);

  // POD completion modal
  const [podTarget, setPodTarget] = useState<any | null>(null);
  const [podForm, setPodForm] = useState({ recipientName: '', podPhotoUrl: '', notes: '' });

  // Failed delivery modal
  const [failTarget, setFailTarget] = useState<any | null>(null);
  const [failForm, setFailForm] = useState({ failureReason: '', notes: '' });

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, s, o, drv, rq] = await Promise.all([
        api.get('/delivery'),
        api.get('/delivery/stats').catch(()=>null),
        api.get('/orders?limit=100').catch(()=>null),
        api.get('/delivery/drivers').catch(()=>null),
        api.get('/fulfillment?status=PREPARATION_APPROVED').catch(()=>null),
      ]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      if (s?.data?.data) setSummary(s.data.data);
      if (o?.data?.data) {
        const allOrders = Array.isArray(o.data.data)?o.data.data:[];
        setOrders(allOrders.filter((ord:any)=>['PACKED','CONFIRMED','PARTIALLY_FULFILLED'].includes(ord.status)));
      }
      if (drv?.data?.data) {
        setDrivers(Array.isArray(drv.data.data)?drv.data.data:[]);
      }
      setReadyQueue(Array.isArray(rq?.data?.data) ? rq.data.data : []);
    } catch { setData([]); } finally { setLoad(false); }
  }

  function validateDateStr(dateStr: string): string | null {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    const y = d.getUTCFullYear();
    if (Number.isNaN(d.getTime()) || y < 2000 || y > 2100) {
      return 'Scheduled date must have a valid year between 2000 and 2100.';
    }
    return null;
  }

  async function submitAssignDriver(e: React.FormEvent) {
    e.preventDefault();
    if (!assignTarget || saving) return;
    const dateErr = validateDateStr(assignForm.scheduledDate);
    if (dateErr) { setAssignErr(dateErr); return; }

    setSave(true);
    setAssignErr(null);
    try {
      const endpoint = assignTarget.mode === 'reassign'
        ? `/fulfillment/${assignTarget.fulfillmentId}/reassign-driver`
        : `/fulfillment/${assignTarget.fulfillmentId}/assign-driver`;
      const res = await api.post(endpoint, {
        driverId: assignForm.driverId,
        vehicleNo: assignForm.vehicleNo || undefined,
        scheduledDate: assignForm.scheduledDate || undefined,
        deliveryAddress: assignForm.deliveryAddress || undefined,
        notes: assignForm.notes || undefined,
      });
      const driverName = drivers.find((d) => d.id === assignForm.driverId)?.name || 'Driver';
      setAssignTarget(null);
      await load();
      showToast('success', `${res.data?.message || 'Driver assigned'} — ${driverName} has been notified for ${assignTarget.orderNo}.`);
    } catch (err: any) {
      await load();
      setAssignErr(err?.response?.data?.message || 'Failed to assign delivery person');
    } finally {
      setSave(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const dateErr = validateDateStr(form.scheduledDate);
    if (dateErr) { alert(dateErr); return; }
    setSave(true);
    try {
      const payload: any = { orderId:form.orderId };
      if (form.driverId) payload.driverId = form.driverId;
      if (form.vehicleNo) payload.vehicleNo = form.vehicleNo;
      if (form.scheduledDate) payload.scheduledDate = new Date(form.scheduledDate).toISOString();
      if (form.deliveryAddress) payload.deliveryAddress = form.deliveryAddress;
      if (form.recipientName) payload.recipientName = form.recipientName;
      if (form.notes) payload.notes = form.notes;
      await api.post('/delivery', payload);
      setOpen(false); load(); resetForm();
      showToast('success', 'Delivery created and driver notified.');
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create delivery'); }
    finally { setSave(false); }
  }

  async function dispatch(id: string) {
    try { await api.put(`/delivery/${id}/dispatch`); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to dispatch'); }
  }

  async function submitPod(e: React.FormEvent) {
    e.preventDefault();
    if (!podTarget || saving) return;
    setSave(true);
    try {
      await api.put(`/delivery/${podTarget.id}/complete`, {
        recipientName: podForm.recipientName.trim(),
        podPhotoUrl: podForm.podPhotoUrl.trim() || undefined,
        notes: podForm.notes.trim() || undefined,
      });
      setPodTarget(null);
      setPodForm({ recipientName: '', podPhotoUrl: '', notes: '' });
      load();
    } catch (err:any) {
      alert(err?.response?.data?.message ?? 'Failed to complete delivery');
    } finally { setSave(false); }
  }

  async function submitFail(e: React.FormEvent) {
    e.preventDefault();
    if (!failTarget || saving) return;
    setSave(true);
    try {
      await api.put(`/delivery/${failTarget.id}/fail`, {
        failureReason: failForm.failureReason.trim(),
        notes: failForm.notes.trim() || undefined,
      });
      setFailTarget(null);
      setFailForm({ failureReason: '', notes: '' });
      load();
    } catch (err:any) {
      alert(err?.response?.data?.message ?? 'Failed to record delivery failure');
    } finally { setSave(false); }
  }

  function resetForm() { setForm({ orderId:'', driverId:'', vehicleNo:'', scheduledDate:'', deliveryAddress:'', recipientName:'', notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  function onOrderChange(orderId: string) {
    const ord = orders.find((o:any)=>o.id===orderId);
    setForm(p=>({ ...p, orderId, deliveryAddress: ord?.deliveryAddress||'', recipientName: ord?.customers?.contactPerson||'' }));
  }

  const filteredData = data.filter((d: any) => stageFilter === 'ALL' || d.status === stageFilter);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>
            🚚 Delivery &amp; Dispatch
          </h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>
            {readyQueue.length} ready for driver assignment · {data.length} active/historical deliveries · {summary?.outForDelivery||0} en route
          </p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button onClick={load} className="btn-secondary">🔄 Refresh</button>
          <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#06b6d4,#0891b2)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Prepare Delivery</button>
        </div>
      </div>

      {toast && (
        <div style={{ padding:'0.85rem 1rem', borderRadius:10, background: toast.type==='success'?'rgba(16,185,129,0.14)':'rgba(239,68,68,0.14)', border:`1px solid ${toast.type==='success'?'#10b981':'#ef4444'}`, color: toast.type==='success'?'#34d399':'#fca5a5', fontWeight:600, fontSize:13 }}>
          {toast.text}
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[
          ['Ready to Assign', readyQueue.length, '🆕', '#8b5cf6'],
          ['Assigned', summary?.pending ?? data.filter((d:any)=>d.status==='ASSIGNED').length, '📋', '#6366f1'],
          ['En Route', summary?.outForDelivery ?? data.filter((d:any)=>d.status==='OUT_FOR_DELIVERY').length, '🛣️', '#f59e0b'],
          ['Delivered', summary?.delivered ?? data.filter((d:any)=>d.status==='DELIVERED').length, '✅', '#10b981'],
        ].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:28, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Ready for Driver Assignment Queue */}
      {readyQueue.length > 0 && (
        <div className="card" style={{ padding:'1.1rem', borderLeft:'4px solid #8b5cf6' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
            <h3 style={{ margin:0, fontSize:'1rem', fontWeight:800 }}>🆕 Ready for Driver Assignment ({readyQueue.length})</h3>
            <span style={{ fontSize:11.5, color:'var(--text-muted)' }}>Preparation approved — assign a Delivery Person</span>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {readyQueue.map((ful: any) => {
              const qty = Number(ful.netWeightKg ?? ful.preparedQtyKg ?? ful.orderedQtyKg ?? 0);
              const addr = ful.order?.deliveryAddress || ful.order?.customers?.address || 'Customer address';
              return (
                <div key={ful.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:10, padding:'10px 14px', borderRadius:10, background:'rgba(139,92,246,0.08)', border:'1px solid rgba(139,92,246,0.28)' }}>
                  <div>
                    <div style={{ fontWeight:800, fontSize:13.5, color:'var(--text-primary)' }}>
                      {ful.order?.orderNo} · {ful.order?.customers?.name || 'Customer'} <span style={{ color:'#fbbf24' }}>({qty} kg)</span>
                    </div>
                    <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:2 }}>
                      📍 {addr} · Storekeeper: {ful.storekeeper?.name || 'Warehouse'}
                    </div>
                  </div>
                  {canAssign ? (
                    <button
                      onClick={() => {
                        setAssignErr(null);
                        setAssignTarget({
                          mode: 'assign',
                          fulfillmentId: ful.id,
                          orderNo: ful.order?.orderNo || '',
                          customerName: ful.order?.customers?.name || 'Customer',
                          weightKg: qty,
                          deliveryAddress: addr,
                        });
                        setAssignForm({
                          driverId: '',
                          vehicleNo: '',
                          scheduledDate: ful.order?.deliveryDate ? String(ful.order.deliveryDate).slice(0, 10) : '',
                          deliveryAddress: addr,
                          notes: '',
                        });
                      }}
                      style={{ padding:'8px 16px', borderRadius:8, border:'none', background:'linear-gradient(135deg,#8b5cf6,#6366f1)', color:'#fff', fontWeight:800, fontSize:12.5, cursor:'pointer' }}
                    >
                      🚚 Assign Driver
                    </button>
                  ) : (
                    <span style={{ fontSize:11.5, color:'#a78bfa', fontWeight:600 }}>Awaiting Manager Assignment</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Stage Filter Tabs */}
      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        {[
          ['ALL', `All (${data.length})`],
          ['ASSIGNED', `Assigned (${data.filter((d:any)=>d.status==='ASSIGNED').length})`],
          ['OUT_FOR_DELIVERY', `En Route (${data.filter((d:any)=>d.status==='OUT_FOR_DELIVERY').length})`],
          ['DELIVERED', `Delivered (${data.filter((d:any)=>d.status==='DELIVERED').length})`],
          ['FAILED', `Failed (${data.filter((d:any)=>d.status==='FAILED').length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setStageFilter(k as any)}
            style={{
              padding:'6px 12px', borderRadius:8, fontSize:12, fontWeight:700, cursor:'pointer',
              border: stageFilter === k ? '1px solid #06b6d4' : '1px solid rgba(255,255,255,0.1)',
              background: stageFilter === k ? 'rgba(6,182,212,0.15)' : 'transparent',
              color: stageFilter === k ? '#22d3ee' : 'var(--text-muted)',
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           filteredData.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No deliveries in this stage.</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Delivery No','Order','Customer','Vehicle','Driver','Address','Scheduled','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{filteredData.map((d:any)=>(
                <tr key={d.id}>
                  <td style={{...td,color:'#06b6d4',fontWeight:700,fontSize:'0.75rem'}}>{d.deliveryNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{d.orders?.orderNo||'—'}</td>
                  <td style={td}>{d.orders?.customers?.name||'—'}</td>
                  <td style={td}>{d.vehicleNo||'—'}</td>
                  <td style={td}>{d.users_delivery_records_driverIdTousers?.name||'Unassigned'}</td>
                  <td style={{...td,maxWidth:150}}>{d.deliveryAddress||'—'}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{d.scheduledDate?new Date(d.scheduledDate).toLocaleDateString():'—'}</td>
                  <td style={td}><Badge status={d.status}/></td>
                  <td style={td}>
                    <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                      {d.status==='ASSIGNED' && canAssign && d.fulfillmentId && d.handoverStatus==='PENDING' && (
                        <button
                          onClick={() => {
                            setAssignErr(null);
                            setAssignTarget({
                              mode: 'reassign',
                              fulfillmentId: d.fulfillmentId,
                              orderNo: d.orders?.orderNo || '',
                              customerName: d.orders?.customers?.name || 'Customer',
                              weightKg: Number(d.declaredWeightKg || 0),
                              deliveryAddress: d.deliveryAddress || '',
                            });
                            setAssignForm({
                              driverId: d.driverId || '',
                              vehicleNo: d.vehicleNo || '',
                              scheduledDate: d.scheduledDate ? String(d.scheduledDate).slice(0, 10) : '',
                              deliveryAddress: d.deliveryAddress || '',
                              notes: '',
                            });
                          }}
                          style={{ padding:'4px 8px', fontSize:11, fontWeight:700, borderRadius:6, border:'1px solid #8b5cf6', background:'rgba(139,92,246,.12)', color:'#a78bfa', cursor:'pointer', whiteSpace:'nowrap' }}
                        >
                          🔄 Reassign
                        </button>
                      )}
                      {d.status==='ASSIGNED' && (
                        <button onClick={()=>dispatch(d.id)} style={{ padding:'4px 8px', fontSize:11, fontWeight:700, borderRadius:6, border:'1px solid #f59e0b', background:'rgba(245,158,11,.12)', color:'#f59e0b', cursor:'pointer', whiteSpace:'nowrap' }}>🚚 Dispatch</button>
                      )}
                      {d.status==='OUT_FOR_DELIVERY' && (
                        <>
                          <button
                            onClick={()=>{
                              setPodTarget(d);
                              setPodForm({ recipientName: d.recipientName || '', podPhotoUrl: '', notes: '' });
                            }}
                            style={{ padding:'4px 8px', fontSize:11, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer', whiteSpace:'nowrap' }}
                          >
                            ✅ Confirm POD
                          </button>
                          <button
                            onClick={()=>{
                              setFailTarget(d);
                              setFailForm({ failureReason: '', notes: '' });
                            }}
                            style={{ padding:'4px 8px', fontSize:11, fontWeight:700, borderRadius:6, border:'1px solid #ef4444', background:'rgba(239,68,68,.12)', color:'#ef4444', cursor:'pointer', whiteSpace:'nowrap' }}
                          >
                            ✖ Fail
                          </button>
                        </>
                      )}
                      {d.status==='DELIVERED' && d.recipientName && (
                        <span style={{ fontSize:11, color:'#10b981' }}>POD: {d.recipientName}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>

      {/* Assign / Reassign Driver Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => { if (!saving) setAssignTarget(null); }}
        title={`${assignTarget?.mode === 'reassign' ? 'Reassign' : 'Assign'} Delivery Person — ${assignTarget?.orderNo || ''}`}
        icon="🚚"
        width={540}
      >
        {assignTarget && (
          <form onSubmit={submitAssignDriver} style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {assignErr && (
              <div style={{ padding:'8px 12px', borderRadius:8, background:'rgba(239,68,68,0.14)', border:'1px solid #ef4444', color:'#fca5a5', fontSize:12.5 }}>
                ⚠️ {assignErr}
              </div>
            )}
            <div style={{ padding:'10px 12px', borderRadius:8, background:'rgba(255,255,255,0.04)', fontSize:12.5 }}>
              <div><strong>Customer:</strong> {assignTarget.customerName} · <strong>Qty:</strong> {assignTarget.weightKg} kg</div>
              <div style={{ color:'var(--text-muted)', marginTop:2 }}><strong>Destination:</strong> {assignTarget.deliveryAddress}</div>
            </div>

            {drivers.length === 0 ? (
              <div style={{ padding:'1rem', borderRadius:8, background:'rgba(245,158,11,0.1)', color:'#fbbf24', fontSize:12.5 }}>
                No active Delivery Drivers found. Activate or create a user with the <code>DELIVERY_DRIVER</code> role first.
              </div>
            ) : (
              <div className="modal-field">
                <label className="modal-label">Eligible Delivery Person *</label>
                <select className="modal-input modal-select" required value={assignForm.driverId} onChange={(e)=>setAssignForm(p=>({...p, driverId: e.target.value}))}>
                  <option value="">Choose Delivery Person...</option>
                  {drivers.map((drv:any)=><option key={drv.id} value={drv.id}>{drv.name} ({drv.phone || drv.email})</option>)}
                </select>
              </div>
            )}

            <div className="modal-row">
              <div className="modal-field">
                <label className="modal-label">Vehicle Plate #</label>
                <input className="modal-input" value={assignForm.vehicleNo} onChange={(e)=>setAssignForm(p=>({...p, vehicleNo: e.target.value}))} placeholder="e.g. AA-3-44210" />
              </div>
              <div className="modal-field">
                <label className="modal-label">Scheduled Date</label>
                <input className="modal-input" type="date" min="2020-01-01" max="2099-12-31" value={assignForm.scheduledDate} onChange={(e)=>setAssignForm(p=>({...p, scheduledDate: e.target.value}))} />
              </div>
            </div>

            <div className="modal-field">
              <label className="modal-label">Delivery Destination</label>
              <input className="modal-input" value={assignForm.deliveryAddress} onChange={(e)=>setAssignForm(p=>({...p, deliveryAddress: e.target.value}))} />
            </div>

            <SubmitBtn loading={saving} label={assignTarget.mode === 'reassign' ? 'Confirm Reassignment' : 'Confirm Driver Assignment'} onCancel={()=>setAssignTarget(null)} />
          </form>
        )}
      </Modal>

      {/* Create Delivery Modal */}
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Prepare Delivery & Assign Driver" icon="🚚" width={540}>
        <form onSubmit={submit}>
          <div className="modal-field"><label className="modal-label">Packaged / Confirmed Order *</label>
            <select className="modal-input modal-select" required value={form.orderId} onChange={e=>onOrderChange(e.target.value)}>
              <option value="">— Select Ready Order —</option>
              {orders.map((o:any)=><option key={o.id} value={o.id}>{o.orderNo} · {o.customers?.name||'Unknown'} · {o.status} · ETB {(o.totalAmount||0).toLocaleString()}</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Assign Driver</label>
              <select className="modal-input modal-select" value={form.driverId} onChange={e=>f('driverId',e.target.value)}>
                <option value="">— Select Driver —</option>
                {drivers.map((drv:any)=><option key={drv.id} value={drv.id}>{drv.name}</option>)}
              </select>
            </div>
            <div className="modal-field"><label className="modal-label">Vehicle Plate No</label><input className="modal-input" value={form.vehicleNo} onChange={e=>f('vehicleNo',e.target.value)} placeholder="AA-12345"/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Scheduled Date</label><input className="modal-input" type="date" min="2020-01-01" max="2099-12-31" value={form.scheduledDate} onChange={e=>f('scheduledDate',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">Expected Recipient</label><input className="modal-input" value={form.recipientName} onChange={e=>f('recipientName',e.target.value)} placeholder="Recipient name"/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Delivery Address</label><input className="modal-input" value={form.deliveryAddress} onChange={e=>f('deliveryAddress',e.target.value)} placeholder="Bole, Addis Ababa"/></div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Handling notes..."/></div>
          <SubmitBtn loading={saving} label="Create Delivery" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>

      {/* Proof of Delivery (POD) Modal */}
      <Modal open={Boolean(podTarget)} onClose={()=>setPodTarget(null)} title={`Confirm Proof of Delivery: ${podTarget?.deliveryNo||''}`} icon="✅" width={480}>
        <form onSubmit={submitPod} style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <div className="modal-field">
            <label className="modal-label">Recipient Full Name *</label>
            <input className="modal-input" required value={podForm.recipientName} onChange={e=>setPodForm(p=>({...p, recipientName: e.target.value}))} placeholder="Person who received the coffee" />
          </div>
          <div className="modal-field">
            <label className="modal-label">POD Photo / Reference URL (optional)</label>
            <input className="modal-input" value={podForm.podPhotoUrl} onChange={e=>setPodForm(p=>({...p, podPhotoUrl: e.target.value}))} placeholder="https://... or signed receipt ref" />
          </div>
          <div className="modal-field">
            <label className="modal-label">Delivery Notes</label>
            <textarea className="modal-input" rows={2} value={podForm.notes} onChange={e=>setPodForm(p=>({...p, notes: e.target.value}))} placeholder="Condition, delivery time remarks..." />
          </div>
          <SubmitBtn loading={saving} label="Confirm Delivery & Generate Invoice" onCancel={()=>setPodTarget(null)} />
        </form>
      </Modal>

      {/* Report Failed Delivery Modal */}
      <Modal open={Boolean(failTarget)} onClose={()=>setFailTarget(null)} title={`Report Failed Delivery: ${failTarget?.deliveryNo||''}`} icon="❌" width={460}>
        <form onSubmit={submitFail} style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <div className="modal-field">
            <label className="modal-label">Failure Reason *</label>
            <input className="modal-input" required value={failForm.failureReason} onChange={e=>setFailForm(p=>({...p, failureReason: e.target.value}))} placeholder="e.g. Customer closed, unreachable" />
          </div>
          <div className="modal-field">
            <label className="modal-label">Notes</label>
            <textarea className="modal-input" rows={2} value={failForm.notes} onChange={e=>setFailForm(p=>({...p, notes: e.target.value}))} />
          </div>
          <SubmitBtn loading={saving} label="Record Failure" onCancel={()=>setFailTarget(null)} />
        </form>
      </Modal>
    </div>
  );
}
