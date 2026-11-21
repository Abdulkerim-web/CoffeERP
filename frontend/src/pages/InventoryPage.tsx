import { useState, useEffect } from 'react';
import api from '../lib/api';
import { exportInventoryPDF } from '../utils/pdfExport';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const GRADES  = ['SPECIALTY','GRADE_1','GRADE_2','GRADE_3','BELOW_GRADE'];
const METHODS = ['WASHED','NATURAL'];

export default function InventoryPage() {
  const [lots, setLots]       = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [origins, setOrigins] = useState<any[]>([]);
  const [warehouses, setWh]   = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'GREEN' | 'ROASTED' | 'GROUND'>('ALL');
  const [form, setForm]       = useState({ lotNo:'', originId:'', warehouseId:'', type:'GREEN', totalWeightKg:0, pricePerKg:0, harvestYear:2025, grade:'GRADE_1', processingMethod:'WASHED', notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [s, o, w] = await Promise.all([api.get('/inventory/summary'), api.get('/inventory/origins'), api.get('/inventory/warehouses')]);
      setSummary(s.data?.data);
      setLots(s.data?.data?.lots ?? []);
      setOrigins(Array.isArray(o.data?.data)?o.data.data:[]);
      setWh(Array.isArray(w.data?.data)?w.data.data:[]);
    } catch { } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      await api.post('/inventory', {
        lotNo: form.lotNo || undefined,
        originId: form.originId,
        warehouseId: form.warehouseId,
        type: form.type,
        totalWeightKg: Number(form.totalWeightKg),
        pricePerKg: Number(form.pricePerKg) || undefined,
        harvestYear: Number(form.harvestYear) || undefined,
        grade: form.grade || undefined,
        processingMethod: form.processingMethod || undefined,
        notes: form.notes || undefined,
      });
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create lot'); }
    finally { setSave(false); }
  }
  function resetForm() { setForm({ lotNo:'', originId:'', warehouseId:'', type:'GREEN', totalWeightKg:0, pricePerKg:0, harvestYear:2025, grade:'GRADE_1', processingMethod:'WASHED', notes:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  const totalValue  = lots.reduce((s:number,l:any)=>s+((l.availableWeightKg||0)*(l.pricePerKg||0)),0);
  const totalStockKg= (summary?.totalGreenKg || 0) + (summary?.totalRoastedKg || 0);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🏭 Inventory</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{lots.length} lots · ETB {totalValue.toLocaleString(undefined,{maximumFractionDigits:0})} total value</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Lot</button>
        <button onClick={()=>exportInventoryPDF(lots)} style={{ padding:'8px 14px', background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.3)', borderRadius:8, color:'#10b981', fontSize:12, fontWeight:700, cursor:'pointer' }}>⬇️ Export PDF</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[
          ['Total Stock',`${((summary?.totalGreenKg||0)+(summary?.totalRoastedKg||0)+(summary?.totalGroundKg||0)).toLocaleString()} kg`,'📦','#6366f1'],
          ['Green Beans',`${((summary?.totalGreenKg||0)/1000).toFixed(1)}K kg`,'🌿','#10b981'],
          ['Roasted',`${((summary?.totalRoastedKg||0)/1000).toFixed(1)}K kg`,'☕','#f59e0b'],
          ['Ground Coffee',`${((summary?.totalGroundKg||0)).toLocaleString()} kg`,'📦','#c084fc'],
          ['Low Stock Alerts',summary?.lowStockAlerts||0,'⚠️','#f43f5e'],
          ['Stock Value',`ETB ${(totalValue/1000000).toFixed(1)}M`,'💰','#06b6d4'],
        ].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:20, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{ display:'flex', gap:8, alignItems:'center', borderBottom:'1px solid var(--border-subtle)', paddingBottom:8, flexWrap:'wrap' }}>
        {[
          { key:'ALL', label:`All Lots (${lots.length})` },
          { key:'GREEN', label:`🌿 Green Coffee (${lots.filter(l=>l.type==='GREEN').length})` },
          { key:'ROASTED', label:`☕ Roasted Coffee (${lots.filter(l=>l.type==='ROASTED').length})` },
          { key:'GROUND', label:`📦 Ground Coffee (${lots.filter(l=>l.type==='GROUND').length})` },
        ].map(b=>(
          <button
            key={b.key}
            onClick={()=>setTypeFilter(b.key as any)}
            style={{
              padding:'6px 14px',
              borderRadius:6,
              border:typeFilter===b.key?'1px solid #6366f1':'1px solid var(--border-subtle)',
              background:typeFilter===b.key?'rgba(99,102,241,0.15)':'transparent',
              color:typeFilter===b.key?'#6366f1':'var(--text-muted)',
              fontSize:12,
              fontWeight:700,
              cursor:'pointer',
            }}
          >
            {b.label}
          </button>
        ))}
      </div>
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Lot No','Type','Origin','Warehouse','Grade / Roast','Available (kg)','Total (kg)','Utilisation','Price/kg','Traceability / Notes'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {lots.filter(l => typeFilter === 'ALL' || l.type === typeFilter).length===0 && (
                  <tr><td colSpan={10} style={{...td,textAlign:'center',padding:'3rem'}}>No {typeFilter==='ALL'?'':typeFilter.toLowerCase()} lots found.</td></tr>
                )}
                {lots.filter(l => typeFilter === 'ALL' || l.type === typeFilter).map((l:any)=>{
                  const pct = l.totalWeightKg ? Math.round((l.availableWeightKg/l.totalWeightKg)*100) : 0;
                  return (
                    <tr key={l.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                      <td style={{...td,color:'#6366f1',fontWeight:700}}>{l.lotNo}</td>
                      <td style={td}><span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:l.type==='GREEN'?'rgba(16,185,129,.15)':'rgba(245,158,11,.15)', color:l.type==='GREEN'?'#10b981':'#f59e0b' }}>{l.type}</span></td>
                      <td style={td}>{l.origin?.name||'—'}</td>
                      <td style={td}>{l.warehouse?.name||'—'}</td>
                      <td style={{...td,fontSize:'0.75rem',fontWeight:700}}>
                        {l.type === 'ROASTED' ? (
                          <span style={{ color:'#f59e0b' }}>{l.roastLevel || 'MEDIUM'}</span>
                        ) : (
                          <span>{l.grade || 'GRADE_1'}</span>
                        )}
                      </td>
                      <td style={{...td,color:'#10b981',fontWeight:700}}>{(l.availableWeightKg||0).toLocaleString()}</td>
                      <td style={td}>{(l.totalWeightKg||0).toLocaleString()}</td>
                      <td style={td}>
                        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                          <div style={{ flex:1, height:6, background:'rgba(255,255,255,0.08)', borderRadius:3 }}>
                            <div style={{ height:'100%', width:`${pct}%`, background:`linear-gradient(90deg,${pct>60?'#10b981':pct>30?'#f59e0b':'#f43f5e'},transparent)`, borderRadius:3 }}/>
                          </div>
                          <span style={{ fontSize:10, color:'var(--text-muted)', minWidth:30 }}>{pct}%</span>
                        </div>
                      </td>
                      <td style={{...td,color:'#f59e0b',fontWeight:600}}>{l.pricePerKg?`ETB ${l.pricePerKg?.toFixed(2)}`:'—'}</td>
                      <td style={{...td,fontSize:'0.75rem',color:'var(--text-muted)',maxWidth:220,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                        {l.notes || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="New Inventory Lot" icon="📦" width={600}>
        <form onSubmit={submit}>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Lot No (auto-generated if empty)</label><input className="modal-input" value={form.lotNo} onChange={e=>f('lotNo',e.target.value)} placeholder="LOT-2026-008 (optional)"/></div>
            <div className="modal-field"><label className="modal-label">Type *</label>
              <select className="modal-input modal-select" value={form.type} onChange={e=>f('type',e.target.value)}>
                <option value="GREEN">GREEN BEANS</option>
                <option value="ROASTED">ROASTED WHOLE BEANS</option>
                <option value="GROUND">GROUND COFFEE</option>
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Coffee Origin *</label>
              <select className="modal-input modal-select" required value={form.originId} onChange={e=>f('originId',e.target.value)}>
                <option value="">— Select Origin —</option>
                {origins.map((o:any)=><option key={o.id} value={o.id}>{o.name} {o.region?`(${o.region})`:''}</option>)}
              </select>
            </div>
            <div className="modal-field"><label className="modal-label">Warehouse *</label>
              <select className="modal-input modal-select" required value={form.warehouseId} onChange={e=>f('warehouseId',e.target.value)}>
                <option value="">— Select Warehouse —</option>
                {warehouses.map((w:any)=><option key={w.id} value={w.id}>{w.name} {w.code?`(${w.code})`:''}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Total Weight (kg) *</label><input className="modal-input" type="number" required min={1} value={form.totalWeightKg||''} onChange={e=>f('totalWeightKg',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">Price / kg (ETB)</label><input className="modal-input" type="number" min={0} step={0.01} value={form.pricePerKg||''} onChange={e=>f('pricePerKg',e.target.value)}/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Harvest Year</label><input className="modal-input" type="number" value={form.harvestYear} onChange={e=>f('harvestYear',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">Grade</label>
              <select className="modal-input modal-select" value={form.grade} onChange={e=>f('grade',e.target.value)}>
                {GRADES.map(g=><option key={g}>{g}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-field"><label className="modal-label">Processing Method</label>
            <select className="modal-input modal-select" value={form.processingMethod} onChange={e=>f('processingMethod',e.target.value)}>
              {METHODS.map(m=><option key={m}>{m}</option>)}
            </select>
          </div>
          {Number(form.totalWeightKg)>0 && Number(form.pricePerKg)>0 && (
            <div style={{ padding:'10px 14px', background:'rgba(99,102,241,.1)', borderRadius:8, fontSize:13, color:'#6366f1', fontWeight:700 }}>
              💰 Est. Value: ETB {(Number(form.totalWeightKg)*Number(form.pricePerKg)).toLocaleString(undefined,{maximumFractionDigits:0})}
            </div>
          )}
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Quality notes, special handling..."/></div>
          <SubmitBtn loading={saving} label="Create Lot" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
