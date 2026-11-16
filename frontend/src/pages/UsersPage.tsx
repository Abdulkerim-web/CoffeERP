import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

const ROLES = ['GENERAL_MANAGER','OPERATIONS_MANAGER','ROASTING_MANAGER','SALES_MANAGER','ACCOUNTANT','PURCHASE_MANAGER','QC_INSPECTOR','HEAD_ROASTER','ROASTER','STORE_KEEPER','HR_OFFICER','DRIVER','IT_ADMIN'];
const DEPTS = ['Executive','Operations','Roasting','Sales','Finance','Procurement','Quality Control','HR','IT','Logistics'];

export default function UsersPage() {
  const [data, setData]   = useState<any[]>([]);
  const [loading, setLoad] = useState(true);
  const [open, setOpen]   = useState(false);
  const [saving, setSave] = useState(false);
  const [form, setForm]   = useState({ name:'', email:'', phone:'', role:'ROASTER' as string, department:'Operations', password:'CoffeeERP@2026' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try { const r = await api.get('/users'); setData(Array.isArray(r.data?.data)?r.data.data:[]); }
    catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      await api.post('/users', { name:form.name, email:form.email, phone:form.phone||undefined, role:form.role, department:form.department||undefined, password:form.password });
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to create user'); }
    finally { setSave(false); }
  }
  async function resetPassword(id: string) {
    const pwd = prompt('Enter new password (min 8 chars):');
    if (!pwd || pwd.length < 8) { alert('Password too short'); return; }
    try { await api.post(`/users/${id}/reset-password`, { newPassword:pwd }); alert('Password reset successfully!'); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  function resetForm() { setForm({ name:'', email:'', phone:'', role:'ROASTER', department:'Operations', password:'CoffeeERP@2026' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  const roleCount = data.reduce((acc:any,u:any)=>{ acc[u.role]=(acc[u.role]||0)+1; return acc; },{});

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>👤 Users & Access</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} users · {data.filter((u:any)=>u.status==='ACTIVE').length} active</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New User</button>
      </div>

      {/* Role breakdown */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))', gap:10 }}>
        {Object.entries(roleCount).slice(0,8).map(([role, count])=>(
          <div key={role} className="card" style={{ padding:'0.8rem', textAlign:'center', borderTop:'3px solid #6366f1' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>👤</div>
            <div style={{ fontSize:20, fontWeight:900, color:'var(--text-primary)' }}>{count as number}</div>
            <div style={{ fontSize:10, color:'var(--text-muted)', fontWeight:600, marginTop:2, wordBreak:'break-word' }}>{role.replace(/_/g,' ')}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No users yet.</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['ID','Name','Email','Role','Dept','Phone','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((u:any)=>(
                <tr key={u.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#6366f1',fontWeight:700,fontSize:'0.72rem'}}>{u.employeeId||u.id.slice(0,8)}</td>
                  <td style={{...td,fontWeight:700,color:'var(--text-primary)'}}>{u.name}</td>
                  <td style={{...td,fontSize:'0.78rem'}}>{u.email}</td>
                  <td style={td}><span style={{ padding:'2px 8px', borderRadius:20, fontSize:9, fontWeight:700, background:'rgba(99,102,241,.12)', color:'#6366f1', whiteSpace:'nowrap' }}>{u.role?.replace(/_/g,' ')}</span></td>
                  <td style={{...td,fontSize:'0.78rem'}}>{u.department||'—'}</td>
                  <td style={{...td,fontSize:'0.78rem'}}>{u.phone||'—'}</td>
                  <td style={td}><Badge status={u.status||'ACTIVE'}/></td>
                  <td style={td}>
                    <button onClick={()=>resetPassword(u.id)} style={{ padding:'4px 10px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #f59e0b', background:'rgba(245,158,11,.12)', color:'#f59e0b', cursor:'pointer', whiteSpace:'nowrap' }}>🔑 Reset Pwd</button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>

      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Create New User" icon="👤" width={560}>
        <form onSubmit={submit}>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Full Name *</label><input className="modal-input" required value={form.name} onChange={e=>f('name',e.target.value)} placeholder="Kebede Alemu"/></div>
            <div className="modal-field"><label className="modal-label">Email *</label><input className="modal-input" type="email" required value={form.email} onChange={e=>f('email',e.target.value)} placeholder="kebede@coffeeerp.com"/></div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Role *</label>
              <select className="modal-input modal-select" value={form.role} onChange={e=>f('role',e.target.value)}>
                {ROLES.map(r=><option key={r} value={r}>{r.replace(/_/g,' ')}</option>)}
              </select>
            </div>
            <div className="modal-field"><label className="modal-label">Department</label>
              <select className="modal-input modal-select" value={form.department} onChange={e=>f('department',e.target.value)}>
                {DEPTS.map(d=><option key={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Phone</label><input className="modal-input" value={form.phone} onChange={e=>f('phone',e.target.value)} placeholder="+251911000000"/></div>
            <div className="modal-field"><label className="modal-label">Initial Password *</label><input className="modal-input" type="password" required minLength={8} value={form.password} onChange={e=>f('password',e.target.value)}/></div>
          </div>
          <div style={{ padding:'10px 14px', background:'rgba(99,102,241,.08)', borderRadius:8, fontSize:12, color:'var(--text-muted)' }}>
            ℹ️ The user will be sent their login credentials and must change their password on first login.
          </div>
          <SubmitBtn loading={saving} label="Create User" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
