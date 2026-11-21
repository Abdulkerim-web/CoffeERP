import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { Badge } from '../components/Modal';

const th: React.CSSProperties = { padding:'0.7rem 1rem', textAlign:'left', fontSize:'0.7rem', fontWeight:700, color:'var(--text-2)', textTransform:'uppercase', letterSpacing:'0.08em', borderBottom:'1px solid var(--border)', whiteSpace:'nowrap' };
const td: React.CSSProperties = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-2)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function QCInspectionsPage() {
  const [inspections, setInspections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [detail, setDetail] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => { load(); }, [filter]);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/quality/my-inspections', { params: { limit: 100, result: filter } });
      const d = res.data?.data;
      setInspections(Array.isArray(d) ? d : (d?.data || []));
    } catch { setInspections([]); }
    finally { setLoading(false); }
  }

  function openDetail(insp: any) {
    setDetail(insp);
    setDetailOpen(true);
  }

  const filters = [
    { key: 'ALL', label: 'All', icon: '📋' },
    { key: 'PASSED', label: 'Passed', icon: '✅' },
    { key: 'REJECTED', label: 'Rejected', icon: '❌' },
    { key: 'PARTIAL', label: 'Partial', icon: '⚠️' },
    { key: 'PENDING', label: 'Pending', icon: '⏳' },
  ];

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-1)', margin:0, display:'flex', alignItems:'center', gap:10 }}>
          <span style={{ fontSize:28 }}>📋</span> My Inspections
        </h1>
        <p style={{ color:'var(--text-2)', fontSize:'0.85rem', margin:'4px 0 0' }}>
          Your quality inspection history and accountability records
        </p>
      </div>

      {/* Filter tabs */}
      <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
        {filters.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            style={{ padding:'7px 14px', fontSize:12, fontWeight:700, borderRadius:8, border:'none', cursor:'pointer',
              background: filter === f.key ? 'rgba(13,148,136,.2)' : 'rgba(255,255,255,.04)',
              color: filter === f.key ? '#0d9488' : 'var(--text-2)',
              borderBottom: filter === f.key ? '2px solid #0d9488' : '2px solid transparent' }}>
            {f.icon} {f.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        {loading ? (
          <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-2)' }}>Loading inspections...</div>
        ) : inspections.length === 0 ? (
          <div style={{ padding:'3rem', textAlign:'center' }}>
            <div style={{ fontSize:40, marginBottom:12 }}>📭</div>
            <div style={{ fontSize:14, fontWeight:700, color:'var(--text-2)' }}>No inspections found</div>
            <div style={{ fontSize:12, color:'var(--text-3)', marginTop:4 }}>
              {filter !== 'ALL' ? 'Try a different filter' : 'Start by inspecting pending deliveries from the dashboard'}
            </div>
          </div>
        ) : (
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr>
                  {['Inspection #', 'GRN', 'Supplier', 'Origin', 'Quantity', 'Grade', 'Result', 'Date', ''].map(h => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {inspections.map((insp: any) => (
                  <tr key={insp.id} style={{ cursor:'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(13,148,136,0.04)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => openDetail(insp)}>
                    <td style={{ ...td, color:'#0d9488', fontWeight:700 }}>{insp.inspectionNo}</td>
                    <td style={{ ...td, fontWeight:600, color:'var(--text-1)' }}>{insp.receiving_records?.grnNo || '—'}</td>
                    <td style={td}>{insp.receiving_records?.suppliers?.name || '—'}</td>
                    <td style={{ ...td, color:'#f59e0b', fontWeight:600 }}>{insp.coffee_origins?.name || '—'}</td>
                    <td style={td}>
                      {insp.acceptedQuantityKg != null ? (
                        <span>
                          <span style={{ color:'#10b981', fontWeight:700 }}>{insp.acceptedQuantityKg?.toLocaleString()}</span>
                          {insp.rejectedQuantityKg > 0 && <span style={{ color:'#f43f5e', fontWeight:600 }}> / {insp.rejectedQuantityKg?.toLocaleString()}</span>}
                          <span style={{ color:'var(--text-2)' }}> kg</span>
                        </span>
                      ) : (
                        <span>{insp.receiving_records?.netWeightKg?.toLocaleString() || '—'} kg</span>
                      )}
                    </td>
                    <td style={td}>
                      {insp.grade ? (
                        <span style={{ fontSize:11, fontWeight:700, color:'#6366f1', background:'rgba(99,102,241,.12)', padding:'2px 8px', borderRadius:8 }}>
                          {insp.grade?.replace(/_/g,' ')}
                        </span>
                      ) : '—'}
                    </td>
                    <td style={td}><Badge status={insp.result || 'PENDING'} /></td>
                    <td style={{ ...td, fontSize:'0.75rem' }}>{new Date(insp.inspectedAt || insp.createdAt).toLocaleDateString()}</td>
                    <td style={td}>
                      <span style={{ fontSize:16, opacity:0.4 }}>→</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title={`Inspection Detail — ${detail?.inspectionNo || ''}`} icon="🔬" width={600}>
        {detail && (
          <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
            {/* Result banner */}
            <div style={{ padding:'12px 16px', borderRadius:10,
              background: detail.result === 'PASSED' ? 'rgba(16,185,129,.1)' : detail.result === 'REJECTED' ? 'rgba(244,63,94,.1)' : detail.result === 'PARTIAL' ? 'rgba(245,158,11,.1)' : 'rgba(99,102,241,.1)',
              border: `1px solid ${detail.result === 'PASSED' ? 'rgba(16,185,129,.3)' : detail.result === 'REJECTED' ? 'rgba(244,63,94,.3)' : detail.result === 'PARTIAL' ? 'rgba(245,158,11,.3)' : 'rgba(99,102,241,.3)'}`,
              display:'flex', alignItems:'center', justifyContent:'space-between' }}>
              <div>
                <span style={{ fontSize:18, marginRight:8 }}>{detail.result === 'PASSED' ? '✅' : detail.result === 'REJECTED' ? '❌' : detail.result === 'PARTIAL' ? '⚠️' : '⏳'}</span>
                <span style={{ fontWeight:800, fontSize:14, color:'var(--text-1)' }}>{detail.result || 'PENDING'}</span>
              </div>
              {detail.grade && <span style={{ fontWeight:700, fontSize:13, color:'#6366f1' }}>{detail.grade.replace(/_/g, ' ')}</span>}
            </div>

            {/* Info Grid */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.5rem', fontSize:'0.8rem' }}>
              <div><span style={{ color:'var(--text-2)' }}>Supplier:</span> <span style={{ fontWeight:700, color:'var(--text-1)' }}>{detail.receiving_records?.suppliers?.name || '—'}</span></div>
              <div><span style={{ color:'var(--text-2)' }}>Origin:</span> <span style={{ fontWeight:700, color:'#f59e0b' }}>{detail.coffee_origins?.name || '—'}</span></div>
              <div><span style={{ color:'var(--text-2)' }}>GRN:</span> <span style={{ fontWeight:600, color:'var(--text-1)' }}>{detail.receiving_records?.grnNo || '—'}</span></div>
              <div><span style={{ color:'var(--text-2)' }}>PO:</span> <span style={{ fontWeight:600, color:'#6366f1' }}>{detail.receiving_records?.purchase_orders?.orderNo || '—'}</span></div>
              <div><span style={{ color:'var(--text-2)' }}>Date:</span> <span style={{ fontWeight:600 }}>{new Date(detail.inspectedAt || detail.createdAt).toLocaleString()}</span></div>
              <div><span style={{ color:'var(--text-2)' }}>Score:</span> <span style={{ fontWeight:700, color:'var(--text-1)' }}>{detail.overallScore?.toFixed(0) || '—'}/100</span></div>
            </div>

            {/* Quality Metrics */}
            <div style={{ padding:'12px', background:'rgba(255,255,255,.03)', borderRadius:8, border:'1px solid var(--border)' }}>
              <div style={{ fontSize:11, fontWeight:700, color:'var(--text-2)', marginBottom:8, textTransform:'uppercase' }}>Quality Metrics</div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8, textAlign:'center' }}>
                <div>
                  <div style={{ fontSize:11, color:'var(--text-2)' }}>Moisture</div>
                  <div style={{ fontSize:16, fontWeight:800, color: (detail.moisturePercent || 0) <= 12 ? '#10b981' : '#f59e0b' }}>{detail.moisturePercent}%</div>
                </div>
                <div>
                  <div style={{ fontSize:11, color:'var(--text-2)' }}>Primary Def.</div>
                  <div style={{ fontSize:16, fontWeight:800, color: detail.primaryDefects === 0 ? '#10b981' : '#f43f5e' }}>{detail.primaryDefects}</div>
                </div>
                <div>
                  <div style={{ fontSize:11, color:'var(--text-2)' }}>Secondary Def.</div>
                  <div style={{ fontSize:16, fontWeight:800, color: detail.secondaryDefects <= 2 ? '#10b981' : '#f59e0b' }}>{detail.secondaryDefects}</div>
                </div>
                <div>
                  <div style={{ fontSize:11, color:'var(--text-2)' }}>Color</div>
                  <div style={{ fontSize:16, fontWeight:800, color:'var(--text-1)' }}>{detail.colorRating}/5</div>
                </div>
                <div>
                  <div style={{ fontSize:11, color:'var(--text-2)' }}>Smell</div>
                  <div style={{ fontSize:16, fontWeight:800, color:'var(--text-1)' }}>{detail.smellRating}/5</div>
                </div>
                <div>
                  <div style={{ fontSize:11, color:'var(--text-2)' }}>Foreign Matter</div>
                  <div style={{ fontSize:16, fontWeight:800, color: detail.foreignMatter ? '#f43f5e' : '#10b981' }}>{detail.foreignMatter ? 'Yes' : 'No'}</div>
                </div>
              </div>
            </div>

            {/* Quantities for partial */}
            {detail.result === 'PARTIAL' && (
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                <div style={{ padding:10, borderRadius:8, background:'rgba(16,185,129,.08)', textAlign:'center' }}>
                  <div style={{ fontSize:11, color:'#10b981', fontWeight:700 }}>ACCEPTED</div>
                  <div style={{ fontSize:18, fontWeight:900, color:'#10b981' }}>{detail.acceptedQuantityKg?.toLocaleString()} kg</div>
                </div>
                <div style={{ padding:10, borderRadius:8, background:'rgba(244,63,94,.08)', textAlign:'center' }}>
                  <div style={{ fontSize:11, color:'#f43f5e', fontWeight:700 }}>REJECTED</div>
                  <div style={{ fontSize:18, fontWeight:900, color:'#f43f5e' }}>{detail.rejectedQuantityKg?.toLocaleString()} kg</div>
                </div>
              </div>
            )}

            {/* Notes */}
            {(detail.notes || detail.rejectionReasons) && (
              <div style={{ padding:'10px 14px', background:'rgba(255,255,255,.03)', borderRadius:8, fontSize:13, color:'var(--text-1)', lineHeight:1.5 }}>
                <div style={{ fontSize:11, fontWeight:700, color:'var(--text-2)', marginBottom:4 }}>NOTES</div>
                {detail.notes || detail.rejectionReasons}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
