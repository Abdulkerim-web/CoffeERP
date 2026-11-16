import { useState, useEffect } from 'react';
import api from '../lib/api';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

const methods = ['WASHED','NATURAL','HONEY','WET_HULLED'];
const methodColors: Record<string,{color:string;bg:string}> = {
  WASHED:    { color:'#06b6d4', bg:'rgba(6,182,212,.12)' },
  NATURAL:   { color:'#f59e0b', bg:'rgba(245,158,11,.12)' },
  HONEY:     { color:'#f97316', bg:'rgba(249,115,22,.12)' },
  WET_HULLED:{ color:'#8b5cf6', bg:'rgba(139,92,246,.12)' },
};

type ModalType = 'create' | 'complete' | null;

export default function ProcessingPage() {
  const [data, setData]       = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [modal, setModal]     = useState<ModalType>(null);
  const [selected, setSelected] = useState<any>(null);
  const [saving, setSaving]   = useState(false);
  const [lots, setLots]       = useState<any[]>([]);

  const [form, setForm] = useState({ inventoryLotId:'', method:'WASHED', inputWeightKg:'', dryingDays:'', notes:'' });
  const [completeForm, setCompleteForm] = useState({ outputWeightKg:'', finalMoisture:'', dryingDays:'', notes:'' });

  useEffect(() => { load(); loadLots(); }, []);

  async function load() {
    setLoad(true);
    try {
      const r = await api.get('/processing');
      const d = r.data?.data;
      setData(Array.isArray(d) ? d : (d?.data ?? []));
    } catch { setData([]); }
    finally { setLoad(false); }
  }

  async function loadLots() {
    try {
      const r = await api.get('/inventory');
      const d = r.data?.data;
      const list = Array.isArray(d) ? d : (d?.data ?? []);
      setLots(list.filter((l:any) => l.type === 'GREEN'));
    } catch { setLots([]); }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post('/processing', {
        inventoryLotId: form.inventoryLotId,
        method: form.method,
        inputWeightKg: parseFloat(form.inputWeightKg),
        ...(form.dryingDays && { dryingDays: parseInt(form.dryingDays) }),
        ...(form.notes && { notes: form.notes }),
      });
      setModal(null); setForm({ inventoryLotId:'', method:'WASHED', inputWeightKg:'', dryingDays:'', notes:'' });
      load();
    } catch (err: any) { alert(err?.response?.data?.message || 'Error creating batch'); }
    finally { setSaving(false); }
  }

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault(); if (!selected) return; setSaving(true);
    try {
      await api.put(`/processing/${selected.id}/complete`, {
        outputWeightKg: parseFloat(completeForm.outputWeightKg),
        finalMoisture: completeForm.finalMoisture ? parseFloat(completeForm.finalMoisture) : undefined,
        dryingDays: completeForm.dryingDays ? parseInt(completeForm.dryingDays) : undefined,
        notes: completeForm.notes || undefined,
      });
      setModal(null); setSelected(null);
      setCompleteForm({ outputWeightKg:'', finalMoisture:'', dryingDays:'', notes:'' });
      load();
    } catch (err: any) { alert(err?.response?.data?.message || 'Error completing batch'); }
    finally { setSaving(false); }
  }

  const stats = {
    total: data.length,
    inProgress: data.filter((b:any) => b.status === 'IN_PROGRESS').length,
    completed: data.filter((b:any) => b.status === 'COMPLETED').length,
    avgYield: data.filter((b:any) => b.yieldPercent).reduce((s:number,b:any) => s+b.yieldPercent,0) / (data.filter((b:any)=>b.yieldPercent).length||1),
  };

  const inp = (val: string, onChange: (v:string)=>void, props?: any) => (
    <input value={val} onChange={e=>onChange(e.target.value)}
      style={{ width:'100%', padding:'9px 12px', background:'rgba(255,255,255,.06)', border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'var(--text-primary)', fontSize:13, outline:'none', boxSizing:'border-box' as const }}
      {...props}/>
  );

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🌿 Processing Batches</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>Green coffee wet/dry processing management</p>
        </div>
        <button onClick={() => setModal('create')}
          style={{ padding:'9px 20px', borderRadius:10, background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer', display:'flex', alignItems:'center', gap:8 }}>
          + New Processing Batch
        </button>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:12 }}>
        {[['Total Batches',stats.total,'🌿','#6366f1'],['In Progress',stats.inProgress,'⏳','#f59e0b'],['Completed',stats.completed,'✅','#10b981'],['Avg Yield',`${stats.avgYield.toFixed(1)}%`,'📊','#8b5cf6']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1.1rem', textAlign:'center', borderTop:`3px solid ${c}` }}>
            <div style={{ fontSize:22, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:22, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading batches...</div>
          : data.length === 0 ? (
            <div style={{ padding:'4rem', textAlign:'center' }}>
              <div style={{ fontSize:48, marginBottom:12 }}>🌿</div>
              <div style={{ fontWeight:700, color:'var(--text-primary)', marginBottom:4 }}>No processing batches yet</div>
              <div style={{ fontSize:14, color:'var(--text-muted)' }}>Create the first green coffee processing batch</div>
            </div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Batch No','Inventory Lot','Method','Input (kg)','Output (kg)','Yield %','Drying Days','Final Moisture','Status','Started','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {data.map((b:any) => {
                  const mc = methodColors[b.method] || methodColors['WASHED'];
                  return (
                    <tr key={b.id} onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,.02)'} onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='transparent'}>
                      <td style={{...td, fontWeight:800, color:'#a5b4fc'}}>{b.batchNo}</td>
                      <td style={td}><span style={{ fontSize:11, fontFamily:'monospace' }}>{b.inventoryLotId?.slice(0,8) || b.inventoryLot?.lotNumber || '—'}</span></td>
                      <td style={td}><span style={{ padding:'3px 8px', borderRadius:6, background:mc.bg, color:mc.color, fontSize:10, fontWeight:800 }}>{b.method?.replace('_',' ')}</span></td>
                      <td style={{...td, fontWeight:700, color:'var(--text-primary)'}}>{b.inputWeightKg?.toLocaleString()}</td>
                      <td style={{...td, color: b.outputWeightKg ? 'var(--text-primary)' : 'var(--text-muted)'}}>{b.outputWeightKg?.toLocaleString() ?? '—'}</td>
                      <td style={{...td, color: b.yieldPercent >= 85 ? '#10b981' : b.yieldPercent >= 75 ? '#f59e0b' : b.yieldPercent ? '#ef4444' : 'var(--text-muted)', fontWeight:700}}>
                        {b.yieldPercent ? `${b.yieldPercent.toFixed(1)}%` : '—'}
                      </td>
                      <td style={{...td, textAlign:'center'}}>{b.dryingDays ?? '—'}</td>
                      <td style={td}>{b.finalMoisture ? `${b.finalMoisture}%` : '—'}</td>
                      <td style={td}>
                        <span style={{ padding:'3px 10px', borderRadius:20, fontSize:10, fontWeight:800,
                          background: b.status==='COMPLETED' ? 'rgba(16,185,129,.12)' : 'rgba(245,158,11,.12)',
                          color: b.status==='COMPLETED' ? '#10b981' : '#f59e0b' }}>
                          {b.status}
                        </span>
                      </td>
                      <td style={{...td, fontSize:11, color:'var(--text-muted)'}}>{new Date(b.startedAt).toLocaleDateString()}</td>
                      <td style={td}>
                        {b.status === 'IN_PROGRESS' && (
                          <button onClick={() => { setSelected(b); setCompleteForm({ outputWeightKg:'', finalMoisture:'', dryingDays: b.dryingDays||'', notes:'' }); setModal('complete'); }}
                            style={{ padding:'4px 10px', borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.1)', color:'#10b981', fontSize:11, fontWeight:700, cursor:'pointer' }}>
                            ✓ Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* CREATE MODAL */}
      {modal === 'create' && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.7)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:24 }}>
          <div className="card" style={{ width:'100%', maxWidth:480, padding:'1.5rem', maxHeight:'90vh', overflowY:'auto' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.2rem' }}>
              <h2 style={{ margin:0, fontSize:'1.1rem', color:'var(--text-primary)', fontWeight:800 }}>🌿 New Processing Batch</h2>
              <button onClick={()=>setModal(null)} style={{ background:'none', border:'none', fontSize:20, cursor:'pointer', color:'var(--text-muted)' }}>✕</button>
            </div>
            <form onSubmit={handleCreate} style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Inventory Lot *</label>
                {lots.length > 0 ? (
                  <select value={form.inventoryLotId} onChange={e=>setForm(p=>({...p,inventoryLotId:e.target.value}))} required
                    style={{ width:'100%', padding:'9px 12px', background:'rgba(255,255,255,.06)', border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'var(--text-primary)', fontSize:13, outline:'none', cursor:'pointer' }}>
                    <option value="">Select green coffee lot...</option>
                    {lots.map((l:any) => <option key={l.id} value={l.id}>{l.lotNumber || l.id.slice(0,12)} — {l.origin?.name || 'Unknown origin'} ({l.availableWeightKg ?? l.totalWeightKg}kg)</option>)}
                  </select>
                ) : (
                  inp(form.inventoryLotId, v=>setForm(p=>({...p,inventoryLotId:v})), {placeholder:'Enter inventory lot ID...', required:true})
                )}
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Processing Method *</label>
                <select value={form.method} onChange={e=>setForm(p=>({...p,method:e.target.value}))} required
                  style={{ width:'100%', padding:'9px 12px', background:'rgba(255,255,255,.06)', border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'var(--text-primary)', fontSize:13, outline:'none', cursor:'pointer' }}>
                  {methods.map(m=><option key={m} value={m}>{m.replace('_',' ')}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Input Weight (kg) *</label>
                {inp(form.inputWeightKg, v=>setForm(p=>({...p,inputWeightKg:v})), {type:'number',min:1,step:0.01,required:true,placeholder:'e.g. 500'})}
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Drying Days (optional)</label>
                {inp(form.dryingDays, v=>setForm(p=>({...p,dryingDays:v})), {type:'number',min:1,placeholder:'e.g. 21'})}
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Notes</label>
                <textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={2}
                  style={{ width:'100%', padding:'9px 12px', background:'rgba(255,255,255,.06)', border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'var(--text-primary)', fontSize:13, outline:'none', resize:'vertical', boxSizing:'border-box' }}/>
              </div>
              <div style={{ display:'flex', gap:10, marginTop:4 }}>
                <button type="button" onClick={()=>setModal(null)} style={{ flex:1, padding:'10px', borderRadius:8, border:'1px solid rgba(255,255,255,.1)', background:'transparent', color:'var(--text-secondary)', cursor:'pointer', fontWeight:700, fontSize:13 }}>Cancel</button>
                <button type="submit" disabled={saving} style={{ flex:2, padding:'10px', borderRadius:8, border:'none', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', color:'#fff', fontWeight:800, fontSize:13, cursor:'pointer', opacity:saving?0.7:1 }}>
                  {saving ? 'Creating...' : '🌿 Create Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COMPLETE MODAL */}
      {modal === 'complete' && selected && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.7)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:24 }}>
          <div className="card" style={{ width:'100%', maxWidth:420, padding:'1.5rem' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.2rem' }}>
              <h2 style={{ margin:0, fontSize:'1.1rem', color:'var(--text-primary)', fontWeight:800 }}>✅ Complete Batch {selected.batchNo}</h2>
              <button onClick={()=>setModal(null)} style={{ background:'none', border:'none', fontSize:20, cursor:'pointer', color:'var(--text-muted)' }}>✕</button>
            </div>
            <div style={{ padding:'10px 14px', borderRadius:8, background:'rgba(255,255,255,.04)', border:'1px solid rgba(255,255,255,.08)', marginBottom:16, fontSize:12, color:'var(--text-muted)' }}>
              Input: <strong style={{color:'var(--text-primary)'}}>{selected.inputWeightKg} kg</strong> · Method: <strong style={{color:'#a5b4fc'}}>{selected.method}</strong>
            </div>
            <form onSubmit={handleComplete} style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Output Weight (kg) *</label>
                {inp(completeForm.outputWeightKg, v=>setCompleteForm(p=>({...p,outputWeightKg:v})), {type:'number',min:1,step:0.01,required:true,placeholder:'e.g. 420'})}
                {completeForm.outputWeightKg && (
                  <div style={{ fontSize:11, color:'#10b981', marginTop:5 }}>
                    Yield: {((parseFloat(completeForm.outputWeightKg)/selected.inputWeightKg)*100).toFixed(1)}%
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Final Moisture %</label>
                {inp(completeForm.finalMoisture, v=>setCompleteForm(p=>({...p,finalMoisture:v})), {type:'number',min:5,max:25,step:0.1,placeholder:'e.g. 11.5'})}
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Drying Days</label>
                {inp(completeForm.dryingDays, v=>setCompleteForm(p=>({...p,dryingDays:v})), {type:'number',min:1,placeholder:'e.g. 21'})}
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>Notes</label>
                <textarea value={completeForm.notes} onChange={e=>setCompleteForm(p=>({...p,notes:e.target.value}))} rows={2}
                  style={{ width:'100%', padding:'9px 12px', background:'rgba(255,255,255,.06)', border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'var(--text-primary)', fontSize:13, outline:'none', resize:'vertical', boxSizing:'border-box' }}/>
              </div>
              <div style={{ display:'flex', gap:10, marginTop:4 }}>
                <button type="button" onClick={()=>setModal(null)} style={{ flex:1, padding:'10px', borderRadius:8, border:'1px solid rgba(255,255,255,.1)', background:'transparent', color:'var(--text-secondary)', cursor:'pointer', fontWeight:700, fontSize:13 }}>Cancel</button>
                <button type="submit" disabled={saving} style={{ flex:2, padding:'10px', borderRadius:8, border:'none', background:'linear-gradient(135deg,#10b981,#059669)', color:'#fff', fontWeight:800, fontSize:13, cursor:'pointer', opacity:saving?0.7:1 }}>
                  {saving ? 'Completing...' : '✅ Mark Complete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
