import { useState, useEffect } from 'react';
import api from '../lib/api';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

const typeConfig: Record<string,{icon:string;color:string;bg:string}> = {
  ORDER:         { icon:'🛒', color:'#6366f1', bg:'rgba(99,102,241,.12)' },
  APPROVAL:      { icon:'👍', color:'#10b981', bg:'rgba(16,185,129,.12)' },
  STOCK_ALERT:   { icon:'📦', color:'#ef4444', bg:'rgba(239,68,68,.12)' },
  PAYMENT:       { icon:'💳', color:'#f59e0b', bg:'rgba(245,158,11,.12)' },
  DELIVERY:      { icon:'🚚', color:'#06b6d4', bg:'rgba(6,182,212,.12)' },
  MAINTENANCE:   { icon:'🔧', color:'#8b5cf6', bg:'rgba(139,92,246,.12)' },
  PAYROLL:       { icon:'💰', color:'#10b981', bg:'rgba(16,185,129,.12)' },
  GENERAL:       { icon:'ℹ️', color:'#64748b', bg:'rgba(100,116,139,.12)' },
  // Legacy types
  ALERT:         { icon:'🚨', color:'#ef4444', bg:'rgba(239,68,68,.12)' },
  INFO:          { icon:'ℹ️', color:'#06b6d4', bg:'rgba(6,182,212,.12)' },
  WARNING:       { icon:'⚠️', color:'#f59e0b', bg:'rgba(245,158,11,.12)' },
  SUCCESS:       { icon:'✅', color:'#10b981', bg:'rgba(16,185,129,.12)' },
  SYSTEM:        { icon:'⚙️', color:'#8b5cf6', bg:'rgba(139,92,246,.12)' },
  HR:            { icon:'👤', color:'#f59e0b', bg:'rgba(245,158,11,.12)' },
};

