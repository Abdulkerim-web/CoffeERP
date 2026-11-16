import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const TYPES = ['ROASTER','HULLER','GRINDER','DRYER','SORTER','PACKER','CONVEYOR','OTHER'];
const STATUS = ['ACTIVE','IDLE','MAINTENANCE','OUT_OF_SERVICE'];

const statusColor: Record<string,string> = { ACTIVE:'#10b981', IDLE:'#6366f1', MAINTENANCE:'#f59e0b', OUT_OF_SERVICE:'#f43f5e' };

export default function MachinesPage() {
  const [data, setData]   = useState<any[]>([]);
  const [summary, setSumm] = useState<any>(null);
  const [loading, setLoad] = useState(true);
  const [open, setOpen]   = useState(false);
  const [saving, setSave] = useState(false);
  const [form, setForm]   = useState({ name:'', type:'ROASTER', brand:'', model:'', serialNumber:'', capacity:'', status:'IDLE', location:'', notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, s] = await Promise.all([api.get('/machines'), api.get('/machines/status-summary').catch(()=>null)]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      if (s?.data?.data) setSumm(s.data.data);
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try { await api.post('/machines', form); setOpen(false); load(); resetForm(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to save machine'); }
    finally { setSave(false); }
  }
  async function updateStatus(id: string, status: string) {
    try { await api.put(`/machines/${id}/status`, { status }); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  function resetForm() { setForm({ name:'', type:'ROASTER', brand:'', model:'', serialNumber:'', capacity:'', status:'IDLE', location:'', notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>⚙️ Machine Fleet</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} machines · {summary?.active||0} active</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Register Machine</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total',data.length,'⚙️','#6366f1'],['Active',summary?.active||data.filter((m:any)=>m.status==='ACTIVE').length,'✅','#10b981'],['Idle',summary?.idle||data.filter((m:any)=>m.status==='IDLE').length,'💤','#f59e0b'],['Maintenance',summary?.maintenance||data.filter((m:any)=>m.status==='MAINTENANCE').length,'🔧','#f43f5e']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:28, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))', gap:14 }}>
        {!loading && data.map((m:any)=>(
          <div key={m.id} className="card" style={{ padding:'1.2rem', borderLeft:`3px solid ${statusColor[m.status]||'#6366f1'}` }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
              <div>
                <div style={{ fontWeight:800, fontSize:'1rem', color:'var(--text-primary)' }}>{m.name}</div>
                <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:2 }}>{m.machineId||m.machineCode} · {m.type}</div>
              </div>
              <span style={{ padding:'3px 10px', borderRadius:20, fontSize:10, fontWeight:800, background:`${statusColor[m.status]}22`, color:statusColor[m.status]||'#6366f1' }}>{m.status}</span>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, fontSize:'0.78rem', color:'var(--text-muted)', marginBottom:12 }}>
              {m.brand && <span>🏭 {m.brand} {m.model}</span>}
              {m.capacity && <span>⚡ Capacity: {m.capacity}</span>}
              {m.location && <span>📍 {m.location}</span>}
              {m.serialNumber && <span>🔢 S/N: {m.serialNumber}</span>}
            </div>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {STATUS.filter(s=>s!==m.status).map(s=>(
                <button key={s} onClick={()=>updateStatus(m.id,s)} style={{ padding:'3px 10px', fontSize:10, fontWeight:600, borderRadius:6, border:`1px solid ${statusColor[s]||'#6366f1'}40`, background:`${statusColor[s]||'#6366f1'}10`, color:statusColor[s]||'#6366f1', cursor:'pointer' }}>→ {s}</button>
              ))}
            </div>
          </div>
        ))}
        {loading && <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)', gridColumn:'1/-1' }}>Loading...</div>}
        {!loading && data.length===0 && <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)', gridColumn:'1/-1' }}>No machines registered.</div>}
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Register Machine" icon="⚙️" width={560}>
        <form onSubmit={submit}>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Machine Name *</label><input className="modal-input" required value={form.name} onChange={e=>f('name',e.target.value)} placeholder="Probat G60 Roaster #1"/></div>
            <div className="modal-field"><label className="modal-label">Type *</label>
              <select className="modal-input modal-select" value={form.type} onChange={e=>f('type',e.target.value)}>
                {TYPES.map(t=><option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Brand</label><input className="modal-input" value={form.brand} onChange={e=>f('brand',e.target.value)} placeholder="Probat"/></div>
            <div className="modal-field"><label className="modal-label">Model</label><input className="modal-input" value={form.model} onChange={e=>f('model',e.target.value)} placeholder="G60"/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Capacity</label><input className="modal-input" value={form.capacity} onChange={e=>f('capacity',e.target.value)} placeholder="60kg per batch"/></div>
            <div className="modal-field"><label className="modal-label">Initial Status</label>
              <select className="modal-input modal-select" value={form.status} onChange={e=>f('status',e.target.value)}>
                {STATUS.map(s=><option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Serial Number</label><input className="modal-input" value={form.serialNumber} onChange={e=>f('serialNumber',e.target.value)} placeholder="SN-2024-001"/></div>
            <div className="modal-field"><label className="modal-label">Location</label><input className="modal-input" value={form.location} onChange={e=>f('location',e.target.value)} placeholder="Production Floor A"/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Installation notes, maintenance schedule..."/></div>
          <SubmitBtn loading={saving} label="Register Machine" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
