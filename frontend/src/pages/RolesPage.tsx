import { useState, useEffect } from 'react';
import api from '../lib/api';

const ROLES = [
  { key:'ADMIN',           label:'Administrator', icon:'👑', color:'#ef4444', bg:'rgba(239,68,68,0.1)', permissions:['Full system access','Manage all users & roles','Delete records','System settings','All modules R/W','View all reports'] },
  { key:'MANAGER',         label:'Manager',       icon:'🎯', color:'#8b5cf6', bg:'rgba(139,92,246,0.1)', permissions:['All modules read/write','Approve expenses & payroll','Approve procurement','View all reports','Cannot change system settings'] },
  { key:'ACCOUNTANT',      label:'Accountant',    icon:'💼', color:'#6366f1', bg:'rgba(99,102,241,0.1)', permissions:['Payments & banking full access','Expense management','Payroll processing','Financial reports','Read-only on operations'] },
  { key:'ROASTER',         label:'Roaster',       icon:'🔥', color:'#f97316', bg:'rgba(249,115,22,0.1)', permissions:['Processing & roasting full access','Quality inspection','Packaging management','Inventory read access','Machine management'] },
  { key:'WAREHOUSE_STAFF', label:'Warehouse',     icon:'📦', color:'#f59e0b', bg:'rgba(245,158,11,0.1)', permissions:['Inventory management','Receiving & inspection','Packaging jobs','Delivery read access','Stock transfers'] },
  { key:'HR_STAFF',        label:'HR Staff',      icon:'👥', color:'#10b981', bg:'rgba(16,185,129,0.1)', permissions:['HR module full access','Leave management','Payroll read access','User profile updates','Attendance tracking'] },
  { key:'VIEWER',          label:'Viewer',        icon:'👁️', color:'#6b7280', bg:'rgba(107,114,128,0.1)', permissions:['Read-only on all modules','Cannot create or edit records','Cannot approve anything','No financial data access','Reports view only'] },
];

const MODULES = ['Auth & Sessions','User Management','Suppliers','Procurement','Inventory','Quality Control','Roasting','Packaging','Orders & Sales','Delivery','Finance & Payments','HR & Payroll','Reports','System Settings'];
// NOTE: 'Processing' module REMOVED - deprecated in Phase 2C (green coffee processing characteristics, not production operation)
const PERM_MATRIX: Record<string,Record<string,string>> = {
  'Auth & Sessions':     { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'full', ROASTER:'full', WAREHOUSE_STAFF:'full', HR_STAFF:'full', VIEWER:'full' },
  'User Management':     { ADMIN:'full', MANAGER:'read', ACCOUNTANT:'none', ROASTER:'none', WAREHOUSE_STAFF:'none', HR_STAFF:'read', VIEWER:'none' },
  'Suppliers':           { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'read', ROASTER:'read', WAREHOUSE_STAFF:'read', HR_STAFF:'none', VIEWER:'read' },
  'Procurement':         { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'read', ROASTER:'none', WAREHOUSE_STAFF:'read', HR_STAFF:'none', VIEWER:'read' },
  'Inventory':           { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'read', ROASTER:'full', WAREHOUSE_STAFF:'full', HR_STAFF:'none', VIEWER:'read' },
  'Quality Control':     { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'none', ROASTER:'full', WAREHOUSE_STAFF:'full', HR_STAFF:'none', VIEWER:'read' },
  // 'Processing':       REMOVED - deprecated module (Phase 2C)
  'Roasting':            { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'none', ROASTER:'full', WAREHOUSE_STAFF:'none', HR_STAFF:'none', VIEWER:'read' },
  'Packaging':           { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'none', ROASTER:'full', WAREHOUSE_STAFF:'full', HR_STAFF:'none', VIEWER:'read' },
  'Orders & Sales':      { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'read', ROASTER:'none', WAREHOUSE_STAFF:'none', HR_STAFF:'none', VIEWER:'read' },
  'Delivery':            { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'none', ROASTER:'none', WAREHOUSE_STAFF:'full', HR_STAFF:'none', VIEWER:'read' },
  'Finance & Payments':  { ADMIN:'full', MANAGER:'read', ACCOUNTANT:'full', ROASTER:'none', WAREHOUSE_STAFF:'none', HR_STAFF:'none', VIEWER:'none' },
  'HR & Payroll':        { ADMIN:'full', MANAGER:'read', ACCOUNTANT:'full', ROASTER:'none', WAREHOUSE_STAFF:'none', HR_STAFF:'full', VIEWER:'none' },
  'Reports':             { ADMIN:'full', MANAGER:'full', ACCOUNTANT:'full', ROASTER:'read', WAREHOUSE_STAFF:'read', HR_STAFF:'read', VIEWER:'read' },
  'System Settings':     { ADMIN:'full', MANAGER:'none', ACCOUNTANT:'none', ROASTER:'none', WAREHOUSE_STAFF:'none', HR_STAFF:'none', VIEWER:'none' },
};

