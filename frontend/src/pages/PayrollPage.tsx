import { useState, useEffect } from 'react';
import api from '../lib/api';
import { exportPayrollPDF } from '../utils/pdfExport';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function PayrollPage() {
  const [data, setData]   = useState<any[]>([]);
  const [loading, setLoad] = useState(true);
  const [open, setOpen]   = useState(false);
  const [saving, setSave] = useState(false);
  const [selRun, setSelRun] = useState<any>(null);
  const [employees, setEmps] = useState<any[]>([]);
  const now = new Date();
  const [form, setForm]   = useState({ month: now.getMonth()+1, year: now.getFullYear() });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try { const r = await api.get('/payroll'); setData(Array.isArray(r.data?.data)?r.data.data:[]); }
    catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      await api.post('/payroll/generate', { month:Number(form.month), year:Number(form.year) });
      setOpen(false); load();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to generate payroll'); }
    finally { setSave(false); }
  }
  async function viewRun(run: any) {
    setSelRun(run);
    try {
      const r = await api.get(`/payroll/${run.id}/employees`);
      setEmps(Array.isArray(r.data?.data)?r.data.data:[]);
    } catch { setEmps([]); }
  }
  async function approveRun(id: string) {
    try { await api.put(`/payroll/${id}/approve`); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  const totalGross = data.reduce((s:number,r:any)=>s+(r.totalGrossPay||0),0);
  const totalNet   = data.reduce((s:number,r:any)=>s+(r.totalNetPay||0),0);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>💰 Payroll</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} payroll runs · ETB {totalNet.toLocaleString()} net paid</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#10b981,#059669)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Generate Payroll</button>
        <button onClick={()=>exportPayrollPDF(data)} style={{ padding:'8px 14px', background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.3)', borderRadius:8, color:'#10b981', fontSize:12, fontWeight:700, cursor:'pointer' }}>⬇️ Export PDF</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Payroll Runs',data.length,'📋','#6366f1'],['Total Gross',`ETB ${(totalGross/1000).toFixed(0)}K`,'💵','#f59e0b'],['Total Net',`ETB ${(totalNet/1000).toFixed(0)}K`,'💰','#10b981'],['Approved',data.filter((r:any)=>r.status==='APPROVED').length,'✅','#06b6d4']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:22, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Detail view */}
      {selRun && (
        <div className="card" style={{ padding:0, overflow:'hidden' }}>
          <div style={{ padding:'1rem 1.2rem', borderBottom:'1px solid var(--border-subtle)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <div style={{ fontWeight:700, color:'var(--text-primary)' }}>👥 {selRun.periodMonth}/{selRun.periodYear} — Employee Breakdown</div>
            <button onClick={()=>{setSelRun(null);setEmps([]);}} style={{ background:'none', border:'none', color:'var(--text-muted)', cursor:'pointer', fontSize:16 }}>✕</button>
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Employee','ID','Role','Gross Pay','Deductions','Net Pay'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{employees.map((e:any)=>(
                <tr key={e.id} onMouseEnter={el=>{(el.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={el=>{(el.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,fontWeight:700,color:'var(--text-primary)'}}>{e.employeeName}</td>
                  <td style={{...td,fontSize:'0.75rem',color:'#6366f1'}}>{e.employeeId}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{e.role||'—'}</td>
                  <td style={{...td,color:'#f59e0b',fontWeight:700}}>ETB {(e.grossPay||0).toLocaleString()}</td>
                  <td style={{...td,color:'#f43f5e'}}>ETB {((e.incomeTax||0)+(e.pensionEmployee||0)).toLocaleString()}</td>
                  <td style={{...td,color:'#10b981',fontWeight:800}}>ETB {(e.netPay||0).toLocaleString()}</td>
                </tr>
              ))}
              {employees.length===0 && <tr><td colSpan={6} style={{...td,textAlign:'center',padding:'2rem'}}>No employee data found.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payroll Runs list */}
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No payroll runs yet. Click "+ Generate Payroll".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Period','Total Employees','Gross Pay (ETB)','Net Pay (ETB)','Status','Generated By','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((r:any)=>(
                <tr key={r.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,fontWeight:700,color:'var(--text-primary)'}}>{MONTHS[(r.periodMonth||1)-1]} {r.periodYear}</td>
                  <td style={{...td,fontWeight:800,color:'#6366f1'}}>{r._count?.employees??r.employees?.length??0}</td>
                  <td style={{...td,color:'#f59e0b',fontWeight:700}}>ETB {(r.totalGrossPay||0).toLocaleString()}</td>
                  <td style={{...td,color:'#10b981',fontWeight:800}}>ETB {(r.totalNetPay||0).toLocaleString()}</td>
                  <td style={td}><Badge status={r.status}/></td>
                  <td style={td}>{r.generatedBy?.name||'—'}</td>
                  <td style={td}>
                    <div style={{ display:'flex', gap:6 }}>
                      <button onClick={()=>viewRun(r)} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #6366f1', background:'rgba(99,102,241,.12)', color:'#6366f1', cursor:'pointer' }}>👁 View</button>
                      {r.status==='DRAFT' && <button onClick={()=>approveRun(r.id)} style={{ padding:'4px 8px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer' }}>✅ Approve</button>}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>

      <Modal open={open} onClose={()=>setOpen(false)} title="Generate Monthly Payroll" icon="💰" width={440}>
        <form onSubmit={submit}>
          <div style={{ padding:'12px 14px', background:'rgba(16,185,129,.08)', borderRadius:8, fontSize:13, color:'#10b981', marginBottom:16 }}>
            ℹ️ This will calculate salaries for all active employees for the selected period.
          </div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Month *</label>
              <select className="modal-input modal-select" value={form.month} onChange={e=>setForm(p=>({...p,month:Number(e.target.value)}))}>
                {MONTHS.map((m,i)=><option key={i+1} value={i+1}>{m}</option>)}
              </select>
            </div>
            <div className="modal-field"><label className="modal-label">Year *</label>
              <input className="modal-input" type="number" min={2024} max={2030} value={form.year} onChange={e=>setForm(p=>({...p,year:Number(e.target.value)}))}/>
            </div>
          </div>
          <SubmitBtn loading={saving} label={`Generate ${MONTHS[form.month-1]} ${form.year} Payroll`} onCancel={()=>setOpen(false)}/>
        </form>
      </Modal>
    </div>
  );
}
