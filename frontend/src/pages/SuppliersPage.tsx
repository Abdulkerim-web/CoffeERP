import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const REGIONS = ['Sidama','Yirgacheffe','Harrar','Bench Maji','Limu','Kaffa','Jimma','Guji','Gedeo','Other'];

export default function SuppliersPage() {
  const [data, setData]   = useState<any[]>([]);
  const [loading, setLoad] = useState(true);
  const [open, setOpen]   = useState(false);
  const [saving, setSave] = useState(false);
  const [form, setForm]   = useState({ name:'', contactPerson:'', email:'', phone:'', address:'', region:'Sidama', taxId:'', bankName:'', bankAccountNo:'', notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try { const r = await api.get('/suppliers'); setData(Array.isArray(r.data?.data)?r.data.data:[]); }
    catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try { await api.post('/suppliers', form); setOpen(false); load(); resetForm(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to save supplier'); }
    finally { setSave(false); }
  }
  function resetForm() { setForm({ name:'', contactPerson:'', email:'', phone:'', address:'', region:'Sidama', taxId:'', bankName:'', bankAccountNo:'', notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🌿 Suppliers</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} registered farmers & cooperatives</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Supplier</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {Object.entries(data.reduce((acc:any,s:any)=>{ acc[s.region||'Other']=(acc[s.region||'Other']||0)+1; return acc; },{})).slice(0,4).map(([r,n])=>(
          <div key={r} className="card" style={{ padding:'1rem', borderTop:'3px solid #10b981', textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>🗺️</div>
            <div style={{ fontSize:24, fontWeight:900, color:'var(--text-primary)' }}>{n as number}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{r}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No suppliers yet.</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['ID','Name','Contact','Phone','Email','Region','Rating','Status'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((s:any)=>(
                <tr key={s.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#10b981',fontWeight:700,fontSize:'0.75rem'}}>{s.supplierId}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{s.name}</td>
                  <td style={td}>{s.contactPerson||'—'}</td>
                  <td style={td}>{s.phone}</td>
                  <td style={td}>{s.email||'—'}</td>
                  <td style={td}><span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:'rgba(16,185,129,.12)', color:'#10b981' }}>{s.region||'—'}</span></td>
                  <td style={td}>{'⭐'.repeat(Math.round(s.rating||4))}</td>
                  <td style={td}><Badge status={s.isActive!==false?'ACTIVE':'INACTIVE'}/></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="New Supplier" icon="🌿" width={580}>
        <form onSubmit={submit}>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Supplier Name *</label><input className="modal-input" required value={form.name} onChange={e=>f('name',e.target.value)} placeholder="Yirgacheffe Farmers Coop"/></div>
            <div className="modal-field"><label className="modal-label">Region</label>
              <select className="modal-input modal-select" value={form.region} onChange={e=>f('region',e.target.value)}>
                {REGIONS.map(r=><option key={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Phone *</label><input className="modal-input" required value={form.phone} onChange={e=>f('phone',e.target.value)} placeholder="+251911000000"/></div>
            <div className="modal-field"><label className="modal-label">Contact Person</label><input className="modal-input" value={form.contactPerson} onChange={e=>f('contactPerson',e.target.value)} placeholder="Kebede Alemu"/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Email</label><input className="modal-input" type="email" value={form.email} onChange={e=>f('email',e.target.value)} placeholder="coop@example.et"/></div>
            <div className="modal-field"><label className="modal-label">Address</label><input className="modal-input" value={form.address} onChange={e=>f('address',e.target.value)} placeholder="Yirgacheffe Town"/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">TIN Number</label><input className="modal-input" value={form.taxId} onChange={e=>f('taxId',e.target.value)} placeholder="123456789"/></div>
            <div className="modal-field"><label className="modal-label">Bank Name</label><input className="modal-input" value={form.bankName} onChange={e=>f('bankName',e.target.value)} placeholder="CBE"/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Bank Account No</label><input className="modal-input" value={form.bankAccountNo} onChange={e=>f('bankAccountNo',e.target.value)} placeholder="1000123456789"/></div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Quality notes, special agreements..."/></div>
          <SubmitBtn loading={saving} label="Register Supplier" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
