import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const BIZ_TYPES = ['CAFE','RESTAURANT','HOTEL','DISTRIBUTOR','EXPORTER','RETAILER','WHOLESALER','OTHER'];

export default function CustomersPage() {
  const [data, setData]   = useState<any[]>([]);
  const [loading, setLoad] = useState(true);
  const [open, setOpen]   = useState(false);
  const [saving, setSave] = useState(false);
  const [form, setForm]   = useState({ name:'', businessType:'CAFE', email:'', phone:'', address:'', city:'', tinNumber:'', creditLimit:50000, paymentTermsDays:30, notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try { const r = await api.get('/customers'); setData(Array.isArray(r.data?.data)?r.data.data:[]); }
    catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try { await api.post('/customers', { ...form, creditLimit:Number(form.creditLimit), paymentTermsDays:Number(form.paymentTermsDays) }); setOpen(false); load(); resetForm(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to save customer'); }
    finally { setSave(false); }
  }
  function resetForm() { setForm({ name:'', businessType:'CAFE', email:'', phone:'', address:'', city:'', tinNumber:'', creditLimit:50000, paymentTermsDays:30, notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  const totalCredit = data.reduce((s:number,c:any)=>s+(c.creditLimit||0),0);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>👥 Customers</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} registered · ETB {totalCredit.toLocaleString()} total credit</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Customer</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total',data.length,'👥','#6366f1'],['Active',data.filter((c:any)=>c.isActive!==false).length,'✅','#10b981'],['Credit Limit',`ETB ${(totalCredit/1000).toFixed(0)}K`,'💳','#f59e0b'],['This Month',data.filter((c:any)=>{const d=new Date(c.createdAt||'');const n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).length,'📅','#06b6d4']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:24, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No customers yet. Click "+ New Customer".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['ID','Name','Type','Phone','Email','City','Credit Limit','Terms','Status'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((c:any)=>(
                <tr key={c.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#6366f1',fontWeight:700,fontSize:'0.75rem'}}>{c.customerId}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{c.name}</td>
                  <td style={td}><span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:'rgba(99,102,241,.12)', color:'#6366f1' }}>{c.businessType||'—'}</span></td>
                  <td style={td}>{c.phone}</td>
                  <td style={td}>{c.email||'—'}</td>
                  <td style={td}>{c.city||'—'}</td>
                  <td style={{...td,color:'#f59e0b',fontWeight:700}}>ETB {(c.creditLimit||0).toLocaleString()}</td>
                  <td style={td}>{c.paymentTermsDays||30} days</td>
                  <td style={td}><Badge status={c.isActive!==false?'ACTIVE':'INACTIVE'}/></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="New Customer" icon="👥" width={580}>
        <form onSubmit={submit}>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Business Name *</label><input className="modal-input" required value={form.name} onChange={e=>f('name',e.target.value)} placeholder="Addis Aroma Cafe"/></div>
            <div className="modal-field"><label className="modal-label">Business Type</label>
              <select className="modal-input modal-select" value={form.businessType} onChange={e=>f('businessType',e.target.value)}>
                {BIZ_TYPES.map(t=><option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Phone *</label><input className="modal-input" required value={form.phone} onChange={e=>f('phone',e.target.value)} placeholder="+251911000000"/></div>
            <div className="modal-field"><label className="modal-label">Email</label><input className="modal-input" type="email" value={form.email} onChange={e=>f('email',e.target.value)} placeholder="info@cafe.et"/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">City</label><input className="modal-input" value={form.city} onChange={e=>f('city',e.target.value)} placeholder="Addis Ababa"/></div>
            <div className="modal-field"><label className="modal-label">Address</label><input className="modal-input" value={form.address} onChange={e=>f('address',e.target.value)} placeholder="Bole, Addis Ababa"/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Credit Limit (ETB)</label><input className="modal-input" type="number" min={0} value={form.creditLimit} onChange={e=>f('creditLimit',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">Payment Terms (days)</label><input className="modal-input" type="number" min={0} value={form.paymentTermsDays} onChange={e=>f('paymentTermsDays',e.target.value)}/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">TIN Number</label><input className="modal-input" value={form.tinNumber} onChange={e=>f('tinNumber',e.target.value)} placeholder="123456789"/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Additional notes..."/></div>
          <SubmitBtn loading={saving} label="Create Customer" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
