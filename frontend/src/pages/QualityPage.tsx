import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn } from '../components/Modal';
import { exportQualityPDF } from '../utils/pdfExport';
import { useAuthStore } from '../store/authStore';

/* ─── shared table styles ─── */
const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

/* ─── inline badge ─── */
function Badge({ status }: { status: string }) {
  const map: Record<string,{bg:string;text:string}> = {
    PASSED:    { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
    FAILED:    { bg:'rgba(244,63,94,.18)',   text:'#f43f5e' },
    PENDING:   { bg:'rgba(245,158,11,.18)',  text:'#f59e0b' },
    FINALIZED: { bg:'rgba(99,102,241,.18)',  text:'#6366f1' },
    DRAFT:     { bg:'rgba(100,116,139,.15)', text:'#64748b' },
  };
  const c = map[status] ?? { bg:'rgba(255,255,255,0.07)', text:'#94a3b8' };
  return <span style={{ padding:'2px 9px', borderRadius:20, fontSize:10, fontWeight:700, background:c.bg, color:c.text, textTransform:'uppercase', letterSpacing:'0.05em' }}>{status}</span>;
}

/* ─── slider component ─── */
function RatingSlider({ label, value, onChange }: { label:string; value:number; onChange:(v:number)=>void }) {
  return (
    <div className="modal-field">
      <label className="modal-label">{label} <span style={{ color:'#6366f1', fontWeight:800 }}>{value}/5</span></label>
      <input type="range" min={1} max={5} step={1} value={value}
        onChange={e=>onChange(Number(e.target.value))}
        style={{ width:'100%', accentColor:'#6366f1', cursor:'pointer' }}/>
      <div style={{ display:'flex', justifyContent:'space-between', fontSize:10, color:'var(--text-muted)', marginTop:2 }}>
        {[1,2,3,4,5].map(n=><span key={n}>{n}</span>)}
      </div>
    </div>
  );
}

/* ─── cupping score input ─── */
function ScoreInput({ label, value, onChange }: { label:string; value:string; onChange:(v:string)=>void }) {
  return (
    <div className="modal-field">
      <label className="modal-label">{label} (0-10)</label>
      <input className="modal-input" type="number" min={0} max={10} step={0.5} value={value} onChange={e=>onChange(e.target.value)} required/>
    </div>
  );
}

const ROAST_LEVELS = ['LIGHT','MEDIUM','MEDIUM_DARK','DARK'];

export default function QualityPage() {
  const user = useAuthStore(s => s.user);
  const isQC = user?.role === 'QUALITY_INSPECTOR';

  const [tab, setTab]           = useState<'inspections'|'cupping'>('inspections');
  const [inspections, setInsp]  = useState<any[]>([]);
  const [cupping, setCupping]   = useState<any[]>([]);
  const [origins, setOrigins]   = useState<any[]>([]);
  const [pendingGrns, setPendingGrns] = useState<any[]>([]);
  const [loading, setLoad]      = useState(true);

  /* -- New Inspection modal -- */
  const [newInspOpen, setNewInspOpen] = useState(false);
  const [inspSaving, setInspSaving]   = useState(false);
  const [inspForm, setInspForm] = useState({
    receivingRecordId:'', originId:'', sampleWeightGrams:300,
    primaryDefects:0, secondaryDefects:0, moisturePercent:11.5,
    colorRating:3, smellRating:3, foreignMatter:false, notes:''
  });

  /* -- Reject modal -- */
  const [rejectOpen, setRejectOpen]   = useState(false);
  const [rejectId, setRejectId]       = useState('');
  const [rejectNotes, setRejectNotes] = useState('');
  const [rejectSaving, setRejectSav]  = useState(false);

  /* -- New Cupping modal -- */
  const [newCupOpen, setNewCupOpen]   = useState(false);
  const [cupSaving, setCupSaving]     = useState(false);
  const [cupForm, setCupForm] = useState({ originId:'', inventoryLotId:'', roastLevel:'MEDIUM' });

  /* -- Score modal -- */
  const [scoreOpen, setScoreOpen]     = useState(false);
  const [scoreId, setScoreId]         = useState('');
  const [scoreSaving, setScoreSaving] = useState(false);
  const [scoreForm, setScoreForm] = useState({ aroma:'7', flavor:'7', acidity:'7', body:'7', aftertaste:'7' });

  useEffect(()=>{ load(); },[]);

  async function load() {
    setLoad(true);
    try {
      const [iRes, cRes, oRes, gRes] = await Promise.all([
        api.get('/quality/inspections'),
        api.get('/quality/cupping'),
        api.get('/inventory/origins'),
        api.get('/quality/pending-grns').catch(() => ({ data: { data: [] } })),
      ]);
      setInsp(Array.isArray(iRes.data?.data) ? iRes.data.data : []);
      setCupping(Array.isArray(cRes.data?.data) ? cRes.data.data : []);
      setOrigins(Array.isArray(oRes.data?.data) ? oRes.data.data : []);
      setPendingGrns(Array.isArray(gRes.data?.data) ? gRes.data.data : []);
    } catch { setInsp([]); setCupping([]); } finally { setLoad(false); }
  }

  /* -- stats -- */
  const totalInsp  = inspections.length;
  const passed     = inspections.filter((i:any)=>i.result==='PASSED').length;
  const failed     = inspections.filter((i:any)=>i.result==='FAILED').length;
  const avgMoist   = inspections.length
    ? (inspections.reduce((s:number,i:any)=>s+(i.moisturePercent||0),0)/inspections.length).toFixed(1)
    : null;

  /* -- inspection actions -- */
  async function passInspection(id: string) {
    try { await api.put(`/quality/inspections/${id}/pass`); load(); }
    catch (e:any) { alert(e?.response?.data?.message ?? 'Failed'); }
  }

  async function rejectInspection(e: React.FormEvent) {
    e.preventDefault(); setRejectSav(true);
    try {
      await api.put(`/quality/inspections/${rejectId}/reject`, { notes: rejectNotes || undefined });
      setRejectOpen(false); setRejectNotes(''); load();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
    finally { setRejectSav(false); }
  }

  /* -- new inspection submit -- */
  async function submitInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!inspForm.receivingRecordId) {
      alert('Please select a receiving record (GRN)');
      return;
    }
    const grn = pendingGrns.find((g:any) => g.id === inspForm.receivingRecordId);
    const originId = grn?.originId || grn?.coffee_origins?.id || grn?.purchase_orders?.purchase_requests?.coffee_origins?.id;
    if (!originId) {
      alert('Cannot proceed: The selected receiving record has no linked coffee origin in the database. Please verify the purchase order.');
      return;
    }

    setInspSaving(true);
    try {
      await api.post('/quality/inspections', {
        receivingRecordId: inspForm.receivingRecordId,
        originId: originId,
        sampleWeightGrams: Number(inspForm.sampleWeightGrams) || 300,
        primaryDefects: Number(inspForm.primaryDefects),
        secondaryDefects: Number(inspForm.secondaryDefects),
        moisturePercent: Number(inspForm.moisturePercent),
        colorRating: Number(inspForm.colorRating),
        smellRating: Number(inspForm.smellRating),
        foreignMatter: inspForm.foreignMatter,
        notes: inspForm.notes || undefined,
      });
      setNewInspOpen(false); resetInspForm(); load();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create inspection'); }
    finally { setInspSaving(false); }
  }
  function resetInspForm() {
    setInspForm({ receivingRecordId:'', originId:'', sampleWeightGrams:300, primaryDefects:0, secondaryDefects:0, moisturePercent:11.5, colorRating:3, smellRating:3, foreignMatter:false, notes:'' });
  }
  const fi = (k:string,v:any) => setInspForm(p=>({...p,[k]:v}));

  /* -- new cupping submit -- */
  async function submitCupping(e: React.FormEvent) {
    e.preventDefault(); setCupSaving(true);
    try {
      await api.post('/quality/cupping', {
        originId: cupForm.originId,
        inventoryLotId: cupForm.inventoryLotId || undefined,
        roastLevel: cupForm.roastLevel,
      });
      setNewCupOpen(false); setCupForm({ originId:'', inventoryLotId:'', roastLevel:'MEDIUM' }); load();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create cupping session'); }
    finally { setCupSaving(false); }
  }

  /* -- score cupping -- */
  async function submitScore(e: React.FormEvent) {
    e.preventDefault(); setScoreSaving(true);
    try {
      await api.put(`/quality/cupping/${scoreId}/score`, {
        aroma:      Number(scoreForm.aroma),
        flavor:     Number(scoreForm.flavor),
        acidity:    Number(scoreForm.acidity),
        body:       Number(scoreForm.body),
        aftertaste: Number(scoreForm.aftertaste),
      });
      setScoreOpen(false); setScoreForm({ aroma:'7', flavor:'7', acidity:'7', body:'7', aftertaste:'7' }); load();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to score'); }
    finally { setScoreSaving(false); }
  }

  /* -- finalize cupping -- */
  async function finalizeCupping(id: string) {
    if (!confirm('Finalize this cupping session? This cannot be undone.')) return;
    try { await api.put(`/quality/cupping/${id}/finalize`); load(); }
    catch (e:any) { alert(e?.response?.data?.message ?? 'Failed to finalize'); }
  }

  const btnBase: React.CSSProperties = {
    padding:'4px 11px', border:'none', borderRadius:6, fontSize:11, fontWeight:700, cursor:'pointer', transition:'opacity .15s'
  };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>

      {/* Page Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>
            {'\u{1F52C}'} Quality Control
          </h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>
            {totalInsp} inspections &middot; {cupping.length} cupping sessions
          </p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          {isQC && (
            tab === 'inspections'
              ? <button onClick={()=>{ resetInspForm(); setNewInspOpen(true); }} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#8b5cf6,#6366f1)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Inspection</button>
              : <button onClick={()=>setNewCupOpen(true)}  style={{ padding:'8px 20px', background:'linear-gradient(135deg,#06b6d4,#3b82f6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Cupping</button>
          )}
          <button onClick={()=>exportQualityPDF(inspections)} style={{ padding:'8px 14px', background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.3)', borderRadius:8, color:'#10b981', fontSize:12, fontWeight:700, cursor:'pointer' }}>⬇️ Export PDF</button>
        </div>
      </div>

      {!isQC && (
        <div style={{ padding:'12px 18px', background:'rgba(99,102,241,0.08)', borderRadius:10, border:'1px solid rgba(99,102,241,0.25)', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>🛡️</span>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:'var(--text-1)' }}>Quality Assurance Audit & Historical Records (Read-Only)</div>
              <div style={{ fontSize:11, color:'var(--text-muted)' }}>Quality inspections, sample testing, scoring, and pass/reject decisions are restricted exclusively to authorized QC Officers.</div>
            </div>
          </div>
          <span style={{ fontSize:11, fontWeight:700, color:'#8b5cf6', background:'rgba(139,92,246,0.15)', padding:'3px 10px', borderRadius:20 }}>QC DECISIONS RESTRICTED</span>
        </div>
      )}

      {/* Stats Cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[
          ['Total Inspections', totalInsp,                        '🔬', '#8b5cf6'],
          ['Passed',            passed,                           '\u2705', '#10b981'],
          ['Failed',            failed,                           '\u274C', '#f43f5e'],
          ['Avg Moisture',      avgMoist ? `${avgMoist}%` : '—', '\u{1F4A7}', '#06b6d4'],
        ].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:22, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:26, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:4, borderBottom:'1px solid var(--border-subtle)' }}>
        {(['inspections','cupping'] as const).map(t=>(
          <button key={t} onClick={()=>setTab(t)}
            style={{
              padding:'10px 22px', background:'none', border:'none',
              borderBottom: tab===t ? '2px solid #8b5cf6' : '2px solid transparent',
              color: tab===t ? '#8b5cf6' : 'var(--text-muted)',
              fontWeight:700, fontSize:13, cursor:'pointer', marginBottom:-1, transition:'color .15s'
            }}>
            {t === 'inspections' ? '🔬 Inspections' : '\u2615 Cupping Sessions'}
          </button>
        ))}
      </div>

      {/* INSPECTIONS TAB */}
      {tab === 'inspections' && (
        <div className="card" style={{ padding:0, overflow:'hidden' }}>
          <div style={{ overflowX:'auto' }}>
            {loading ? (
              <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading inspections...</div>
            ) : inspections.length === 0 ? (
              <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>
                No inspections yet. Click <strong style={{color:'#8b5cf6'}}>+ New Inspection</strong> to get started.
              </div>
            ) : (
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead>
                  <tr>
                    {['Inspection No','Origin','Moisture %','Primary Defects','Secondary Defects','Color','Smell','Result','Date','Actions'].map(h=>(
                      <th key={h} style={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {inspections.map((ins:any)=>(
                    <tr key={ins.id}
                      onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}}
                      onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                      <td style={{...td,color:'#8b5cf6',fontWeight:700,fontSize:'0.75rem'}}>{ins.inspectionNo || ins.id?.slice(0,8)}</td>
                      <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{ins.origin?.name || '—'}</td>
                      <td style={td}>
                        <span style={{ color: (ins.moisturePercent||0) > 13 ? '#f59e0b' : '#10b981', fontWeight:700 }}>
                          {ins.moisturePercent != null ? `${ins.moisturePercent}%` : '—'}
                        </span>
                      </td>
                      <td style={td}>
                        <span style={{ color: (ins.primaryDefects||0) > 5 ? '#f43f5e' : 'var(--text-secondary)', fontWeight:(ins.primaryDefects||0)>5?700:400 }}>
                          {ins.primaryDefects ?? '—'}
                        </span>
                      </td>
                      <td style={td}>{ins.secondaryDefects ?? '—'}</td>
                      <td style={td}>
                        <div style={{ display:'flex', alignItems:'center', gap:3 }}>
                          {[1,2,3,4,5].map(n=>(
                            <div key={n} style={{ width:7, height:7, borderRadius:'50%', background: n <= (ins.colorRating||0) ? '#8b5cf6' : 'rgba(255,255,255,0.1)' }}/>
                          ))}
                          <span style={{ fontSize:10, color:'var(--text-muted)', marginLeft:3 }}>{ins.colorRating ?? '—'}</span>
                        </div>
                      </td>
                      <td style={td}>
                        <div style={{ display:'flex', alignItems:'center', gap:3 }}>
                          {[1,2,3,4,5].map(n=>(
                            <div key={n} style={{ width:7, height:7, borderRadius:'50%', background: n <= (ins.smellRating||0) ? '#06b6d4' : 'rgba(255,255,255,0.1)' }}/>
                          ))}
                          <span style={{ fontSize:10, color:'var(--text-muted)', marginLeft:3 }}>{ins.smellRating ?? '—'}</span>
                        </div>
                      </td>
                      <td style={td}><Badge status={ins.result || 'PENDING'}/></td>
                      <td style={{...td,fontSize:'0.75rem'}}>{ins.createdAt ? new Date(ins.createdAt).toLocaleDateString() : '—'}</td>
                      <td style={{...td, whiteSpace:'nowrap'}}>
                        {(!ins.result || ins.result === 'PENDING') ? (
                          isQC ? (
                            <div style={{ display:'flex', gap:6 }}>
                              <button
                                onClick={()=>passInspection(ins.id)}
                                style={{...btnBase, background:'rgba(16,185,129,.15)', color:'#10b981'}}
                                onMouseEnter={e=>(e.currentTarget.style.opacity='0.8')}
                                onMouseLeave={e=>(e.currentTarget.style.opacity='1')}>
                                Pass
                              </button>
                              <button
                                onClick={()=>{ setRejectId(ins.id); setRejectOpen(true); }}
                                style={{...btnBase, background:'rgba(244,63,94,.15)', color:'#f43f5e'}}
                                onMouseEnter={e=>(e.currentTarget.style.opacity='0.8')}
                                onMouseLeave={e=>(e.currentTarget.style.opacity='1')}>
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize:11, color:'var(--text-muted)', fontStyle:'italic' }}>🔒 QC Decision Required</span>
                          )
                        ) : (
                          <span style={{ fontSize:11, color:'var(--text-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* CUPPING TAB */}
      {tab === 'cupping' && (
        <div className="card" style={{ padding:0, overflow:'hidden' }}>
          <div style={{ overflowX:'auto' }}>
            {loading ? (
              <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading cupping sessions...</div>
            ) : cupping.length === 0 ? (
              <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>
                No cupping sessions yet. Click <strong style={{color:'#06b6d4'}}>+ New Cupping</strong> to get started.
              </div>
            ) : (
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead>
                  <tr>
                    {['Session No','Origin','Roast Level','Aroma','Flavor','Acidity','Body','Aftertaste','Final Score','Grade','Finalized','Actions'].map(h=>(
                      <th key={h} style={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cupping.map((s:any)=>{
                    const scores = [s.aroma,s.flavor,s.acidity,s.body,s.aftertaste].filter((v:any)=>v!=null);
                    const avg = scores.length ? (scores.reduce((a:number,b:number)=>a+b,0)/scores.length).toFixed(1) : null;
                    return (
                      <tr key={s.id}
                        onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}}
                        onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                        <td style={{...td,color:'#06b6d4',fontWeight:700,fontSize:'0.75rem'}}>{s.sessionNo || s.id?.slice(0,8)}</td>
                        <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{s.origin?.name || '—'}</td>
                        <td style={td}>
                          <span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:'rgba(245,158,11,.12)', color:'#f59e0b' }}>
                            {s.roastLevel || '—'}
                          </span>
                        </td>
                        {(['aroma','flavor','acidity','body','aftertaste'] as const).map(attr=>(
                          <td key={attr} style={{...td, textAlign:'center' as const}}>
                            <span style={{ fontWeight:700, color: (s[attr]||0)>=8?'#10b981':(s[attr]||0)>=6?'#f59e0b':'#f43f5e', fontSize:'0.82rem' }}>
                              {s[attr] != null ? s[attr] : <span style={{color:'var(--text-muted)'}}>—</span>}
                            </span>
                          </td>
                        ))}
                        <td style={{...td, textAlign:'center' as const}}>
                          {s.finalScore != null
                            ? <span style={{ fontWeight:900, fontSize:'0.95rem', color: s.finalScore>=85?'#10b981':s.finalScore>=75?'#f59e0b':'#f43f5e' }}>{s.finalScore}</span>
                            : avg
                              ? <span style={{ fontWeight:700, color:'#06b6d4', fontSize:'0.85rem' }}>{avg}</span>
                              : <span style={{color:'var(--text-muted)'}}>—</span>
                          }
                        </td>
                        <td style={td}>
                          {s.grade
                            ? <span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:'rgba(16,185,129,.12)', color:'#10b981' }}>{s.grade}</span>
                            : <span style={{color:'var(--text-muted)'}}>—</span>
                          }
                        </td>
                        <td style={td}><Badge status={s.isFinalized ? 'FINALIZED' : 'DRAFT'}/></td>
                        <td style={{...td, whiteSpace:'nowrap'}}>
                          {!s.isFinalized ? (
                            isQC ? (
                              <div style={{ display:'flex', gap:6 }}>
                                <button
                                  onClick={()=>{ setScoreId(s.id); setScoreOpen(true); }}
                                  style={{...btnBase, background:'rgba(6,182,212,.15)', color:'#06b6d4'}}
                                  onMouseEnter={e=>(e.currentTarget.style.opacity='0.8')}
                                  onMouseLeave={e=>(e.currentTarget.style.opacity='1')}>
                                  Score
                                </button>
                                <button
                                  onClick={()=>finalizeCupping(s.id)}
                                  style={{...btnBase, background:'rgba(99,102,241,.15)', color:'#6366f1'}}
                                  onMouseEnter={e=>(e.currentTarget.style.opacity='0.8')}
                                  onMouseLeave={e=>(e.currentTarget.style.opacity='1')}>
                                  Finalize
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize:11, color:'var(--text-muted)', fontStyle:'italic' }}>🔒 QC Decision Required</span>
                            )
                          ) : (
                            <span style={{ fontSize:11, color:'var(--text-muted)' }}>Finalized</span>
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
      )}

      {/* MODAL — New Inspection */}
      <Modal open={newInspOpen} onClose={()=>{setNewInspOpen(false);resetInspForm();}} title="New Quality Inspection" icon="🔬" width={640}>
        <form onSubmit={submitInspection}>
          {(() => {
            const selectedGrn = pendingGrns.find((g:any) => g.id === inspForm.receivingRecordId);
            const originObj = selectedGrn?.coffee_origins || selectedGrn?.purchase_orders?.purchase_requests?.coffee_origins;
            const originId = selectedGrn?.originId || originObj?.id;

            return (
              <>
                <div className="modal-field" style={{ marginBottom: 16 }}>
                  <label className="modal-label">Receiving Record (GRN) Awaiting QC *</label>
                  <select className="modal-input modal-select" required value={inspForm.receivingRecordId} onChange={e=>{
                    fi('receivingRecordId', e.target.value);
                    const grn = pendingGrns.find((g:any) => g.id === e.target.value);
                    const orig = grn?.originId || grn?.coffee_origins?.id || grn?.purchase_orders?.purchase_requests?.coffee_origins?.id;
                    if (orig) fi('originId', orig);
                  }}>
                    <option value="">— Select Pending Delivery / GRN —</option>
                    {pendingGrns.map((g:any)=>{
                      const gOrigin = g.coffee_origins || g.purchase_orders?.purchase_requests?.coffee_origins;
                      return (
                        <option key={g.id} value={g.id}>
                          {g.grnNo} — {g.suppliers?.name || 'Unknown'} — {gOrigin?.name || 'Origin N/A'} — {g.netWeightKg?.toLocaleString()} kg
                          {g.purchase_orders?.orderNo ? ` (${g.purchase_orders.orderNo})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  {pendingGrns.length === 0 && (
                    <div style={{ fontSize:11, color:'#f59e0b', marginTop:4 }}>No pending deliveries currently awaiting inspection in Temporary Holding</div>
                  )}
                </div>

                {selectedGrn && (
                  <div style={{ padding:'12px 16px', background:'rgba(13,148,136,.08)', borderRadius:10, border:'1px solid rgba(13,148,136,.25)', marginBottom:16 }}>
                    <div style={{ fontSize:11, fontWeight:700, color:'#0d9488', marginBottom:8, display:'flex', justifyContent:'space-between' }}>
                      <span>📋 AUTHORITATIVE SOURCE RECORDS (AUTO-POPULATED & IMMUTABLE)</span>
                      <span style={{ fontSize:10, color:'var(--text-muted)' }}>🔒 Read-Only</span>
                    </div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, fontSize:12 }}>
                      <div><span style={{ color:'var(--text-muted)' }}>GRN Reference:</span> <strong style={{ color:'var(--text-1)' }}>{selectedGrn.grnNo}</strong></div>
                      <div><span style={{ color:'var(--text-muted)' }}>Supplier:</span> <strong style={{ color:'var(--text-1)' }}>{selectedGrn.suppliers?.name || '—'}</strong></div>
                      <div><span style={{ color:'var(--text-muted)' }}>Coffee Origin:</span> <strong style={{ color: originObj ? '#f59e0b' : '#f43f5e' }}>{originObj?.name || '⚠️ Origin Missing'} {originObj?.region ? `(${originObj.region})` : ''}</strong></div>
                      <div><span style={{ color:'var(--text-muted)' }}>Purchase Order:</span> <strong style={{ color:'#6366f1' }}>{selectedGrn.purchase_orders?.orderNo || 'Direct / None'}</strong></div>
                      <div><span style={{ color:'var(--text-muted)' }}>Weighed Quantity:</span> <strong style={{ color:'#10b981' }}>{selectedGrn.netWeightKg?.toLocaleString()} kg</strong> ({selectedGrn.numberOfBags} bags)</div>
                      <div><span style={{ color:'var(--text-muted)' }}>Dock Moisture:</span> <strong>{selectedGrn.moisturePercent || '—'}%</strong></div>
                    </div>
                    {!originId && (
                      <div style={{ marginTop:8, padding:'8px 12px', background:'rgba(244,63,94,.15)', borderRadius:6, color:'#f43f5e', fontSize:12, fontWeight:700 }}>
                        ⚠️ Missing Origin: The database record for this delivery lacks a verified coffee origin. Inspection cannot proceed until procurement links the origin.
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Sample Weight (g)</label>
              <input className="modal-input" type="number" min={50} max={1000} value={inspForm.sampleWeightGrams} onChange={e=>fi('sampleWeightGrams',e.target.value)} placeholder="300"/>
            </div>
            <div className="modal-field">
              <label className="modal-label">Moisture % *</label>
              <input className="modal-input" type="number" required min={5} max={20} step={0.1} value={inspForm.moisturePercent} onChange={e=>fi('moisturePercent',e.target.value)}/>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Primary Defects *</label>
              <input className="modal-input" type="number" required min={0} max={50} value={inspForm.primaryDefects} onChange={e=>fi('primaryDefects',e.target.value)}/>
            </div>
            <div className="modal-field">
              <label className="modal-label">Secondary Defects *</label>
              <input className="modal-input" type="number" required min={0} max={100} value={inspForm.secondaryDefects} onChange={e=>fi('secondaryDefects',e.target.value)}/>
            </div>
          </div>
          <div className="modal-row">
            <RatingSlider label="Color Rating" value={inspForm.colorRating} onChange={v=>fi('colorRating',v)}/>
            <RatingSlider label="Smell Rating" value={inspForm.smellRating} onChange={v=>fi('smellRating',v)}/>
          </div>
          <div className="modal-field" style={{ display:'flex', alignItems:'center', gap:10 }}>
            <input type="checkbox" id="foreignMatter" checked={inspForm.foreignMatter}
              onChange={e=>fi('foreignMatter',e.target.checked)}
              style={{ width:16, height:16, accentColor:'#8b5cf6', cursor:'pointer', flexShrink:0 }}/>
            <label htmlFor="foreignMatter" style={{ fontSize:13, color:'var(--text-primary)', cursor:'pointer', fontWeight:600 }}>
              Foreign Matter Present
            </label>
          </div>
          <div style={{ padding:'10px 14px', background:'rgba(99,102,241,.08)', borderRadius:8, fontSize:12, color:'#8b5cf6', fontWeight:600, marginBottom:12, display:'flex', gap:16, flexWrap:'wrap' }}>
            <span>Moisture: {inspForm.moisturePercent}%</span>
            <span>Primary: {inspForm.primaryDefects}</span>
            <span>Secondary: {inspForm.secondaryDefects}</span>
            <span>Color: {inspForm.colorRating}/5</span>
            <span>Smell: {inspForm.smellRating}/5</span>
          </div>
          <div className="modal-field">
            <label className="modal-label">Notes</label>
            <textarea className="modal-input" value={inspForm.notes} onChange={e=>fi('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Additional quality observations..."/>
          </div>
          <SubmitBtn loading={inspSaving} label="Create Inspection" onCancel={()=>{setNewInspOpen(false);resetInspForm();}}/>
        </form>
      </Modal>

      {/* MODAL — Reject */}
      <Modal open={rejectOpen} onClose={()=>{setRejectOpen(false);setRejectNotes('');}} title="Reject Inspection" icon="❌" width={440}>
        <form onSubmit={rejectInspection}>
          <div style={{ padding:'10px 14px', background:'rgba(244,63,94,.08)', borderRadius:8, fontSize:13, color:'#f43f5e', fontWeight:600, marginBottom:16 }}>
            This will mark the inspection as FAILED. Please provide rejection notes below.
          </div>
          <div className="modal-field">
            <label className="modal-label">Rejection Notes</label>
            <textarea className="modal-input" value={rejectNotes} onChange={e=>setRejectNotes(e.target.value)} rows={3} style={{resize:'vertical'}} placeholder="Reason for rejection, specific defects observed..."/>
          </div>
          <SubmitBtn loading={rejectSaving} label="Confirm Reject" onCancel={()=>{setRejectOpen(false);setRejectNotes('');}}/>
        </form>
      </Modal>

      {/* MODAL — New Cupping */}
      <Modal open={newCupOpen} onClose={()=>{setNewCupOpen(false);setCupForm({originId:'',inventoryLotId:'',roastLevel:'MEDIUM'});}} title="New Cupping Session" icon="☕" width={500}>
        <form onSubmit={submitCupping}>
          <div className="modal-field">
            <label className="modal-label">Coffee Origin *</label>
            <select className="modal-input modal-select" required value={cupForm.originId} onChange={e=>setCupForm(p=>({...p,originId:e.target.value}))}>
              <option value="">— Select Origin —</option>
              {origins.map((o:any)=><option key={o.id} value={o.id}>{o.name}{o.region?` (${o.region})`:''}</option>)}
            </select>
          </div>
          <div className="modal-field">
            <label className="modal-label">Inventory Lot ID (optional)</label>
            <input className="modal-input" value={cupForm.inventoryLotId} onChange={e=>setCupForm(p=>({...p,inventoryLotId:e.target.value}))} placeholder="Lot ID to associate (optional)"/>
          </div>
          <div className="modal-field">
            <label className="modal-label">Roast Level *</label>
            <select className="modal-input modal-select" value={cupForm.roastLevel} onChange={e=>setCupForm(p=>({...p,roastLevel:e.target.value}))}>
              {ROAST_LEVELS.map(r=><option key={r} value={r}>{r.replace('_',' ')}</option>)}
            </select>
          </div>
          <div style={{ padding:'10px 14px', background:'rgba(6,182,212,.08)', borderRadius:8, fontSize:12, color:'#06b6d4', fontWeight:600, marginBottom:4 }}>
            A new cupping session will be created. Score it afterwards using the Score button.
          </div>
          <SubmitBtn loading={cupSaving} label="Create Cupping Session" onCancel={()=>{setNewCupOpen(false);setCupForm({originId:'',inventoryLotId:'',roastLevel:'MEDIUM'});}}/>
        </form>
      </Modal>

      {/* MODAL — Score Cupping */}
      <Modal open={scoreOpen} onClose={()=>setScoreOpen(false)} title="Score Cupping Session" icon="📊" width={560}>
        <form onSubmit={submitScore}>
          <div style={{ padding:'10px 14px', background:'rgba(6,182,212,.08)', borderRadius:8, fontSize:12, color:'#06b6d4', fontWeight:600, marginBottom:16 }}>
            Enter scores 0-10 (step 0.5) per attribute. SCA specialty threshold is 80+ total.
          </div>
          <div className="modal-row">
            <ScoreInput label="Aroma"  value={scoreForm.aroma}      onChange={v=>setScoreForm(p=>({...p,aroma:v}))}/>
            <ScoreInput label="Flavor" value={scoreForm.flavor}     onChange={v=>setScoreForm(p=>({...p,flavor:v}))}/>
          </div>
          <div className="modal-row">
            <ScoreInput label="Acidity" value={scoreForm.acidity}   onChange={v=>setScoreForm(p=>({...p,acidity:v}))}/>
            <ScoreInput label="Body"    value={scoreForm.body}       onChange={v=>setScoreForm(p=>({...p,body:v}))}/>
          </div>
          <ScoreInput label="Aftertaste" value={scoreForm.aftertaste} onChange={v=>setScoreForm(p=>({...p,aftertaste:v}))}/>
          {(()=>{
            const vals=[scoreForm.aroma,scoreForm.flavor,scoreForm.acidity,scoreForm.body,scoreForm.aftertaste].map(Number).filter(v=>!isNaN(v));
            if (!vals.length) return null;
            const avg=(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(2);
            const total=vals.reduce((a,b)=>a+b,0).toFixed(1);
            return (
              <div style={{ padding:'10px 14px', background:'rgba(99,102,241,.1)', borderRadius:8, fontSize:13, color:'#8b5cf6', fontWeight:700, marginBottom:8, display:'flex', gap:20, flexWrap:'wrap' }}>
                <span>Avg: {avg}/10</span>
                <span>Total: {total}/50</span>
                <span>Est. SCA: {(Number(avg)*10).toFixed(0)}</span>
              </div>
            );
          })()}
          <SubmitBtn loading={scoreSaving} label="Save Scores" onCancel={()=>setScoreOpen(false)}/>
        </form>
      </Modal>

    </div>
  );
}