function PermBadge({ level }: { level: string }) {
  const cfg = level==='full' ? { label:'✅ Full', bg:'rgba(16,185,129,0.12)', color:'#10b981' }
            : level==='read' ? { label:'👁️ Read', bg:'rgba(99,102,241,0.12)', color:'#818cf8' }
            :                  { label:'✕ None', bg:'rgba(107,114,128,0.08)', color:'#4b5563' };
  return <span style={{ padding:'2px 8px', borderRadius:20, background:cfg.bg, color:cfg.color, fontSize:10, fontWeight:700 }}>{cfg.label}</span>;
}

function RoleBadge({ role }: { role: string }) {
  const cfg = ROLES.find(r=>r.key===role) ?? { color:'#6b7280', bg:'rgba(107,114,128,0.1)', icon:'👤', label:role };
  return <span style={{ padding:'2px 10px', borderRadius:20, background:cfg.bg, color:cfg.color, fontSize:11, fontWeight:700 }}>{cfg.icon} {cfg.label}</span>;
}

const TABS = [{id:'overview',label:'Role Overview',icon:'👑'},{id:'users',label:'Users & Roles',icon:'👥'},{id:'matrix',label:'Permissions Matrix',icon:'🔐'}];

export default function RolesPage() {
  const [tab, setTab]           = useState('overview');
  const [users, setUsers]       = useState<any[]>([]);
  const [loading, setLoading]   = useState(true);
  const [filterRole, setFilterRole] = useState('ALL');
  const [savingId, setSavingId] = useState<string|null>(null);
  const [toast, setToast]       = useState<string|null>(null);

  useEffect(() => { loadUsers(); }, []);

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await api.get('/users');
      setUsers(res.data?.data?.users ?? res.data?.data ?? []);
    } catch {/* silent */} finally { setLoading(false); }
  }

  async function changeRole(userId: string, newRole: string) {
    setSavingId(userId);
    try {
      await api.put(`/users/${userId}`, { role: newRole });
      setUsers(prev => prev.map(u => u.id===userId ? {...u, role:newRole} : u));
      showToast('✅ Role updated successfully');
    } catch { showToast('❌ Failed to update role'); }
    finally { setSavingId(null); }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  const roleCounts = ROLES.reduce((acc, r) => { acc[r.key] = users.filter(u=>u.role===r.key).length; return acc; }, {} as Record<string,number>);
  const filtered   = filterRole==='ALL' ? users : users.filter(u=>u.role===filterRole);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20, position:'relative' }}>

      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed', top:24, right:24, padding:'12px 20px', borderRadius:10, background:'rgba(15,17,23,0.95)', border:'1px solid rgba(255,255,255,0.1)', color:'#fff', fontWeight:700, zIndex:9999, boxShadow:'0 8px 32px rgba(0,0,0,0.5)', animation:'fadeIn 0.3s' }}>{toast}</div>
      )}

      {/* Header */}
      <div>
        <h1 style={{ margin:0, fontWeight:900, fontSize:'1.5rem' }}>🔐 Roles & Permissions</h1>
        <div style={{ color:'var(--text-muted)', fontSize:13, marginTop:4 }}>Manage user roles and system access permissions</div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:4, background:'rgba(255,255,255,0.03)', padding:4, borderRadius:12 }}>
        {TABS.map(t => (
          <button key={t.id} onClick={()=>setTab(t.id)} style={{ flex:1, padding:'8px 12px', borderRadius:9, border:'none', background:tab===t.id?'rgba(99,102,241,0.2)':'transparent', color:tab===t.id?'#a5b4fc':'var(--text-muted)', fontWeight:tab===t.id?700:400, cursor:'pointer', fontSize:12, transition:'all 0.2s', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
            <span>{t.icon}</span><span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* ── Tab: Overview ───────────────────────────────── */}
      {tab==='overview' && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(300px, 1fr))', gap:16 }}>
          {ROLES.map(role => (
            <div key={role.key} className="card" style={{ padding:'1.4rem', borderLeft:`3px solid ${role.color}` }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <div style={{ width:40, height:40, borderRadius:10, background:role.bg, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20 }}>{role.icon}</div>
                  <div>
                    <div style={{ fontWeight:900, fontSize:'1rem', color:'var(--text-primary)' }}>{role.label}</div>
                    <div style={{ fontSize:11, color:'var(--text-muted)' }}>{role.key}</div>
                  </div>
                </div>
                <div style={{ padding:'4px 10px', borderRadius:20, background:role.bg, color:role.color, fontWeight:800, fontSize:14 }}>{roleCounts[role.key]||0}</div>
              </div>
              <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                {role.permissions.map((p,i) => (
                  <div key={i} style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, color:'var(--text-secondary)' }}>
                    <span style={{ color:role.color, fontSize:10 }}>●</span>{p}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Tab: Users ──────────────────────────────────── */}
      {tab==='users' && (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <select value={filterRole} onChange={e=>setFilterRole(e.target.value)} style={{ padding:'7px 12px', borderRadius:8, border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'var(--text-primary)', fontSize:13, cursor:'pointer' }}>
              <option value="ALL">All Roles ({users.length})</option>
              {ROLES.map(r => <option key={r.key} value={r.key}>{r.label} ({roleCounts[r.key]||0})</option>)}
            </select>
            <button onClick={loadUsers} style={{ padding:'7px 14px', borderRadius:8, border:'1px solid rgba(99,102,241,0.3)', background:'rgba(99,102,241,0.1)', color:'#a5b4fc', fontSize:12, cursor:'pointer', fontWeight:600 }}>↻ Refresh</button>
          </div>
          <div className="card" style={{ padding:0, overflow:'hidden' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
              <thead><tr style={{ background:'rgba(255,255,255,0.03)' }}>
                {['User','Email','Current Role','Status','Last Login','Change Role'].map(h=><th key={h} style={{ padding:'12px 16px', textAlign:'left', color:'var(--text-muted)', fontWeight:700, fontSize:11, textTransform:'uppercase' }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} style={{ padding:'40px', textAlign:'center', color:'var(--text-muted)' }}>Loading users...</td></tr>
                ) : filtered.map((u:any,i:number) => {
                  const initials = (u.name||u.email||'U').slice(0,2).toUpperCase();
                  const roleInfo = ROLES.find(r=>r.key===u.role);
                  return (
                    <tr key={u.id||i} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)', transition:'background 0.15s' }}
                      onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.02)'}
                      onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='transparent'}>
                      <td style={{ padding:'12px 16px' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                          <div style={{ width:36, height:36, borderRadius:'50%', background: roleInfo?.bg??'rgba(99,102,241,0.1)', color: roleInfo?.color??'#a5b4fc', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:800, fontSize:13, flexShrink:0 }}>{initials}</div>
                          <div style={{ fontWeight:700 }}>{u.name||'—'}</div>
                        </div>
                      </td>
                      <td style={{ padding:'12px 16px', color:'var(--text-muted)', fontSize:12 }}>{u.email||'—'}</td>
                      <td style={{ padding:'12px 16px' }}><RoleBadge role={u.role}/></td>
                      <td style={{ padding:'12px 16px' }}>
                        <span style={{ padding:'2px 8px', borderRadius:20, background: u.status==='ACTIVE'?'rgba(16,185,129,0.1)':'rgba(239,68,68,0.1)', color: u.status==='ACTIVE'?'#10b981':'#ef4444', fontSize:11, fontWeight:700 }}>{u.status||'ACTIVE'}</span>
                      </td>
                      <td style={{ padding:'12px 16px', fontSize:11, color:'var(--text-muted)' }}>{u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'Never'}</td>
                      <td style={{ padding:'12px 16px' }}>
                        <select value={u.role} disabled={savingId===u.id} onChange={e=>changeRole(u.id, e.target.value)}
                          style={{ padding:'5px 10px', borderRadius:8, border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'var(--text-primary)', fontSize:12, cursor:'pointer', opacity: savingId===u.id?0.5:1 }}>
                          {ROLES.map(r=><option key={r.key} value={r.key}>{r.icon} {r.label}</option>)}
                        </select>
                        {savingId===u.id && <span style={{ marginLeft:6, fontSize:11, color:'#a5b4fc' }}>Saving...</span>}
                      </td>
                    </tr>
                  );
                })}
                {!loading && !filtered.length && (
                  <tr><td colSpan={6} style={{ padding:'40px', textAlign:'center', color:'var(--text-muted)' }}>No users found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab: Matrix ─────────────────────────────────── */}
      {tab==='matrix' && (
        <div className="card" style={{ padding:'1.2rem', overflowX:'auto' }}>
          <div style={{ fontWeight:800, marginBottom:16, fontSize:14 }}>🔐 Role × Module Permission Matrix</div>
          <table style={{ borderCollapse:'collapse', fontSize:12, minWidth:800, width:'100%' }}>
            <thead>
              <tr>
                <th style={{ padding:'10px 16px', textAlign:'left', color:'var(--text-muted)', fontWeight:700, minWidth:160, position:'sticky', left:0, background:'var(--bg-secondary)', zIndex:2 }}>Module</th>
                {ROLES.map(r => (
                  <th key={r.key} style={{ padding:'10px 12px', textAlign:'center', minWidth:100 }}>
                    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
                      <span style={{ fontSize:16 }}>{r.icon}</span>
                      <span style={{ color:r.color, fontWeight:800, fontSize:10 }}>{r.label}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MODULES.map((mod,i) => (
                <tr key={mod} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)', background: i%2===0?'transparent':'rgba(255,255,255,0.01)' }}>
                  <td style={{ padding:'10px 16px', fontWeight:600, color:'var(--text-secondary)', position:'sticky', left:0, background: i%2===0?'var(--bg-primary)':'rgba(255,255,255,0.01)', zIndex:1 }}>{mod}</td>
                  {ROLES.map(r => (
                    <td key={r.key} style={{ padding:'8px 12px', textAlign:'center' }}>
                      <PermBadge level={PERM_MATRIX[mod]?.[r.key]??'none'}/>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop:16, display:'flex', gap:16, fontSize:12, color:'var(--text-muted)' }}>
            <span style={{ color:'#10b981' }}>✅ Full = Create, Read, Update, Delete</span>
            <span style={{ color:'#818cf8' }}>👁️ Read = View only, no modifications</span>
            <span style={{ color:'#4b5563' }}>✕ None = No access to this module</span>
          </div>
        </div>
      )}
    </div>
  );
}
