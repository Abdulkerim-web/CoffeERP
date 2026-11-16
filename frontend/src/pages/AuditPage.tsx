import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)', verticalAlign:'top' as const };

const actionConfig: Record<string,{color:string;bg:string;icon:string}> = {
  CREATE:  { color:'#10b981', bg:'rgba(16,185,129,.12)', icon:'➕' },
  UPDATE:  { color:'#06b6d4', bg:'rgba(6,182,212,.12)',  icon:'✏️' },
  DELETE:  { color:'#ef4444', bg:'rgba(239,68,68,.12)',  icon:'🗑️' },
  LOGIN:   { color:'#8b5cf6', bg:'rgba(139,92,246,.12)', icon:'🔐' },
  LOGOUT:  { color:'#6366f1', bg:'rgba(99,102,241,.12)', icon:'🚪' },
  APPROVE: { color:'#10b981', bg:'rgba(16,185,129,.12)', icon:'✅' },
  REJECT:  { color:'#f43f5e', bg:'rgba(244,63,94,.12)',  icon:'❌' },
  EXPORT:  { color:'#f59e0b', bg:'rgba(245,158,11,.12)', icon:'📤' },
  VIEW:    { color:'var(--text-muted)', bg:'rgba(255,255,255,.05)', icon:'👁️' },
};

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff/60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m/60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h/24)}d ago · ${new Date(d).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}`;
}

export default function AuditPage() {
  const [data, setData]       = useState<any[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoad]    = useState(true);
  const [page, setPage]       = useState(1);
  const [search, setSearch]   = useState('');
  const [action, setAction]   = useState('');
  const [expanded, setExpanded] = useState<string|null>(null);
  const limit = 20;

  const load = useCallback(async (p = 1, s = search, a = action) => {
    setLoad(true);
    try {
      const params: any = { page: p, limit };
      if (s) params.search = s;
      if (a) params.action = a;
      const r = await api.get('/audit', { params });
      const d = r.data?.data;
      if (d?.data) { setData(d.data); setTotal(d.total ?? 0); }
      else if (Array.isArray(d)) { setData(d); setTotal(d.length); }
      else { setData([]); setTotal(0); }
    } catch { setData([]); setTotal(0); }
    finally { setLoad(false); }
  }, [search, action]);

  useEffect(() => { load(1); setPage(1); }, [search, action]);

  const totalPages = Math.ceil(total / limit);

  const today = data.filter((a:any) => new Date(a.createdAt).toDateString() === new Date().toDateString()).length;
  const uniqueUsers = new Set(data.map((a:any) => a.userId).filter(Boolean)).size;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>📝 Audit Trail</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{total.toLocaleString()} total events · complete activity history</p>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:12 }}>
        {[['Total Events',total,'📋','#6366f1'],['Today',today,'📅','#10b981'],['This Page',data.length,'📄','#f59e0b'],['Unique Users',uniqueUsers,'👤','#8b5cf6']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', textAlign:'center', borderTop:`3px solid ${c}` }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:22, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
        <div style={{ flex:1, minWidth:200, position:'relative' }}>
          <span style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', fontSize:14 }}>🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by entity, user, reference..."
            style={{ width:'100%', padding:'8px 12px 8px 36px', background:'rgba(255,255,255,.05)', border:'1px solid rgba(255,255,255,.1)', borderRadius:8, color:'var(--text-primary)', fontSize:13, outline:'none', boxSizing:'border-box' }}/>
        </div>
        <select value={action} onChange={e => setAction(e.target.value)}
          style={{ padding:'8px 14px', background:'rgba(255,255,255,.05)', border:'1px solid rgba(255,255,255,.1)', borderRadius:8, color:'var(--text-primary)', fontSize:13, cursor:'pointer', outline:'none' }}>
          <option value="">All Actions</option>
          {['CREATE','UPDATE','DELETE','LOGIN','LOGOUT','APPROVE','REJECT','EXPORT','VIEW'].map(a => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading audit logs...</div> :
           data.length === 0 ? (
            <div style={{ padding:'4rem', textAlign:'center' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>📝</div>
              <div style={{ fontWeight:700, color:'var(--text-primary)' }}>No audit logs found</div>
              <div style={{ fontSize:13, color:'var(--text-muted)', marginTop:4 }}>Try adjusting your search or filters</div>
            </div>
           ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Time','User','Action','Entity','Reference','IP Address','Details'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {data.map((log:any) => {
                  const cfg = actionConfig[log.action] || actionConfig['VIEW'];
                  const isExpanded = expanded === log.id;
                  return [
                    <tr key={log.id}
                      onClick={() => setExpanded(isExpanded ? null : log.id)}
                      style={{ cursor:'pointer', background: isExpanded ? 'rgba(99,102,241,0.08)' : 'transparent' }}
                      onMouseEnter={e => { if(!isExpanded)(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'; }}
                      onMouseLeave={e => { if(!isExpanded)(e.currentTarget as HTMLElement).style.background='transparent'; }}>
                      <td style={{...td, fontSize:'0.78rem', whiteSpace:'nowrap'}}>
                        <div style={{ color:'var(--text-primary)', fontWeight:600 }}>{timeAgo(log.createdAt)}</div>
                        <div style={{ color:'var(--text-muted)', fontSize:10 }}>{new Date(log.createdAt).toLocaleDateString()}</div>
                      </td>
                      <td style={td}>
                        {log.user ? (
                          <div>
                            <div style={{ fontWeight:700, color:'var(--text-primary)', fontSize:12 }}>{log.user.name}</div>
                            <div style={{ fontSize:10, color:'var(--text-muted)' }}>{log.user.role?.replace(/_/g,' ')}</div>
                          </div>
                        ) : <span style={{ color:'var(--text-muted)', fontSize:11 }}>System</span>}
                      </td>
                      <td style={td}>
                        <span style={{ padding:'3px 8px', borderRadius:6, background:cfg.bg, color:cfg.color, fontSize:10, fontWeight:800, display:'inline-flex', alignItems:'center', gap:4, whiteSpace:'nowrap' }}>
                          {cfg.icon} {log.action}
                        </span>
                      </td>
                      <td style={{...td, fontSize:11, color:'#a5b4fc', fontWeight:600}}>{log.entityType?.replace(/_/g,' ')}</td>
                      <td style={{...td, fontSize:11, color:'var(--text-primary)', fontWeight:700}}>{log.entityNo || log.entityId?.slice(0,12) || '—'}</td>
                      <td style={{...td, fontSize:10, color:'var(--text-muted)', fontFamily:'monospace'}}>{log.ipAddress || '—'}</td>
                      <td style={{...td, fontSize:11, color:'var(--text-muted)', cursor:'pointer'}}>
                        {(log.oldValues || log.newValues) ? <span style={{ color:'#6366f1' }}>{isExpanded?'▲ Hide':'▼ Show'} diff</span> : '—'}
                      </td>
                    </tr>,
                    isExpanded && (log.oldValues || log.newValues) && (
                      <tr key={`${log.id}-expand`} style={{ background:'rgba(99,102,241,0.05)' }}>
                        <td colSpan={7} style={{ padding:'12px 16px' }}>
                          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                            {log.oldValues && (
                              <div>
                                <div style={{ fontSize:10, fontWeight:800, color:'#ef4444', marginBottom:6, letterSpacing:'0.08em' }}>BEFORE</div>
                                <pre style={{ margin:0, padding:'10px', background:'rgba(239,68,68,0.08)', borderRadius:8, fontSize:10, color:'#fca5a5', overflow:'auto', maxHeight:160, border:'1px solid rgba(239,68,68,0.2)' }}>
                                  {JSON.stringify(log.oldValues, null, 2)}
                                </pre>
                              </div>
                            )}
                            {log.newValues && (
                              <div>
                                <div style={{ fontSize:10, fontWeight:800, color:'#10b981', marginBottom:6, letterSpacing:'0.08em' }}>AFTER</div>
                                <pre style={{ margin:0, padding:'10px', background:'rgba(16,185,129,0.08)', borderRadius:8, fontSize:10, color:'#6ee7b7', overflow:'auto', maxHeight:160, border:'1px solid rgba(16,185,129,0.2)' }}>
                                  {JSON.stringify(log.newValues, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  ].filter(Boolean);
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8 }}>
          <button onClick={() => { const p = Math.max(1, page-1); setPage(p); load(p); }} disabled={page <= 1}
            style={{ padding:'6px 16px', borderRadius:8, border:'1px solid rgba(255,255,255,.1)', background:'rgba(255,255,255,.04)', color:'var(--text-secondary)', cursor:page<=1?'default':'pointer', opacity:page<=1?0.4:1, fontSize:13 }}>← Prev</button>
          {Array.from({length:Math.min(5,totalPages)},(_,i)=>{
            const p = Math.max(1,Math.min(page-2,totalPages-4))+i;
            return (
              <button key={p} onClick={()=>{ setPage(p); load(p); }}
                style={{ padding:'6px 12px', borderRadius:8, border:'1px solid', fontSize:13, fontWeight:700, cursor:'pointer',
                  borderColor: p===page ? '#6366f1' : 'rgba(255,255,255,.1)',
                  background: p===page ? 'rgba(99,102,241,.2)' : 'rgba(255,255,255,.04)',
                  color: p===page ? '#a5b4fc' : 'var(--text-secondary)' }}>
                {p}
              </button>
            );
          })}
          <button onClick={() => { const p = Math.min(totalPages, page+1); setPage(p); load(p); }} disabled={page >= totalPages}
            style={{ padding:'6px 16px', borderRadius:8, border:'1px solid rgba(255,255,255,.1)', background:'rgba(255,255,255,.04)', color:'var(--text-secondary)', cursor:page>=totalPages?'default':'pointer', opacity:page>=totalPages?0.4:1, fontSize:13 }}>Next →</button>
          <span style={{ fontSize:12, color:'var(--text-muted)', marginLeft:8 }}>Page {page} of {totalPages} ({total} total)</span>
        </div>
      )}
    </div>
  );
}
