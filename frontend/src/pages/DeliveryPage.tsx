import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function DeliveryPage() {
  const [data, setData]       = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [orders, setOrders]   = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [form, setForm]       = useState({ orderId:'', vehicleNo:'', scheduledDate:'', deliveryAddress:'', recipientName:'', notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, s, o] = await Promise.all([api.get('/delivery'), api.get('/delivery/stats').catch(()=>null), api.get('/orders')]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      if (s?.data?.data) setSummary(s.data.data);
      // Only orders without a delivery record
      const allOrders = Array.isArray(o.data?.data)?o.data.data:[];
      setOrders(allOrders.filter((ord:any)=>ord.status!=='DELIVERED'&&ord.status!=='CANCELLED'));
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      const payload: any = { orderId:form.orderId };
      if (form.vehicleNo) payload.vehicleNo = form.vehicleNo;
      if (form.scheduledDate) payload.scheduledDate = new Date(form.scheduledDate).toISOString();
      if (form.deliveryAddress) payload.deliveryAddress = form.deliveryAddress;
      if (form.recipientName) payload.recipientName = form.recipientName;
      if (form.notes) payload.notes = form.notes;
      await api.post('/delivery', payload);
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create delivery'); }
    finally { setSave(false); }
  }
  async function dispatch(id: string) {
    try { await api.put(`/delivery/${id}/dispatch`); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  async function complete(id: string) {
    try { await api.put(`/delivery/${id}/complete`); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  function resetForm() { setForm({ orderId:'', vehicleNo:'', scheduledDate:'', deliveryAddress:'', recipientName:'', notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  // Auto-fill address from selected order
  function onOrderChange(orderId: string) {
    const ord = orders.find((o:any)=>o.id===orderId);
    setForm(p=>({ ...p, orderId, deliveryAddress: ord?.deliveryAddress||'' }));
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🚚 Delivery</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} records · {summary?.outForDelivery||0} en route</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#06b6d4,#0891b2)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Dispatch Delivery</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total',summary?.total||data.length,'🚚','#06b6d4'],['Assigned',summary?.pending||0,'📋','#6366f1'],['En Route',summary?.outForDelivery||0,'🛣️','#f59e0b'],['Delivered',summary?.delivered||0,'✅','#10b981']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:28, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No deliveries yet. Click "+ Dispatch Delivery".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Delivery No','Order','Customer','Vehicle','Driver','Address','Scheduled','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((d:any)=>(
                <tr key={d.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#06b6d4',fontWeight:700,fontSize:'0.75rem'}}>{d.deliveryNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{d.order?.orderNo||'—'}</td>
                  <td style={td}>{d.order?.customer?.name||'—'}</td>
                  <td style={td}>{d.vehicleNo||'—'}</td>
                  <td style={td}>{d.driver?.name||'—'}</td>
                  <td style={{...td,maxWidth:140}}>{d.deliveryAddress||'—'}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{d.scheduledDate?new Date(d.scheduledDate).toLocaleDateString():'—'}</td>
                  <td style={td}><Badge status={d.status}/></td>
                  <td style={td}>
                    <div style={{ display:'flex', gap:6 }}>
                      {d.status==='ASSIGNED' && <button onClick={()=>dispatch(d.id)} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #f59e0b', background:'rgba(245,158,11,.12)', color:'#f59e0b', cursor:'pointer', whiteSpace:'nowrap' }}>🚚 Dispatch</button>}
                      {d.status==='OUT_FOR_DELIVERY' && <button onClick={()=>complete(d.id)} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer', whiteSpace:'nowrap' }}>✅ Complete</button>}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Dispatch Delivery" icon="🚚" width={540}>
        <form onSubmit={submit}>
          <div className="modal-field"><label className="modal-label">Order *</label>
            <select className="modal-input modal-select" required value={form.orderId} onChange={e=>onOrderChange(e.target.value)}>
              <option value="">— Select Order —</option>
              {orders.map((o:any)=><option key={o.id} value={o.id}>{o.orderNo} · {o.customer?.name||'Unknown'} · ETB {(o.totalAmount||0).toLocaleString()}</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Vehicle Plate No</label><input className="modal-input" value={form.vehicleNo} onChange={e=>f('vehicleNo',e.target.value)} placeholder="AA-12345"/></div>
            <div className="modal-field"><label className="modal-label">Scheduled Date</label><input className="modal-input" type="date" value={form.scheduledDate} onChange={e=>f('scheduledDate',e.target.value)}/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Delivery Address</label><input className="modal-input" value={form.deliveryAddress} onChange={e=>f('deliveryAddress',e.target.value)} placeholder="Bole, Addis Ababa"/></div>
          <div className="modal-field"><label className="modal-label">Recipient Name</label><input className="modal-input" value={form.recipientName} onChange={e=>f('recipientName',e.target.value)} placeholder="Name of person receiving delivery"/></div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Special instructions, handling notes..."/></div>
          <SubmitBtn loading={saving} label="Create Delivery" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
