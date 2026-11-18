import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function ProcurementPage() {
  const [data, setData]       = useState<any[]>([]);
  const [suppliers, setSupps] = useState<any[]>([]);
  const [origins, setOrigins] = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [form, setForm]       = useState({ 
    supplierId:'', 
    originId:'', 
    quantityKg:500, 
    estimatedPricePerKg:120, 
    notes:'',
    responseDeadline:'',
    qualityRequirements:'',
    deliveryLocation:'',
    paymentTerms:''
  });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, s, o] = await Promise.all([
        api.get('/purchasing-requests/manager/all'),
        api.get('/suppliers'),
        api.get('/inventory/origins'),
      ]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      setSupps(Array.isArray(s.data?.data)?s.data.data:[]);
      setOrigins(Array.isArray(o.data?.data)?o.data.data:[]);
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      const payload = {
        ...form,
        quantityKg: Number(form.quantityKg),
        estimatedPricePerKg: Number(form.estimatedPricePerKg),
        responseDeadline: form.responseDeadline ? new Date(form.responseDeadline).toISOString() : undefined,
      };
      await api.post('/purchasing-requests', payload);
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to submit request'); }
    finally { setSave(false); }
  }
  async function approve(id: string) {
    try { 
      await api.put(`/purchasing-requests/manager/${id}/approve`); 
      load(); 
    } catch (err:any) { 
      alert(err?.response?.data?.message ?? 'Failed to approve. Ensure supplier has accepted first.'); 
    }
  }
  function resetForm() { 
    setForm({ 
      supplierId:'', 
      originId:'', 
      quantityKg:500, 
      estimatedPricePerKg:120, 
      notes:'',
      responseDeadline:'',
      qualityRequirements:'',
      deliveryLocation:'',
      paymentTerms:''
    }); 
  }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  const totalKg  = data.reduce((s:number,r:any)=>s+(r.quantityKg||0),0);
  const totalEst = data.reduce((s:number,r:any)=>s+(r.totalEstimated||0),0);
  const pending  = data.filter((r:any)=>r.status==='PENDING').length;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🛒 Procurement</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} requests · {totalKg.toLocaleString()} kg ordered</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Request</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Requests',data.length,'📋','#6366f1'],['Pending',pending,'⏳','#f59e0b'],['Total Qty',`${(totalKg/1000).toFixed(1)}K kg`,'📦','#10b981'],['Est. Value',`ETB ${(totalEst/1000000).toFixed(1)}M`,'💰','#06b6d4']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:22, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No purchase requests. Click "+ New Request".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Request No','Supplier','Origin','Qty (kg)','Price/kg','Total Est.','Supplier Status','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((r:any)=>(
                <tr key={r.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#6366f1',fontWeight:700,fontSize:'0.75rem'}}>{r.requestNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{r.suppliers?.name||'—'}</td>
                  <td style={td}>{r.coffee_origins?.name||'—'}</td>
                  <td style={{...td,color:'#10b981',fontWeight:700}}>{(r.quantityKg||0).toLocaleString()}</td>
                  <td style={td}>ETB {r.estimatedPricePerKg}</td>
                  <td style={{...td,color:'#f59e0b',fontWeight:700}}>ETB {(r.totalEstimated||0).toLocaleString()}</td>
                  <td style={td}><Badge status={r.supplierStatus||'PENDING'}/></td>
                  <td style={td}><Badge status={r.status}/></td>
                  <td style={td}>
                    {r.status==='PENDING' && r.supplierStatus==='ACCEPTED' && (
                      <button onClick={()=>approve(r.id)} style={{ padding:'4px 10px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer' }}>✅ Approve</button>
                    )}
                    {r.status==='PENDING' && r.supplierStatus!=='ACCEPTED' && (
                      <span style={{ fontSize:10, color:'var(--text-muted)', fontStyle:'italic' }}>Awaiting supplier</span>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="New Purchase Request" icon="🛒" width={540}>
        <form onSubmit={submit}>
          <div className="modal-field"><label className="modal-label">Supplier *</label>
            <select className="modal-input modal-select" required value={form.supplierId} onChange={e=>f('supplierId',e.target.value)}>
              <option value="">— Select Supplier —</option>
              {suppliers.map((s:any)=><option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="modal-field"><label className="modal-label">Coffee Origin *</label>
            <select className="modal-input modal-select" required value={form.originId} onChange={e=>f('originId',e.target.value)}>
              <option value="">— Select Origin —</option>
              {origins.map((o:any)=><option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Quantity (kg) *</label><input className="modal-input" type="number" required min={1} value={form.quantityKg} onChange={e=>f('quantityKg',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">Est. Price / kg (ETB) *</label><input className="modal-input" type="number" required min={0} value={form.estimatedPricePerKg} onChange={e=>f('estimatedPricePerKg',e.target.value)}/></div>
          </div>
          {Number(form.quantityKg)>0 && Number(form.estimatedPricePerKg)>0 && (
            <div style={{ padding:'10px 14px', background:'rgba(99,102,241,.1)', borderRadius:8, fontSize:13, color:'#6366f1', fontWeight:700 }}>
              💰 Est. Total: ETB {(Number(form.quantityKg)*Number(form.estimatedPricePerKg)).toLocaleString()}
            </div>
          )}
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Response Deadline</label><input className="modal-input" type="date" value={form.responseDeadline} onChange={e=>f('responseDeadline',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">Delivery Location</label><input className="modal-input" type="text" value={form.deliveryLocation} onChange={e=>f('deliveryLocation',e.target.value)} placeholder="e.g., Addis Ababa Warehouse"/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Quality Requirements</label><textarea className="modal-input" value={form.qualityRequirements} onChange={e=>f('qualityRequirements',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Grade, moisture content, defect limits, cupping score..."/></div>
          <div className="modal-field"><label className="modal-label">Payment Terms</label><input className="modal-input" type="text" value={form.paymentTerms} onChange={e=>f('paymentTerms',e.target.value)} placeholder="e.g., Net 30, 50% upfront"/></div>
          <div className="modal-field"><label className="modal-label">Additional Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Special requirements, delivery timing..."/></div>
          <SubmitBtn loading={saving} label="Submit Request" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