export default function NotificationsPage() {
  const [data, setData] = useState<any[]>([]);
  const [count, setCount] = useState(0);
  const [countByType, setCountByType] = useState<Record<string, number>>({});
  const [loading, setLoad] = useState(true);
  const [filter, setFilter] = useState<'all'|'unread'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('');

  useEffect(() => { load(); }, [typeFilter]);

  async function load() {
    setLoad(true);
    try {
      const params = typeFilter ? { type: typeFilter } : {};
      const [notifRes, countRes] = await Promise.all([
        api.get('/notifications', { params }),
        api.get('/notifications/count-by-type'),
      ]);
      const list = Array.isArray(notifRes.data?.data) ? notifRes.data.data : (notifRes.data?.data?.data ?? []);
      setData(list);
      setCount(list.filter((n:any) => !n.isRead).length);
      setCountByType(countRes.data?.data || {});
    } catch { setData([]); setCountByType({}); }
    finally { setLoad(false); }
  }

  async function markRead(id: string) {
    try { await api.put(`/notifications/${id}/read`); load(); } catch {}
  }

  async function markAllRead() {
    const params = typeFilter ? { type: typeFilter } : {};
    try { await api.put('/notifications/read-all', {}, { params }); load(); } catch {}
  }

  async function deleteRead() {
    if (!confirm('Delete all read notifications?')) return;
    try { await api.delete('/notifications/read'); load(); } catch {}
  }

  async function deleteAll() {
    if (!confirm('Delete ALL notifications? This cannot be undone.')) return;
    try { await api.delete('/notifications/all'); load(); } catch {}
  }

  const filtered = filter === 'unread' ? data.filter((n:any) => !n.isRead) : data;
  const unread = data.filter((n:any) => !n.isRead).length;

  function timeAgo(d: string) {
    const diff = Date.now() - new Date(d).getTime();
    const m = Math.floor(diff/60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m/60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h/24)}d ago`;
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>
            🔔 Notifications
            {unread > 0 && <span style={{ marginLeft:10, padding:'2px 8px', borderRadius:20, background:'#ef4444', color:'#fff', fontSize:12, fontWeight:700 }}>{unread}</span>}
          </h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>
            {data.length} total · {unread} unread
            {typeFilter && ` · filtered by ${typeFilter}`}
          </p>
        </div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {(['all','unread'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{ padding:'6px 16px', borderRadius:8, border:'1px solid', fontSize:12, fontWeight:700, cursor:'pointer',
                borderColor: filter===f ? '#6366f1' : 'rgba(255,255,255,.1)',
                background: filter===f ? 'rgba(99,102,241,.15)' : 'transparent',
                color: filter===f ? '#a5b4fc' : 'var(--text-muted)' }}>
              {f === 'all' ? `All (${data.length})` : `Unread (${unread})`}
            </button>
          ))}
          {unread > 0 && (
            <button onClick={markAllRead}
              style={{ padding:'6px 16px', borderRadius:8, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', fontSize:12, fontWeight:700, cursor:'pointer' }}>
              ✓ Mark {typeFilter ? 'filtered' : 'all'} read
            </button>
          )}
          {data.length > 0 && (
            <>
              <button onClick={deleteRead}
                style={{ padding:'6px 16px', borderRadius:8, border:'1px solid #f59e0b', background:'rgba(245,158,11,.12)', color:'#f59e0b', fontSize:12, fontWeight:700, cursor:'pointer' }}>
                🗑️ Delete read
              </button>
              <button onClick={deleteAll}
                style={{ padding:'6px 16px', borderRadius:8, border:'1px solid #ef4444', background:'rgba(239,68,68,.12)', color:'#ef4444', fontSize:12, fontWeight:700, cursor:'pointer' }}>
                🗑️ Delete all
              </button>
            </>
          )}
        </div>
      </div>

      {/* Type Filter */}
      <div style={{ display:'flex', flexWrap:'wrap', gap:8, alignItems:'center' }}>
        <span style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginRight:4 }}>Filter by type:</span>
        <button
          onClick={() => setTypeFilter('')}
          style={{
            padding:'6px 12px', borderRadius:20, border:'1px solid', fontSize:11, fontWeight:700, cursor:'pointer',
            borderColor: !typeFilter ? '#6366f1' : 'rgba(255,255,255,.1)',
            background: !typeFilter ? 'rgba(99,102,241,.15)' : 'transparent',
            color: !typeFilter ? '#a5b4fc' : 'var(--text-muted)'
          }}>
          All Types ({Object.values(countByType).reduce((a,b)=>a+b,0)})
        </button>
        {Object.entries(countByType).map(([type, count]) => {
          const cfg = typeConfig[type] || typeConfig['GENERAL'];
          return (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              style={{
                padding:'6px 12px', borderRadius:20, border:'1px solid', fontSize:11, fontWeight:700, cursor:'pointer',
                borderColor: typeFilter === type ? cfg.color : 'rgba(255,255,255,.1)',
                background: typeFilter === type ? cfg.bg : 'transparent',
                color: typeFilter === type ? cfg.color : 'var(--text-muted)'
              }}>
              {cfg.icon} {type} ({count})
            </button>
          );
        })}
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:12 }}>
        {[
          ['Total', data.length, '🔔', '#6366f1'],
          ['Unread', unread, '📬', '#ef4444'],
          ['Read', data.length - unread, '✅', '#10b981'],
          ['Today', data.filter((n:any) => new Date(n.createdAt).toDateString()===new Date().toDateString()).length, '📅', '#f59e0b'],
        ].map(([l,v,i,c]) => (
          <div key={l as string} className="card" style={{ padding:'1rem', textAlign:'center', borderTop:`3px solid ${c}` }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:22, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Notification list */}
      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {loading ? (
          <div className="card" style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading notifications...</div>
        ) : filtered.length === 0 ? (
          <div className="card" style={{ padding:'4rem', textAlign:'center' }}>
            <div style={{ fontSize:48, marginBottom:12 }}>🔔</div>
            <div style={{ fontWeight:700, color:'var(--text-primary)', marginBottom:4 }}>All caught up!</div>
            <div style={{ fontSize:14, color:'var(--text-muted)' }}>No {filter === 'unread' ? 'unread' : ''} notifications</div>
          </div>
        ) : filtered.map((n:any) => {
          const cfg = typeConfig[n.type] || typeConfig['INFO'];
          return (
            <div key={n.id} onClick={() => !n.isRead && markRead(n.id)}
              style={{
                padding:'1rem 1.2rem', borderRadius:12, cursor: n.isRead ? 'default' : 'pointer',
                background: n.isRead ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)',
                border: `1px solid ${n.isRead ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)'}`,
                display:'flex', alignItems:'flex-start', gap:14, transition:'all 0.2s',
                boxShadow: n.isRead ? 'none' : '0 2px 12px rgba(99,102,241,0.08)',
              }}
              onMouseEnter={e => { if(!n.isRead)(e.currentTarget as HTMLElement).style.transform='translateX(4px)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform='none'; }}>

              {/* Icon */}
              <div style={{ width:44, height:44, borderRadius:12, background:cfg.bg, border:`1px solid ${cfg.color}33`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, flexShrink:0 }}>
                {cfg.icon}
              </div>

              {/* Content */}
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                  <span style={{ fontWeight: n.isRead ? 600 : 800, color:'var(--text-primary)', fontSize:14 }}>{n.title}</span>
                  <span style={{ padding:'2px 8px', borderRadius:20, background:cfg.bg, color:cfg.color, fontSize:10, fontWeight:700, flexShrink:0 }}>{n.type}</span>
                  {!n.isRead && <div style={{ width:8, height:8, borderRadius:'50%', background:'#6366f1', flexShrink:0 }}/>}
                </div>
                <div style={{ fontSize:13, color:'var(--text-muted)', lineHeight:1.5 }}>{n.message}</div>
              </div>

              {/* Time */}
              <div style={{ fontSize:11, color:'var(--text-muted)', flexShrink:0, textAlign:'right' }}>
                <div>{timeAgo(n.createdAt)}</div>
                {!n.isRead && <div style={{ marginTop:4, fontSize:10, color:'#6366f1' }}>Click to mark read</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
