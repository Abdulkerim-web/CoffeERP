import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { Badge, SubmitBtn } from '../components/Modal';

/* ═══════ Style constants ═══════ */
const th: React.CSSProperties = { padding:'0.7rem 1rem', textAlign:'left', fontSize:'0.7rem', fontWeight:700, color:'var(--text-2)', textTransform:'uppercase', letterSpacing:'0.08em', borderBottom:'1px solid var(--border)', whiteSpace:'nowrap' };
const td: React.CSSProperties = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-2)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

function AgeBadge({ date }: { date: string }) {
  const hours = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
  const color = hours >= 48 ? '#f43f5e' : hours >= 24 ? '#f59e0b' : '#10b981';
  const label = hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours}h`;
  return <span style={{ fontSize:10, fontWeight:700, color, background: color + '1a', padding:'2px 7px', borderRadius:12 }}>{label}</span>;
}

function MiniBar({ value, max, color = '#0d9488' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ display:'flex', alignItems:'center', gap:6 }}>
      <div style={{ flex:1, height:4, background:'rgba(255,255,255,.06)', borderRadius:2, overflow:'hidden' }}>
        <div style={{ width:`${pct}%`, height:'100%', background: color, borderRadius:2 }} />
      </div>
      <span style={{ fontSize:10, color:'var(--text-2)', fontWeight:600, minWidth:28, textAlign:'right' }}>{pct.toFixed(0)}%</span>
    </div>
  );
}

export default function QCDashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [pending, setPending] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  /* Inspection modal state */
  const [inspecting, setInspecting] = useState<any>(null);
  const [inspOpen, setInspOpen] = useState(false);
  const [inspStep, setInspStep] = useState(0);
  const [inspSaving, setInspSaving] = useState(false);
  const [inspForm, setInspForm] = useState({
    sampleWeightGrams: 300, primaryDefects: 0, secondaryDefects: 0,
    moisturePercent: 11.5, colorRating: 3, smellRating: 3,
    foreignMatter: false, notes: '', inspectionDuration: 15,
  });

  /* Decision state */
  const [decision, setDecision] = useState<'PASS'|'REJECT'|'PARTIAL'|null>(null);
  const [partialQty, setPartialQty] = useState(0);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const [dRes, pRes] = await Promise.all([
        api.get('/quality/dashboard'),
        api.get('/quality/pending-grns'),
      ]);
      setStats(dRes.data?.data);
      setPending(Array.isArray(pRes.data?.data) ? pRes.data.data : []);
    } catch { setStats(null); setPending([]); }
    finally { setLoading(false); }
  }

  function openInspection(grn: any) {
    setInspecting(grn);
    setInspOpen(true);
    setInspStep(0);
    setDecision(null);
    setPartialQty(Math.floor((grn.netWeightKg || 0) * 0.8));
    setRejectReason('');
    setInspForm({
      sampleWeightGrams: 300, primaryDefects: 0, secondaryDefects: 0,
      moisturePercent: grn.moisturePercent || 11.5, colorRating: 3, smellRating: 3,
      foreignMatter: false, notes: '', inspectionDuration: 15,
    });
  }

  async function submitInspection() {
    if (!inspecting || !decision) return;
    setInspSaving(true);
    try {
      // Step 1: Create the inspection record
      const origin = inspecting.coffee_origins || inspecting.purchase_orders?.purchase_requests?.coffee_origins;
      const originId = inspecting.originId || inspecting.coffee_origins?.id || inspecting.purchase_orders?.purchase_requests?.coffee_origins?.id;
      if (!originId) {
        throw new Error('Coffee origin is missing or inconsistent on this receiving record. Please verify the PO before inspection.');
      }

      const createRes = await api.post('/quality/inspections', {
        receivingRecordId: inspecting.id,
        originId: originId,
        sampleWeightGrams: Number(inspForm.sampleWeightGrams),
        primaryDefects: Number(inspForm.primaryDefects),
        secondaryDefects: Number(inspForm.secondaryDefects),
        moisturePercent: Number(inspForm.moisturePercent),
        colorRating: Number(inspForm.colorRating),
        smellRating: Number(inspForm.smellRating),
        foreignMatter: inspForm.foreignMatter,
        notes: inspForm.notes,
      });

      const inspId = createRes.data?.data?.id;
      if (!inspId) throw new Error('Failed to create inspection');

      // Step 2: Apply the decision
      if (decision === 'PASS') {
        await api.put(`/quality/inspections/${inspId}/pass`);
      } else if (decision === 'REJECT') {
        await api.put(`/quality/inspections/${inspId}/reject`, { notes: rejectReason || inspForm.notes || 'Failed quality inspection' });
      } else if (decision === 'PARTIAL') {
        await api.put(`/quality/inspections/${inspId}/partial-accept`, {
          acceptedQuantityKg: Number(partialQty),
          notes: rejectReason || `Partial acceptance: ${partialQty}kg approved`,
        });
      }

      setInspOpen(false);
      setInspecting(null);
      load();
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Inspection failed');
    } finally { setInspSaving(false); }
  }

  const fi = (k: string, v: any) => setInspForm(p => ({ ...p, [k]: v }));

  // Grade preview
  const defectScore = inspForm.primaryDefects * 5 + inspForm.secondaryDefects * 2;
  const qualityScore = (inspForm.colorRating + inspForm.smellRating) / 2;
  const previewScore = Math.max(0, 100 - defectScore + qualityScore * 5);
  const previewGrade = defectScore === 0 && qualityScore >= 4.5 ? 'Specialty' 
    : defectScore <= 5 && qualityScore >= 4 ? 'Premium'
    : defectScore <= 10 ? 'Grade 1' : defectScore <= 20 ? 'Grade 2' : 'Grade 3';

  if (loading) return <div style={{ padding:'4rem', textAlign:'center', color:'var(--text-2)' }}>Loading QC Dashboard...</div>;

  const s = stats || { pending:{count:0}, today:{completed:0,passed:0,rejected:0,partial:0}, week:{total:0,passed:0,rejected:0,partial:0}, month:{total:0,passed:0,passRate:0}, allTime:{total:0}, recentInspections:[], gradeDistribution:[] };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-1)', margin:0, display:'flex', alignItems:'center', gap:10 }}>
          <span style={{ fontSize:28 }}>🔬</span> Quality Control Dashboard
        </h1>
        <p style={{ color:'var(--text-2)', fontSize:'0.85rem', margin:'4px 0 0' }}>
          Welcome, QC Officer · {pending.length} deliveries awaiting inspection
        </p>
      </div>

      {/* KPI Cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))', gap:12 }}>
        <div className="card" style={{ padding:'1.2rem', borderTop:'3px solid #f43f5e' }}>
          <div style={{ fontSize:28, fontWeight:900, color:'var(--text-1)' }}>{pending.length}</div>
          <div style={{ fontSize:11, fontWeight:700, color:'var(--text-2)', marginTop:4 }}>PENDING INSPECTIONS</div>
          {pending.length > 0 && <div style={{ fontSize:10, color:'#f59e0b', marginTop:4, fontWeight:600 }}>⚡ Requires attention</div>}
        </div>
        <div className="card" style={{ padding:'1.2rem', borderTop:'3px solid #0d9488' }}>
          <div style={{ fontSize:28, fontWeight:900, color:'var(--text-1)' }}>{s.today.completed}</div>
          <div style={{ fontSize:11, fontWeight:700, color:'var(--text-2)', marginTop:4 }}>TODAY'S INSPECTIONS</div>
          <div style={{ display:'flex', gap:6, marginTop:6 }}>
            {s.today.passed > 0 && <span style={{ fontSize:9, fontWeight:700, color:'#10b981', background:'rgba(16,185,129,.15)', padding:'1px 6px', borderRadius:8 }}>✓ {s.today.passed}</span>}
            {s.today.rejected > 0 && <span style={{ fontSize:9, fontWeight:700, color:'#f43f5e', background:'rgba(244,63,94,.15)', padding:'1px 6px', borderRadius:8 }}>✗ {s.today.rejected}</span>}
            {s.today.partial > 0 && <span style={{ fontSize:9, fontWeight:700, color:'#f59e0b', background:'rgba(245,158,11,.15)', padding:'1px 6px', borderRadius:8 }}>◐ {s.today.partial}</span>}
          </div>
        </div>
        <div className="card" style={{ padding:'1.2rem', borderTop:'3px solid #6366f1' }}>
          <div style={{ fontSize:28, fontWeight:900, color: s.month.passRate >= 80 ? '#10b981' : s.month.passRate >= 60 ? '#f59e0b' : '#f43f5e' }}>
            {s.month.passRate}%
          </div>
          <div style={{ fontSize:11, fontWeight:700, color:'var(--text-2)', marginTop:4 }}>MONTHLY PASS RATE</div>
          <MiniBar value={s.month.passed} max={s.month.total} color={s.month.passRate >= 80 ? '#10b981' : '#f59e0b'} />
        </div>
        <div className="card" style={{ padding:'1.2rem', borderTop:'3px solid #8b5cf6' }}>
          <div style={{ fontSize:28, fontWeight:900, color:'var(--text-1)' }}>{s.allTime.total}</div>
          <div style={{ fontSize:11, fontWeight:700, color:'var(--text-2)', marginTop:4 }}>TOTAL INSPECTIONS</div>
          <div style={{ fontSize:10, color:'var(--text-2)', marginTop:4 }}>This week: {s.week.total}</div>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div style={{ display:'grid', gridTemplateColumns: pending.length > 0 ? '1.6fr 1fr' : '1fr', gap:'1.2rem' }}>
        {/* Left: Pending Queue */}
        <div className="card" style={{ padding:0, overflow:'hidden' }}>
          <div style={{ padding:'1.2rem 1.5rem', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <h2 style={{ fontSize:'1rem', fontWeight:700, color:'var(--text-1)', margin:0 }}>
              📥 Pending Inspection Queue
            </h2>
            <span style={{ fontSize:11, fontWeight:700, color:'#f43f5e', background:'rgba(244,63,94,.15)', padding:'3px 10px', borderRadius:12 }}>
              {pending.length} awaiting
            </span>
          </div>
          {pending.length === 0 ? (
            <div style={{ padding:'3rem', textAlign:'center' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>✅</div>
              <div style={{ fontSize:14, fontWeight:700, color:'#10b981' }}>All caught up!</div>
              <div style={{ fontSize:12, color:'var(--text-2)', marginTop:4 }}>No deliveries awaiting inspection</div>
            </div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr>
                  {['GRN', 'Supplier', 'Origin', 'Quantity', 'Age', ''].map(h => <th key={h} style={th}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {pending.map((g: any) => {
                  const origin = g.coffee_origins || g.purchase_orders?.purchase_requests?.coffee_origins;
                  return (
                    <tr key={g.id} style={{ cursor:'pointer' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(13,148,136,0.06)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                      <td style={{ ...td, color:'#0d9488', fontWeight:700, fontSize:'0.75rem' }}>{g.grnNo}</td>
                      <td style={{ ...td, fontWeight:600, color:'var(--text-1)' }}>{g.suppliers?.name || '—'}</td>
                      <td style={{ ...td, fontSize:'0.8rem' }}>{origin?.name || <span style={{ color:'#f43f5e', fontSize:11 }}>⚠️ Missing Origin</span>}</td>
                      <td style={{ ...td, color:'#f59e0b', fontWeight:700 }}>{g.netWeightKg?.toLocaleString()} kg</td>
                      <td style={td}><AgeBadge date={g.createdAt} /></td>
                      <td style={td}>
                        <button onClick={() => openInspection(g)}
                          style={{ padding:'5px 12px', fontSize:11, fontWeight:700, borderRadius:6, border:'none', background:'linear-gradient(135deg,#0d9488,#059669)', color:'#fff', cursor:'pointer', whiteSpace:'nowrap' }}>
                          Start Inspection
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Right: Recent + Grade Distribution */}
        <div style={{ display:'flex', flexDirection:'column', gap:'1.2rem' }}>
          {/* Recent Activity */}
          <div className="card" style={{ padding:'1.2rem' }}>
            <h3 style={{ fontSize:'0.9rem', fontWeight:700, color:'var(--text-1)', margin:'0 0 1rem' }}>📋 Recent Inspections</h3>
            {s.recentInspections.length === 0 ? (
              <div style={{ textAlign:'center', color:'var(--text-2)', fontSize:12, padding:'1rem 0' }}>No inspections yet</div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {s.recentInspections.slice(0, 6).map((insp: any) => (
                  <div key={insp.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'6px 10px', borderRadius:8, background:'rgba(255,255,255,0.02)' }}>
                    <span style={{ fontSize:16 }}>
                      {insp.result === 'PASSED' ? '✅' : insp.result === 'REJECTED' ? '❌' : insp.result === 'PARTIAL' ? '⚠️' : '⏳'}
                    </span>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:12, fontWeight:600, color:'var(--text-1)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                        {insp.receiving_records?.suppliers?.name || 'Unknown'}
                      </div>
                      <div style={{ fontSize:10, color:'var(--text-2)' }}>
                        {insp.inspectionNo} · {insp.coffee_origins?.name || ''}
                      </div>
                    </div>
                    <Badge status={insp.result || 'PENDING'} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grade Distribution */}
          <div className="card" style={{ padding:'1.2rem' }}>
            <h3 style={{ fontSize:'0.9rem', fontWeight:700, color:'var(--text-1)', margin:'0 0 1rem' }}>📊 Grade Distribution</h3>
            {s.gradeDistribution.length === 0 ? (
              <div style={{ textAlign:'center', color:'var(--text-2)', fontSize:12, padding:'1rem 0' }}>No grading data yet</div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {s.gradeDistribution.map((g: any) => {
                  const maxCount = Math.max(...s.gradeDistribution.map((x: any) => x.count), 1);
                  const colors: Record<string,string> = { SPECIALTY:'#8b5cf6', PREMIUM:'#6366f1', GRADE_1:'#10b981', GRADE_2:'#f59e0b', GRADE_3:'#f43f5e' };
                  return (
                    <div key={g.grade} style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <span style={{ fontSize:11, fontWeight:700, color:'var(--text-1)', minWidth:70 }}>{g.grade?.replace(/_/g,' ')}</span>
                      <div style={{ flex:1 }}>
                        <MiniBar value={g.count} max={maxCount} color={colors[g.grade] || '#6366f1'} />
                      </div>
                      <span style={{ fontSize:11, fontWeight:700, color:'var(--text-1)', minWidth:20, textAlign:'right' }}>{g.count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Week Summary */}
          <div className="card" style={{ padding:'1.2rem' }}>
            <h3 style={{ fontSize:'0.9rem', fontWeight:700, color:'var(--text-1)', margin:'0 0 0.8rem' }}>📅 This Week</h3>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8 }}>
              <div style={{ textAlign:'center', padding:8, borderRadius:8, background:'rgba(16,185,129,.08)' }}>
                <div style={{ fontSize:20, fontWeight:900, color:'#10b981' }}>{s.week.passed}</div>
                <div style={{ fontSize:9, fontWeight:700, color:'#10b981' }}>PASSED</div>
              </div>
              <div style={{ textAlign:'center', padding:8, borderRadius:8, background:'rgba(244,63,94,.08)' }}>
                <div style={{ fontSize:20, fontWeight:900, color:'#f43f5e' }}>{s.week.rejected}</div>
                <div style={{ fontSize:9, fontWeight:700, color:'#f43f5e' }}>REJECTED</div>
              </div>
              <div style={{ textAlign:'center', padding:8, borderRadius:8, background:'rgba(245,158,11,.08)' }}>
                <div style={{ fontSize:20, fontWeight:900, color:'#f59e0b' }}>{s.week.partial}</div>
                <div style={{ fontSize:9, fontWeight:700, color:'#f59e0b' }}>PARTIAL</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════ INSPECTION MODAL ═══════ */}
      <Modal open={inspOpen} onClose={() => setInspOpen(false)} title={`Quality Inspection — ${inspecting?.grnNo || ''}`} icon="🔬" width={680}>
        {inspecting && (
          <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
            {/* Step indicators */}
            <div style={{ display:'flex', gap:4, marginBottom:4 }}>
              {['Delivery Info', 'Physical Inspection', 'Decision'].map((label, i) => (
                <button key={i} onClick={() => setInspStep(i)}
                  style={{ flex:1, padding:'8px 4px', fontSize:11, fontWeight:700, border:'none', borderRadius:6,
                    background: inspStep === i ? 'rgba(13,148,136,.2)' : 'rgba(255,255,255,.04)',
                    color: inspStep === i ? '#0d9488' : 'var(--text-2)', cursor:'pointer',
                    borderBottom: inspStep === i ? '2px solid #0d9488' : '2px solid transparent' }}>
                  {i + 1}. {label}
                </button>
              ))}
            </div>

            {/* Step 0: Delivery Summary */}
            {inspStep === 0 && (() => {
              const origin = inspecting.coffee_origins || inspecting.purchase_orders?.purchase_requests?.coffee_origins;
              const originId = inspecting.originId || inspecting.coffee_origins?.id || inspecting.purchase_orders?.purchase_requests?.coffee_origins?.id;
              const hasOrigin = Boolean(originId);

              return (
                <div style={{ display:'flex', flexDirection:'column', gap:'0.8rem' }}>
                  {!hasOrigin && (
                    <div style={{ padding:'12px 16px', background:'rgba(244,63,94,.12)', borderRadius:10, border:'1px solid rgba(244,63,94,.3)', color:'#f43f5e', fontSize:13 }}>
                      <strong>⚠️ Missing Authoritative Coffee Origin</strong>
                      <div style={{ fontSize:12, marginTop:4, color:'var(--text-1)' }}>
                        This receiving record has no linked coffee origin in the database. Inspections cannot be conducted without an authoritative origin record. Please contact the Storekeeper or Procurement to resolve the PO reference.
                      </div>
                    </div>
                  )}

                  <div style={{ padding:'1rem', background:'rgba(13,148,136,.06)', borderRadius:10, border:'1px solid rgba(13,148,136,.2)' }}>
                    <div style={{ fontSize:12, fontWeight:700, color:'#0d9488', marginBottom:8, display:'flex', justifyContent:'space-between' }}>
                      <span>📥 Authoritative Delivery & Source Records</span>
                      <span style={{ fontSize:10, color:'var(--text-muted)' }}>🔒 Immutable Data</span>
                    </div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.6rem', fontSize:'0.82rem' }}>
                      <div><span style={{ color:'var(--text-2)' }}>GRN Reference:</span> <span style={{ fontWeight:700, color:'var(--text-1)' }}>{inspecting.grnNo}</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Received Date:</span> <span style={{ fontWeight:600 }}>{new Date(inspecting.createdAt).toLocaleDateString()}</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Supplier:</span> <span style={{ fontWeight:700, color:'var(--text-1)' }}>{inspecting.suppliers?.name || '—'}</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Purchase Order:</span> <span style={{ fontWeight:600, color:'#6366f1' }}>{inspecting.purchase_orders?.orderNo || 'Direct / None'}</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Coffee Origin:</span> <span style={{ fontWeight:700, color: hasOrigin ? '#f59e0b' : '#f43f5e' }}>{origin?.name || 'Missing Origin'} {origin?.code ? `(${origin.code})` : ''}</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Origin Region:</span> <span style={{ fontWeight:600 }}>{origin?.region || '—'}</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Bags Weighed:</span> <span style={{ fontWeight:700 }}>{inspecting.numberOfBags} bags</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Physical Net Weight:</span> <span style={{ fontWeight:700, color:'#10b981' }}>{inspecting.netWeightKg?.toLocaleString()} kg</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Dock Moisture:</span> <span style={{ fontWeight:600 }}>{inspecting.moisturePercent}%</span></div>
                      <div><span style={{ color:'var(--text-2)' }}>Truck / Driver:</span> <span style={{ fontWeight:600 }}>{inspecting.truckNo || '—'} {inspecting.driverName ? `(${inspecting.driverName})` : ''}</span></div>
                    </div>
                    {inspecting.purchase_orders?.purchase_requests?.qualityRequirements && (
                      <div style={{ marginTop:10, padding:'8px 10px', background:'rgba(99,102,241,.08)', borderRadius:6, fontSize:12 }}>
                        <span style={{ fontWeight:700, color:'#6366f1' }}>PO Quality Requirements: </span>
                        <span style={{ color:'var(--text-1)' }}>{inspecting.purchase_orders.purchase_requests.qualityRequirements}</span>
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={() => setInspStep(1)} 
                    disabled={!hasOrigin}
                    style={{ padding:'10px', borderRadius:8, border:'none', background: hasOrigin ? 'linear-gradient(135deg,#0d9488,#059669)' : 'rgba(255,255,255,.1)', color:'#fff', fontWeight:700, fontSize:13, cursor: hasOrigin ? 'pointer' : 'not-allowed', opacity: hasOrigin ? 1 : 0.5 }}>
                    Begin Physical Inspection →
                  </button>
                </div>
              );
            })()}

            {/* Step 1: Physical Inspection */}
            {inspStep === 1 && (
              <div style={{ display:'flex', flexDirection:'column', gap:'0.6rem' }}>
                <div className="modal-row">
                  <div className="modal-field">
                    <label className="modal-label">Sample Weight (g)</label>
                    <input className="modal-input" type="number" value={inspForm.sampleWeightGrams} onChange={e => fi('sampleWeightGrams', e.target.value)} />
                  </div>
                  <div className="modal-field">
                    <label className="modal-label">Inspection Duration (min)</label>
                    <input className="modal-input" type="number" value={inspForm.inspectionDuration} onChange={e => fi('inspectionDuration', e.target.value)} />
                  </div>
                </div>

                {/* Moisture */}
                <div className="modal-field">
                  <label className="modal-label">Moisture Content (%)</label>
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    <input className="modal-input" type="number" step="0.1" min="0" max="30" value={inspForm.moisturePercent} onChange={e => fi('moisturePercent', Number(e.target.value))} style={{ maxWidth:120 }} />
                    <span style={{ fontSize:12, fontWeight:700, color: inspForm.moisturePercent <= 12 ? '#10b981' : inspForm.moisturePercent <= 13 ? '#f59e0b' : '#f43f5e',
                      background: (inspForm.moisturePercent <= 12 ? 'rgba(16,185,129,.12)' : inspForm.moisturePercent <= 13 ? 'rgba(245,158,11,.12)' : 'rgba(244,63,94,.12)'),
                      padding:'3px 10px', borderRadius:12 }}>
                      {inspForm.moisturePercent <= 12 ? '✓ Good' : inspForm.moisturePercent <= 13 ? '⚠ Borderline' : '✗ Too High'}
                    </span>
                  </div>
                </div>

                {/* Defects */}
                <div className="modal-row">
                  <div className="modal-field">
                    <label className="modal-label">Primary Defects (Cat. 1 — severe)</label>
                    <input className="modal-input" type="number" min="0" value={inspForm.primaryDefects} onChange={e => fi('primaryDefects', Number(e.target.value))} />
                    <div style={{ fontSize:10, color:'var(--text-2)', marginTop:2 }}>Black beans, sour, fungus, foreign</div>
                  </div>
                  <div className="modal-field">
                    <label className="modal-label">Secondary Defects (Cat. 2 — minor)</label>
                    <input className="modal-input" type="number" min="0" value={inspForm.secondaryDefects} onChange={e => fi('secondaryDefects', Number(e.target.value))} />
                    <div style={{ fontSize:10, color:'var(--text-2)', marginTop:2 }}>Broken, chipped, shell, immature</div>
                  </div>
                </div>

                {/* Ratings */}
                <div className="modal-row">
                  <div className="modal-field">
                    <label className="modal-label">Color Rating (1-5)</label>
                    <div style={{ display:'flex', gap:4 }}>
                      {[1,2,3,4,5].map(n => (
                        <button key={n} onClick={() => fi('colorRating', n)}
                          style={{ width:36, height:36, borderRadius:8, border: inspForm.colorRating === n ? '2px solid #0d9488' : '1px solid var(--border)',
                            background: inspForm.colorRating === n ? 'rgba(13,148,136,.15)' : 'rgba(255,255,255,.04)',
                            color: inspForm.colorRating === n ? '#0d9488' : 'var(--text-2)', fontWeight:700, fontSize:14, cursor:'pointer' }}>
                          {n}
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize:10, color:'var(--text-2)', marginTop:2 }}>{['','Poor','Below avg','Average','Good','Excellent'][inspForm.colorRating]}</div>
                  </div>
                  <div className="modal-field">
                    <label className="modal-label">Smell Rating (1-5)</label>
                    <div style={{ display:'flex', gap:4 }}>
                      {[1,2,3,4,5].map(n => (
                        <button key={n} onClick={() => fi('smellRating', n)}
                          style={{ width:36, height:36, borderRadius:8, border: inspForm.smellRating === n ? '2px solid #0d9488' : '1px solid var(--border)',
                            background: inspForm.smellRating === n ? 'rgba(13,148,136,.15)' : 'rgba(255,255,255,.04)',
                            color: inspForm.smellRating === n ? '#0d9488' : 'var(--text-2)', fontWeight:700, fontSize:14, cursor:'pointer' }}>
                          {n}
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize:10, color:'var(--text-2)', marginTop:2 }}>{['','Off/Moldy','Flat','Neutral','Pleasant','Exceptional'][inspForm.smellRating]}</div>
                  </div>
                </div>

                {/* Foreign matter */}
                <div className="modal-field">
                  <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer' }}>
                    <input type="checkbox" checked={inspForm.foreignMatter} onChange={e => fi('foreignMatter', e.target.checked)} />
                    <span className="modal-label" style={{ margin:0 }}>Foreign Matter Detected</span>
                  </label>
                </div>

                {/* Notes */}
                <div className="modal-field">
                  <label className="modal-label">Inspection Notes</label>
                  <textarea className="modal-input" rows={2} value={inspForm.notes} onChange={e => fi('notes', e.target.value)} placeholder="Observations, remarks..." style={{ resize:'vertical' }} />
                </div>

                {/* Grade Preview */}
                <div style={{ padding:'10px 14px', background:'rgba(99,102,241,.08)', borderRadius:8, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div>
                    <span style={{ fontSize:11, fontWeight:700, color:'var(--text-2)' }}>GRADE PREVIEW: </span>
                    <span style={{ fontSize:14, fontWeight:800, color:'#6366f1' }}>{previewGrade}</span>
                  </div>
                  <div style={{ fontSize:11, color:'var(--text-2)' }}>Score: <span style={{ fontWeight:700, color:'var(--text-1)' }}>{previewScore.toFixed(0)}</span>/100</div>
                </div>

                <div style={{ display:'flex', gap:8 }}>
                  <button onClick={() => setInspStep(0)} style={{ flex:1, padding:'10px', borderRadius:8, border:'1px solid var(--border)', background:'transparent', color:'var(--text-2)', fontWeight:700, fontSize:13, cursor:'pointer' }}>← Back</button>
                  <button onClick={() => setInspStep(2)} style={{ flex:2, padding:'10px', borderRadius:8, border:'none', background:'linear-gradient(135deg,#0d9488,#059669)', color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer' }}>Proceed to Decision →</button>
                </div>
              </div>
            )}

            {/* Step 2: Decision */}
            {inspStep === 2 && (
              <div style={{ display:'flex', flexDirection:'column', gap:'0.8rem' }}>
                <div style={{ padding:'12px', background:'rgba(255,255,255,.03)', borderRadius:8, border:'1px solid var(--border)' }}>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8, fontSize:'0.8rem', textAlign:'center' }}>
                    <div><div style={{ color:'var(--text-2)', fontSize:10 }}>Quantity</div><div style={{ fontWeight:700, color:'var(--text-1)' }}>{inspecting.netWeightKg?.toLocaleString()} kg</div></div>
                    <div><div style={{ color:'var(--text-2)', fontSize:10 }}>Grade</div><div style={{ fontWeight:700, color:'#6366f1' }}>{previewGrade}</div></div>
                    <div><div style={{ color:'var(--text-2)', fontSize:10 }}>Score</div><div style={{ fontWeight:700, color:'var(--text-1)' }}>{previewScore.toFixed(0)}/100</div></div>
                  </div>
                </div>

                {/* Decision buttons */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8 }}>
                  <button onClick={() => setDecision('PASS')}
                    style={{ padding:'14px 8px', borderRadius:10, border: decision === 'PASS' ? '2px solid #10b981' : '1px solid var(--border)',
                      background: decision === 'PASS' ? 'rgba(16,185,129,.12)' : 'rgba(255,255,255,.03)',
                      cursor:'pointer', textAlign:'center' }}>
                    <div style={{ fontSize:24 }}>✅</div>
                    <div style={{ fontSize:12, fontWeight:700, color: decision === 'PASS' ? '#10b981' : 'var(--text-1)', marginTop:4 }}>Approve</div>
                    <div style={{ fontSize:10, color:'var(--text-2)' }}>Full quantity</div>
                  </button>
                  <button onClick={() => setDecision('PARTIAL')}
                    style={{ padding:'14px 8px', borderRadius:10, border: decision === 'PARTIAL' ? '2px solid #f59e0b' : '1px solid var(--border)',
                      background: decision === 'PARTIAL' ? 'rgba(245,158,11,.12)' : 'rgba(255,255,255,.03)',
                      cursor:'pointer', textAlign:'center' }}>
                    <div style={{ fontSize:24 }}>⚠️</div>
                    <div style={{ fontSize:12, fontWeight:700, color: decision === 'PARTIAL' ? '#f59e0b' : 'var(--text-1)', marginTop:4 }}>Partial</div>
                    <div style={{ fontSize:10, color:'var(--text-2)' }}>Split quantity</div>
                  </button>
                  <button onClick={() => setDecision('REJECT')}
                    style={{ padding:'14px 8px', borderRadius:10, border: decision === 'REJECT' ? '2px solid #f43f5e' : '1px solid var(--border)',
                      background: decision === 'REJECT' ? 'rgba(244,63,94,.12)' : 'rgba(255,255,255,.03)',
                      cursor:'pointer', textAlign:'center' }}>
                    <div style={{ fontSize:24 }}>❌</div>
                    <div style={{ fontSize:12, fontWeight:700, color: decision === 'REJECT' ? '#f43f5e' : 'var(--text-1)', marginTop:4 }}>Reject</div>
                    <div style={{ fontSize:10, color:'var(--text-2)' }}>Full quantity</div>
                  </button>
                </div>

                {/* Partial acceptance slider */}
                {decision === 'PARTIAL' && (
                  <div style={{ padding:'1rem', background:'rgba(245,158,11,.06)', borderRadius:8, border:'1px solid rgba(245,158,11,.2)' }}>
                    <div className="modal-field" style={{ marginBottom:8 }}>
                      <label className="modal-label">Accepted Quantity (kg)</label>
                      <input className="modal-input" type="number" min={1} max={inspecting.netWeightKg - 1} value={partialQty} onChange={e => setPartialQty(Number(e.target.value))} />
                    </div>
                    <input type="range" min={1} max={inspecting.netWeightKg - 1} value={partialQty} onChange={e => setPartialQty(Number(e.target.value))}
                      style={{ width:'100%', accentColor:'#f59e0b' }} />
                    <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, marginTop:4 }}>
                      <span style={{ color:'#10b981', fontWeight:700 }}>✓ Accept: {partialQty.toLocaleString()} kg</span>
                      <span style={{ color:'#f43f5e', fontWeight:700 }}>✗ Reject: {(inspecting.netWeightKg - partialQty).toLocaleString()} kg</span>
                    </div>
                  </div>
                )}

                {/* Rejection reason */}
                {(decision === 'REJECT' || decision === 'PARTIAL') && (
                  <div className="modal-field">
                    <label className="modal-label">{decision === 'REJECT' ? 'Rejection Reason *' : 'Reason for Partial Rejection'}</label>
                    <textarea className="modal-input" rows={2} value={rejectReason} onChange={e => setRejectReason(e.target.value)}
                      placeholder={decision === 'REJECT' ? 'Why is this coffee being rejected?' : 'What was wrong with the rejected portion?'}
                      required={decision === 'REJECT'} style={{ resize:'vertical' }} />
                  </div>
                )}

                <div style={{ display:'flex', gap:8 }}>
                  <button onClick={() => setInspStep(1)} style={{ flex:1, padding:'10px', borderRadius:8, border:'1px solid var(--border)', background:'transparent', color:'var(--text-2)', fontWeight:700, fontSize:13, cursor:'pointer' }}>← Back</button>
                  <button onClick={submitInspection} disabled={!decision || inspSaving || (decision === 'REJECT' && !rejectReason)}
                    style={{ flex:2, padding:'10px', borderRadius:8, border:'none', opacity: (!decision || inspSaving) ? 0.5 : 1,
                      background: decision === 'PASS' ? 'linear-gradient(135deg,#10b981,#059669)' : decision === 'REJECT' ? 'linear-gradient(135deg,#f43f5e,#e11d48)' : 'linear-gradient(135deg,#f59e0b,#d97706)',
                      color:'#fff', fontWeight:800, fontSize:13, cursor: (!decision || inspSaving) ? 'wait' : 'pointer' }}>
                    {inspSaving ? 'Submitting...' : decision === 'PASS' ? '✅ Confirm Approval' : decision === 'REJECT' ? '❌ Confirm Rejection' : '⚠️ Confirm Partial Accept'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
