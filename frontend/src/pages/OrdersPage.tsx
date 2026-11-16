import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';
import { exportOrdersPDF } from '../utils/pdfExport';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const ROAST_LEVELS = ['LIGHT','MEDIUM','MEDIUM_DARK','DARK'];

export default function OrdersPage() {
  const [data, setData]           = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [origins, setOrigins]     = useState<any[]>([]);
  const [pkgSizes, setPkgSizes]   = useState<any[]>([]);
  const [loading, setLoad]        = useState(true);
  const [open, setOpen]           = useState(false);
  const [saving, setSave]         = useState(false);
  const [form, setForm]           = useState({ customerId:'', deliveryDate:'', deliveryAddress:'', notes:'' });
  // Single line item for simplicity
  const [line, setLine]           = useState({ originId:'', roastLevel:'MEDIUM', packageSizeId:'', quantity:10, weightKg:10, unitPrice:650 });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, c, o, p] = await Promise.all([
        api.get('/orders'),
        api.get('/customers'),
        api.get('/inventory/origins'),
        api.get('/packaging/package-sizes').catch(()=>({data:{data:[]}})),
      ]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      setCustomers(Array.isArray(c.data?.data)?c.data.data:[]);
      setOrigins(Array.isArray(o.data?.data)?o.data.data:[]);
      setPkgSizes(Array.isArray(p.data?.data)?p.data.data:[]);
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      const payload: any = {
        customerId: form.customerId,
        deliveryAddress: form.deliveryAddress || undefined,
        notes: form.notes || undefined,
      };
      if (form.deliveryDate) payload.deliveryDate = new Date(form.deliveryDate).toISOString();
      // Add line item if origin and package selected
      if (line.originId && line.packageSizeId) {
        payload.lineItems = [{ originId:line.originId, roastLevel:line.roastLevel, packageSizeId:line.packageSizeId, quantity:Number(line.quantity), weightKg:Number(line.weightKg), unitPrice:Number(line.unitPrice) }];
      }
      await api.post('/orders', payload);
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create order'); }
    finally { setSave(false); }
  }
  function resetForm() { setForm({ customerId:'', deliveryDate:'', deliveryAddress:'', notes:'' }); setLine({ originId:'', roastLevel:'MEDIUM', packageSizeId:'', quantity:10, weightKg:10, unitPrice:650 }); }
  const f  = (k:string,v:any) => setForm(p=>({...p,[k]:v}));
  const fl = (k:string,v:any) => setLine(p=>({...p,[k]:v}));
  const lineTotal = Number(line.quantity)*Number(line.unitPrice);

  const totalValue = data.reduce((s:number,o:any)=>s+(o.totalAmount||0),0);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>📋 Sales Orders</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} orders · ETB {totalValue.toLocaleString()} revenue</p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button onClick={()=>exportOrdersPDF(data)} style={{ padding:'8px 14px', background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.3)', borderRadius:8, color:'#10b981', fontSize:12, fontWeight:700, cursor:'pointer' }}>⬇️ Export PDF</button>
          <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Order</button>
        </div>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total',data.length,'📋','#6366f1'],['Pending',data.filter((o:any)=>o.status==='PENDING'||o.status==='CONFIRMED').length,'⏳','#f59e0b'],['In Production',data.filter((o:any)=>o.status==='IN_PRODUCTION').length,'🏭','#06b6d4'],['Delivered',data.filter((o:any)=>o.status==='DELIVERED'||o.status==='PAID').length,'✅','#10b981']].map(([l,v,i,c])=>(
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
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No orders yet. Click "+ New Order".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Order No','Customer','Total (ETB)','Delivery Date','Address','Status','Placed'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((o:any)=>(
                <tr key={o.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#6366f1',fontWeight:700,fontSize:'0.75rem'}}>{o.orderNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{o.customer?.name||'—'}</td>
                  <td style={{...td,color:'#10b981',fontWeight:800}}>ETB {(o.totalAmount||0).toLocaleString()}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{o.deliveryDate?new Date(o.deliveryDate).toLocaleDateString():'—'}</td>
                  <td style={{...td,maxWidth:140,overflow:'hidden',textOverflow:'ellipsis'}}>{o.deliveryAddress||'—'}</td>
                  <td style={td}><Badge status={o.status}/></td>
                  <td style={{...td,fontSize:'0.75rem'}}>{o.createdAt?new Date(o.createdAt).toLocaleDateString():'—'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="New Sales Order" icon="📋" width={620}>
        <form onSubmit={submit}>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Customer *</label>
              <select className="modal-input modal-select" required value={form.customerId} onChange={e=>{ f('customerId',e.target.value); const c=customers.find((c:any)=>c.id===e.target.value); if(c?.address)f('deliveryAddress',c.address); }}>
                <option value="">— Select Customer —</option>
                {customers.map((c:any)=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="modal-field"><label className="modal-label">Delivery Date</label><input className="modal-input" type="date" value={form.deliveryDate} onChange={e=>f('deliveryDate',e.target.value)}/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Delivery Address</label><input className="modal-input" value={form.deliveryAddress} onChange={e=>f('deliveryAddress',e.target.value)} placeholder="Bole, Addis Ababa"/></div>
          
          {/* Line Item */}
          <div style={{ padding:'12px 14px', border:'1px solid rgba(255,255,255,0.08)', borderRadius:8, margin:'8px 0' }}>
            <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginBottom:10 }}>📦 ORDER LINE ITEM</div>
            <div className="modal-row">
              <div className="modal-field"><label className="modal-label">Coffee Origin</label>
                <select className="modal-input modal-select" value={line.originId} onChange={e=>fl('originId',e.target.value)}>
                  <option value="">— Select Origin —</option>
                  {origins.map((o:any)=><option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </div>
              <div className="modal-field"><label className="modal-label">Roast Level</label>
                <select className="modal-input modal-select" value={line.roastLevel} onChange={e=>fl('roastLevel',e.target.value)}>
                  {ROAST_LEVELS.map(r=><option key={r}>{r}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-row">
              <div className="modal-field"><label className="modal-label">Package Size</label>
                <select className="modal-input modal-select" value={line.packageSizeId} onChange={e=>{ const ps=pkgSizes.find((p:any)=>p.id===e.target.value); fl('packageSizeId',e.target.value); if(ps){ fl('weightKg',ps.weightGrams/1000); fl('unitPrice',ps.price||650); } }}>
                  <option value="">— Select Package —</option>
                  {pkgSizes.map((p:any)=><option key={p.id} value={p.id}>{p.label||p.name} ({p.weightGrams}g) · ETB {p.price||'—'}</option>)}
                </select>
              </div>
              <div className="modal-field"><label className="modal-label">Qty</label><input className="modal-input" type="number" min={1} value={line.quantity} onChange={e=>fl('quantity',e.target.value)}/></div>
            </div>
            <div className="modal-row">
              <div className="modal-field"><label className="modal-label">Unit Price (ETB)</label><input className="modal-input" type="number" min={1} value={line.unitPrice} onChange={e=>fl('unitPrice',e.target.value)}/></div>
              <div className="modal-field"><label className="modal-label">Weight/pkg (kg)</label><input className="modal-input" type="number" step={0.001} min={0.001} value={line.weightKg} onChange={e=>fl('weightKg',e.target.value)}/></div>
            </div>
            {lineTotal > 0 && <div style={{ fontSize:13, fontWeight:700, color:'#10b981', padding:'6px 0' }}>💰 Line Total: ETB {lineTotal.toLocaleString()}</div>}
          </div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Special instructions, quality requirements..."/></div>
          <SubmitBtn loading={saving} label="Create Order" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
