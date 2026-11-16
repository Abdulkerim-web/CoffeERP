import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const LEAVE_TYPES = ['ANNUAL','SICK','MATERNITY','PATERNITY','UNPAID','OTHER'];

export default function HrPage() {
  const [summary, setSummary] = useState<any>(null);
  const [leaves, setLeaves]   = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [form, setForm]       = useState({ leaveType:'ANNUAL', startDate:'', endDate:'', reason:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [s, l] = await Promise.all([api.get('/hr/summary'), api.get('/hr/leaves')]);
      setSummary(s.data?.data);
      setLeaves(Array.isArray(l.data?.data)?l.data.data:[]);
    } catch { } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      await api.post('/hr/leaves', { leaveType:form.leaveType, startDate:form.startDate, endDate:form.endDate, reason:form.reason });
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to submit leave request'); }
    finally { setSave(false); }
  }
  async function handleLeave(id: string, approved: boolean) {
    try { await api.put(`/hr/leaves/${id}/approve`, { approved, reason: approved?'Approved by manager':'Rejected by manager' }); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  function resetForm() { setForm({ leaveType:'ANNUAL', startDate:'', endDate:'', reason:'' }); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  const days = form.startDate && form.endDate ? Math.max(0, Math.ceil((new Date(form.endDate).getTime()-new Date(form.startDate).getTime())/86400000)+1) : 0;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>👔 Human Resources</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{summary?.totalEmployees||0} employees · {summary?.pendingLeaves||0} pending leaves</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Apply Leave</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total Employees',summary?.totalEmployees||0,'👥','#6366f1'],['On Leave Today',summary?.activeLeaves||0,'🏖️','#f59e0b'],['Pending Leaves',summary?.pendingLeaves||0,'⏳','#f43f5e'],['Present Today',summary?.presentToday||0,'✅','#10b981']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:28, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ padding:'1rem 1.2rem', borderBottom:'1px solid var(--border-subtle)', fontWeight:700, color:'var(--text-primary)' }}>📋 Leave Requests</div>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           leaves.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No leave requests yet.</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Ref No','Employee','Dept','Leave Type','From','To','Days','Reason','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{leaves.map((l:any)=>(
                <tr key={l.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#6366f1',fontWeight:700,fontSize:'0.75rem'}}>{l.requestNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{l.user?.name||'—'}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{l.user?.department||'—'}</td>
                  <td style={td}><span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:'rgba(99,102,241,.12)', color:'#6366f1' }}>{l.leaveType}</span></td>
                  <td style={{...td,fontSize:'0.75rem'}}>{l.startDate?new Date(l.startDate).toLocaleDateString():'—'}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{l.endDate?new Date(l.endDate).toLocaleDateString():'—'}</td>
                  <td style={{...td,fontWeight:700,color:'#f59e0b'}}>{l.daysRequested}</td>
                  <td style={{...td,maxWidth:160}}>{l.reason}</td>
                  <td style={td}><Badge status={l.status}/></td>
                  <td style={td}>
                    {l.status==='PENDING' && (
                      <div style={{ display:'flex', gap:6 }}>
                        <button onClick={()=>handleLeave(l.id,true)} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer' }}>✅</button>
                        <button onClick={()=>handleLeave(l.id,false)} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #f43f5e', background:'rgba(244,63,94,.12)', color:'#f43f5e', cursor:'pointer' }}>❌</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Apply for Leave" icon="🏖️" width={500}>
        <form onSubmit={submit}>
          <div className="modal-field"><label className="modal-label">Leave Type *</label>
            <select className="modal-input modal-select" value={form.leaveType} onChange={e=>f('leaveType',e.target.value)}>
              {LEAVE_TYPES.map(t=><option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Start Date *</label><input className="modal-input" type="date" required value={form.startDate} onChange={e=>f('startDate',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">End Date *</label><input className="modal-input" type="date" required value={form.endDate} min={form.startDate} onChange={e=>f('endDate',e.target.value)}/></div>
          </div>
          {days > 0 && <div style={{ padding:'10px 14px', background:'rgba(99,102,241,.1)', borderRadius:8, fontSize:13, color:'#6366f1', fontWeight:700 }}>📅 Duration: {days} working day{days!==1?'s':''}</div>}
          <div className="modal-field"><label className="modal-label">Reason *</label><textarea className="modal-input" required value={form.reason} onChange={e=>f('reason',e.target.value)} rows={3} style={{resize:'vertical'}} placeholder="Please describe the reason for leave..."/></div>
          <SubmitBtn loading={saving} label="Submit Leave Request" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
