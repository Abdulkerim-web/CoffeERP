import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const ROAST_LEVELS = ['LIGHT','MEDIUM','MEDIUM_DARK','DARK'];
const statusColor: Record<string,string> = { SCHEDULED:'#6366f1', IN_PROGRESS:'#f59e0b', COMPLETED:'#10b981', CANCELLED:'#f43f5e' };

export default function RoastingPage() {
  const [data, setData]       = useState<any[]>([]);
  const [lots, setLots]       = useState<any[]>([]);
  const [machines, setMachs]  = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [form, setForm]       = useState({ lotId:'', originId:'', machineId:'', roastLevel:'MEDIUM', targetWeightKg:50, scheduledAt:'', notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, inv, m] = await Promise.all([api.get('/roasting'), api.get('/inventory'), api.get('/machines')]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      const allLots = Array.isArray(inv.data?.data)?inv.data.data:[];
      setLots(allLots.filter((l:any)=>l.type==='GREEN' && l.availableWeightKg>0));
      setMachs((Array.isArray(m.data?.data)?m.data.data:[]).filter((m:any)=>m.type==='ROASTER'));
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      const payload: any = { lotId:form.lotId, originId:form.originId, roastLevel:form.roastLevel, targetWeightKg:Number(form.targetWeightKg) };
      if (form.machineId) payload.machineId = form.machineId;
      if (form.scheduledAt) payload.scheduledAt = new Date(form.scheduledAt).toISOString();
      if (form.notes) payload.notes = form.notes;
      await api.post('/roasting', payload);
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create roasting job'); }
    finally { setSave(false); }
  }
  function onLotChange(lotId: string) {
    const lot = lots.find((l:any)=>l.id===lotId);
    setForm(p=>({ ...p, lotId, originId: lot?.originId || '' }));
  }
  function resetForm() { setForm({ lotId:'', originId:'', machineId:'', roastLevel:'MEDIUM', targetWeightKg:50, scheduledAt:'', notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));
  const stats = { total:data.length, completed:data.filter((d:any)=>d.status==='COMPLETED').length, inProgress:data.filter((d:any)=>d.status==='IN_PROGRESS').length, scheduled:data.filter((d:any)=>d.status==='SCHEDULED').length };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🔥 Roasting</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} jobs · {stats.inProgress} in progress · {stats.completed} completed</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#f59e0b,#f97316)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Log Roasting Job</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total Jobs',stats.total,'🔥','#f59e0b'],['Scheduled',stats.scheduled,'📅','#6366f1'],['In Progress',stats.inProgress,'⚡','#f97316'],['Completed',stats.completed,'✅','#10b981']].map(([l,v,i,c])=>(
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
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No roasting jobs yet. Click "+ Log Roasting Job".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Job No','Origin','Lot','Machine','Roast Level','Target (kg)','Status','Scheduled'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((j:any)=>(
                <tr key={j.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#f59e0b',fontWeight:700,fontSize:'0.75rem'}}>{j.jobNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{j.lot?.origin?.name||j.origin?.name||'—'}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{j.lot?.lotNo||'—'}</td>
                  <td style={td}>{j.machine?.name||'—'}</td>
                  <td style={td}><span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:'rgba(245,158,11,.12)', color:'#f59e0b' }}>{j.roastLevel}</span></td>
                  <td style={{...td,fontWeight:700,color:'var(--text-primary)'}}>{j.targetWeightKg} kg</td>
                  <td style={td}><Badge status={j.status}/></td>
                  <td style={{...td,fontSize:'0.75rem'}}>{j.scheduledAt?new Date(j.scheduledAt).toLocaleDateString():'—'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Log Roasting Job" icon="🔥" width={540}>
        <form onSubmit={submit}>
          <div className="modal-field"><label className="modal-label">Green Coffee Lot *</label>
            <select className="modal-input modal-select" required value={form.lotId} onChange={e=>onLotChange(e.target.value)}>
              <option value="">— Select Available Lot —</option>
              {lots.map((l:any)=><option key={l.id} value={l.id}>{l.lotNo} · {l.origin?.name} · {l.availableWeightKg.toLocaleString()} kg avail.</option>)}
            </select>
          </div>
          <div className="modal-field"><label className="modal-label">Machine (Roaster)</label>
            <select className="modal-input modal-select" value={form.machineId} onChange={e=>f('machineId',e.target.value)}>
              <option value="">— Any Available Roaster —</option>
              {machines.map((m:any)=><option key={m.id} value={m.id}>{m.name} ({m.status})</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Roast Level *</label>
              <select className="modal-input modal-select" value={form.roastLevel} onChange={e=>f('roastLevel',e.target.value)}>
                {ROAST_LEVELS.map(r=><option key={r}>{r.replace('_',' ')}</option>)}
              </select>
            </div>
            <div className="modal-field"><label className="modal-label">Target Weight (kg) *</label><input className="modal-input" type="number" required min={1} value={form.targetWeightKg} onChange={e=>f('targetWeightKg',e.target.value)}/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Scheduled Date/Time</label><input className="modal-input" type="datetime-local" value={form.scheduledAt} onChange={e=>f('scheduledAt',e.target.value)}/></div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Special roast profile, temperature notes..."/></div>
          <SubmitBtn loading={saving} label="Create Roasting Job" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
