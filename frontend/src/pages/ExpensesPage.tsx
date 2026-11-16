import { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function ExpensesPage() {
  const [data, setData]       = useState<any[]>([]);
  const [categories, setCats] = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);
  const [saving, setSave]     = useState(false);
  const [form, setForm]       = useState({ categoryId:'', description:'', amount:0, expenseDate:new Date().toISOString().slice(0,10), receiptUrl:'', notes:'' });

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const [r, c] = await Promise.all([api.get('/expenses'), api.get('/expenses/categories')]);
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
      const cats = Array.isArray(c.data?.data)?c.data.data:[];
      setCats(cats);
      if (cats.length && !form.categoryId) setForm(p=>({...p, categoryId:cats[0].id}));
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave(true);
    try {
      await api.post('/expenses', { categoryId:form.categoryId, description:form.description, amount:Number(form.amount), expenseDate:form.expenseDate, notes:form.notes||undefined });
      setOpen(false); load(); resetForm();
    } catch (err:any) { alert(err?.response?.data?.message ?? 'Failed to submit expense'); }
    finally { setSave(false); }
  }
  async function approve(id: string) {
    try { await api.put(`/expenses/${id}/approve`); load(); }
    catch (err:any) { alert(err?.response?.data?.message ?? 'Failed'); }
  }
  function resetForm() { setForm(p=>({ categoryId:categories[0]?.id||'', description:'', amount:0, expenseDate:new Date().toISOString().slice(0,10), receiptUrl:'', notes:'' })); }
  const f = (k:string,v:any) => setForm(p=>({...p,[k]:v}));

  const totalAmt  = data.reduce((s:number,e:any)=>s+(e.amount||0),0);
  const approved  = data.filter((e:any)=>e.status==='APPROVED').reduce((s:number,e:any)=>s+(e.amount||0),0);
  const pending   = data.filter((e:any)=>e.status==='PENDING').length;

  // Auto-set first category when categories load
  useEffect(()=>{ if (categories.length && !form.categoryId) setForm(p=>({...p, categoryId:categories[0].id})); },[categories]);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>💸 Expenses</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} records · ETB {totalAmt.toLocaleString()} total</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ Record Expense</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Total (ETB)',`${(totalAmt/1000).toFixed(0)}K`,'💸','#f43f5e'],['Approved',`${(approved/1000).toFixed(0)}K ETB`,'✅','#10b981'],['Pending',pending,'⏳','#f59e0b'],['Records',data.length,'📋','#6366f1']].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{ padding:'1rem', borderTop:`3px solid ${c}`, textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>{i}</div>
            <div style={{ fontSize:22, fontWeight:900, color:'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div> :
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No expenses yet. Click "+ Record Expense".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Expense No','Category','Description','Amount (ETB)','Date','Submitted By','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((e:any)=>(
                <tr key={e.id} onMouseEnter={el=>{(el.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={el=>{(el.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#6366f1',fontWeight:700,fontSize:'0.75rem'}}>{e.expenseNo}</td>
                  <td style={td}><span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background:'rgba(99,102,241,.12)', color:'#6366f1' }}>{e.category?.name||'—'}</span></td>
                  <td style={{...td,maxWidth:200,color:'var(--text-primary)',fontWeight:600}}>{e.description}</td>
                  <td style={{...td,color:'#f43f5e',fontWeight:800}}>ETB {(e.amount||0).toLocaleString()}</td>
                  <td style={{...td,fontSize:'0.75rem'}}>{e.expenseDate?new Date(e.expenseDate).toLocaleDateString():'—'}</td>
                  <td style={td}>{e.submittedBy?.name||'—'}</td>
                  <td style={td}><Badge status={e.status||'PENDING'}/></td>
                  <td style={td}>
                    {e.status==='PENDING' && (
                      <button onClick={()=>approve(e.id)} style={{ padding:'4px 10px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer' }}>✅ Approve</button>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <Modal open={open} onClose={()=>{setOpen(false);resetForm();}} title="Record Expense" icon="💸" width={520}>
        <form onSubmit={submit}>
          <div className="modal-field"><label className="modal-label">Category *</label>
            <select className="modal-input modal-select" required value={form.categoryId} onChange={e=>f('categoryId',e.target.value)}>
              <option value="">— Select Category —</option>
              {categories.map((c:any)=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="modal-field"><label className="modal-label">Description *</label><input className="modal-input" required value={form.description} onChange={e=>f('description',e.target.value)} placeholder="Monthly rent for Warehouse B, Addis Ababa"/></div>
          <div className="modal-row">
            <div className="modal-field"><label className="modal-label">Amount (ETB) *</label><input className="modal-input" type="number" required min={1} value={form.amount} onChange={e=>f('amount',e.target.value)}/></div>
            <div className="modal-field"><label className="modal-label">Date *</label><input className="modal-input" type="date" required value={form.expenseDate} onChange={e=>f('expenseDate',e.target.value)}/></div>
          </div>
          <div className="modal-field"><label className="modal-label">Notes</label><textarea className="modal-input" value={form.notes} onChange={e=>f('notes',e.target.value)} rows={2} style={{resize:'vertical'}} placeholder="Receipt #, PO reference..."/></div>
          <SubmitBtn loading={saving} label="Submit Expense" onCancel={()=>{setOpen(false);resetForm();}}/>
        </form>
      </Modal>
    </div>
  );
}
