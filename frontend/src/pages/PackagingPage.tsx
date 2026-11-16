import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function PackagingPage() {
  const [data, setData]       = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);  // roasting batches
  const [pkgSizes, setPkgSizes] = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [form, setForm]       = useState({ roastingBatchId:'', packageSizeId:'', quantity:100, totalWeightKg:25, notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, ps] = await Promise.all([
        api.get('/packaging'),
        api.get('/packaging/package-sizes'),
      ]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      setPkgSizes(Array.isArray(ps.data?.data)?ps.data.data:[]);
      // Load completed roasting batches from roasting jobs
      const rj = await api.get('/roasting');
      const jobs = Array.isArray(rj.data?.data)?rj.data.data:[];
      // Get batches from each job - flatten for simplicity
      const allBatches: any[] = [];
      for (const job of jobs) {
        if (job.batches) {
          job.batches.forEach((b:any) => allBatches.push({ ...b, jobLabel:`${job.jobNo} - ${job.lot?.origin?.name||''}` }));
        }
      }
      setBatches(allBatches);
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      await api.post('/packaging', {
        roastingBatchId: form.roastingBatchId,
        packageSizeId: form.packageSizeId,
        quantity: Number(form.quantity),
        totalWeightKg: Number(form.totalWeightKg),
        notes: form.notes || undefined,
      });
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create packing job'); }
    finally { setSave(false); }
  }
  async function updateStatus(id: string, status: string) {
    try { await api.put(`/packaging/${id}/status`, status); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  function onPkgSizeChange(id: string) {
    const ps = pkgSizes.find((p:any)=>p.id===id);
    setForm(p=>({ ...p, packageSizeId:id, totalWeightKg: ps ? Number(form.quantity)*(ps.weightKg||0.25) : p.totalWeightKg }));
  }
  function resetForm() { setForm({ roastingBatchId:'', packageSizeId:'', quantity:100, totalWeightKg:25, notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  const totalBags = data.reduce((s:number,j:any)=>s+(j.quantity||0),0);
  const totalKg   = data.reduce((s:number,j:any)=>s+(j.totalWeightKg||0),0);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>📦 Packaging</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} packing jobs · {totalKg.toLocaleString()} kg packaged</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#8b5cf6,#6366f1)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Log Packing Job</button>
      </div>

      {/* Package Sizes Reference */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(120px,1fr))', gap:10 }}>
        {pkgSizes.map((ps:any)=>(
          <div key={ps.id} className="card" style={{ padding:'0.8rem', textAlign:'center', borderTop:'3px solid #8b5cf6' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>📦</div>
            <div style={{ fontSize:16, fontWeight:900, color:'var(--text-primary)' }}>{ps.name}</div>
            <div style={{ fontSize:10, color:'var(--text-muted)', marginTop:2 }}>{ps.weightKg*1000}g · {ps.isActive?'Active':'Inactive'}</div>
          </div>
        ))}
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total Jobs',data.length,'📦','#8b5cf6'],['Total Bags',totalBags.toLocaleString(),'🛍️','#6366f1'],['Total Weight',`${totalKg.toFixed(1)} kg`,'⚖️','#10b981'],['Completed',data.filter((j:any)=>j.status==='COMPLETED').length,'✅','#f59e0b']].map(([l,v,i,c])=>(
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
           data.length===0 ? (
            <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>📦</div>
              <div style={{ fontWeight:700, marginBottom:8 }}>No packing jobs yet</div>
              <div style={{ fontSize:0.85+'rem' }}>Complete a roasting job first, then click "+ Log Packing Job"</div>
            </div>
           ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Job No','Origin','Package Size','Qty (bags)','Total (kg)','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((j:any)=>(
                <tr key={j.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#8b5cf6',fontWeight:700,fontSize:'0.75rem'}}>{j.jobNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{j.roastingBatch?.roastingJob?.lot?.origin?.name||'—'}</td>
                  <td style={td}>{j.packageSize?.name||'—'}</td>
                  <td style={{...td,fontWeight:800,color:'#6366f1'}}>{(j.quantity||0).toLocaleString()}</td>
                  <td style={{...td,color:'#10b981',fontWeight:700}}>{(j.totalWeightKg||0).toFixed(1)} kg</td>
                  <td style={td}><Badge status={j.status}/></td>
                  <td style={td}>
                    <div style={{ display:'flex', gap:6 }}>
                      {j.status==='PENDING' && <button onClick={()=>updateStatus(j.id,'IN_PROGRESS')} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #f59e0b', background:'rgba(245,158,11,.12)', color:'#f59e0b', cursor:'pointer', whiteSpace:'nowrap' }}>▶ Start</button>}
                      {j.status==='IN_PROGRESS' && <button onClick={()=>updateStatus(j.id,'COMPLETED')} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer', whiteSpace:'nowrap' }}>✅ Complete</button>}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>

      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Log Packing Job" icon="📦" width={520}>
        <form onSubmit={submit}>
          {batches.length===0 && (
            <div style={{ padding:'10px 14px', background:'rgba(245,158,11,.1)', borderRadius:8, fontSize:13, color:'#f59e0b', marginBottom:12 }}>
              ⚠️ No completed roasting batches available. Please complete a roasting job first to start packing.
            </div>
          )}
          <div className="modal-field"><label className="modal-label">Roasting Batch *</label>
            <select className="modal-input modal-select" required value={form.roastingBatchId} onChange={e=>f('roastingBatchId',e.target.value)}>
              <option value="">— Select Roasting Batch —</option>
              {batches.map((b:any)=><option key={b.id} value={b.id}>{b.jobLabel} · Batch {b.batchNo} · {b.roastedOutputKg||'?'}kg</option>)}
            </select>
          </div>
          <div className="modal-field"><label className="modal-label">Package Size *</label>
            <select className="modal-input modal-select" required value={form.packageSizeId} onChange={e=>onPkgSizeChange(e.target.value)}>
              <option value="">— Select Package Size —</option>
              {pkgSizes.map((p:any)=><option key={p.id} value={p.id}>{p.name} ({p.weightKg*1000}g)</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Quantity (bags) *</label><input className="modal-input" type="number" required min={1} value={form.quantity} onChange={e=>{ f('quantity',e.target.value); const ps=pkgSizes.find((p:any)=>p.id===form.packageSizeId); if(ps) f('totalWeightKg',(Number(e.target.value)*(ps.weightKg||0.25)).toFixed(2)); }}/></div>
            <div className="modal-field"><label className="modal-label">Total Weight (kg) *</label><input className="modal-input" type="number" required min={0.1} step={0.1} value={form.totalWeightKg} onChange={e=>f('totalWeightKg',e.target.value)}/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Quality checks, batch notes..."/></div>
          <SubmitBtn loading={saving} label="Create Packing Job" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
