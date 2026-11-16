import { useState, useEffect } from 'react';
import Modal, { SubmitBtn, Badge } from '../components/Modal';
import api from '../lib/api';
import { exportPaymentsPDF } from '../utils/pdfExport';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };
const fmt = (n:number) => `$${(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}`;

export default function PaymentsPage() {
  const [data,   setData]   = useState<any[]>([]);
  const [aging,  setAging]  = useState<any>(null);
  const [loading,setLoad]   = useState(true);
  const [tab,    setTab]    = useState<'invoices'|'aging'>('invoices');
  const [modal,  setModal]  = useState(false);
  const [selected, setSel]  = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm]     = useState({ amount:'', method:'BANK_TRANSFER', reference:'' });

  useEffect(() => { load(); }, []);

  async function load() {
    setLoad(true);
    try {
      const [inv, ag] = await Promise.all([
        api.get('/payments'),
        api.get('/payments/aging'),
      ]);
      const list = inv.data?.data?.data ?? inv.data?.data ?? [];
      setData(Array.isArray(list) ? list : []);
      setAging(ag.data?.data ?? null);
    } catch { setData([]); }
    finally { setLoad(false); }
  }

  function openPay(inv: any) {
    setSel(inv);
    setForm({ amount: String(inv.balance || ''), method:'BANK_TRANSFER', reference:'' });
    setModal(true);
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault(); if (!selected) return; setSaving(true);
    try {
      await api.post(`/payments/${selected.id}/record`, {
        amount: parseFloat(form.amount),
        method: form.method,
        reference: form.reference || undefined,
      });
      setModal(false); setSel(null); load();
    } catch(err:any) { alert(err?.response?.data?.message || 'Error recording payment'); }
    finally { setSaving(false); }
  }

  const totalAR = data.reduce((s:number,r:any)=>s+r.totalAmount,0);
  const totalPaid = data.reduce((s:number,r:any)=>s+r.paidAmount,0);
  const totalBalance = data.reduce((s:number,r:any)=>s+r.balance,0);
  const overdue = data.filter((r:any) => r.status!=='PAID' && new Date(r.dueDate)<new Date()).length;

  const inp = (val:string, onChange:(v:string)=>void, props?:any) => (
    <input value={val} onChange={e=>onChange(e.target.value)}
      style={{width:'100%',padding:'9px 12px',background:'rgba(255,255,255,.06)',border:'1px solid rgba(255,255,255,.12)',borderRadius:8,color:'var(--text-primary)',fontSize:13,outline:'none',boxSizing:'border-box' as const}}
      {...props}/>
  );

  return (
    <div style={{display:'flex',flexDirection:'column',gap:'1.5rem'}}>
      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
        <div>
          <h1 style={{fontSize:'1.5rem',fontWeight:800,color:'var(--text-primary)',margin:0}}>💳 Customer Payments</h1>
          <p style={{color:'var(--text-muted)',fontSize:'0.85rem',margin:'4px 0 0'}}>Accounts receivable · invoice tracking · payment collection</p>
        </div>
        <button onClick={()=>exportPaymentsPDF(data)} style={{padding:'8px 14px',background:'rgba(16,185,129,0.1)',border:'1px solid rgba(16,185,129,0.3)',borderRadius:8,color:'#10b981',fontSize:12,fontWeight:700,cursor:'pointer'}}>⬇️ Export PDF</button>
      </div>

      {/* Stats */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12}}>
        {[
          ['Total Invoiced', fmt(totalAR),    '📄','#6366f1'],
          ['Collected',      fmt(totalPaid),   '✅','#10b981'],
          ['Outstanding',    fmt(totalBalance),'⏳','#f59e0b'],
          ['Overdue',        overdue+' invoices','🚨','#ef4444'],
        ].map(([l,v,i,c])=>(
          <div key={l as string} className="card" style={{padding:'1.1rem',textAlign:'center',borderTop:`3px solid ${c}`}}>
            <div style={{fontSize:22,marginBottom:4}}>{i}</div>
            <div style={{fontSize:v.toString().length>8?16:22,fontWeight:900,color:'var(--text-primary)'}}>{v}</div>
            <div style={{fontSize:11,color:'var(--text-muted)',fontWeight:600}}>{l}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{display:'flex',gap:4,background:'rgba(255,255,255,.04)',padding:4,borderRadius:10,width:'fit-content',border:'1px solid rgba(255,255,255,.07)'}}>
        {(['invoices','aging'] as const).map(t=>(
          <button key={t} onClick={()=>setTab(t)}
            style={{padding:'7px 20px',borderRadius:7,border:'none',fontWeight:700,fontSize:12,cursor:'pointer',textTransform:'capitalize',
              background:tab===t?'rgba(99,102,241,.25)':'transparent',
              color:tab===t?'#a5b4fc':'var(--text-muted)'}}>
            {t==='aging'?'📊 AR Aging':'📋 Invoices'}
          </button>
        ))}
      </div>

      {/* INVOICES TAB */}
      {tab==='invoices' && (
        <div className="card" style={{padding:0,overflow:'hidden'}}>
          <div style={{overflowX:'auto'}}>
            {loading ? (
              <div style={{padding:'3rem',textAlign:'center',color:'var(--text-muted)'}}>Loading invoices...</div>
            ) : data.length===0 ? (
              <div style={{padding:'4rem',textAlign:'center'}}>
                <div style={{fontSize:48,marginBottom:12}}>💳</div>
                <div style={{fontWeight:700,color:'var(--text-primary)'}}>No invoices found</div>
                <div style={{fontSize:13,color:'var(--text-muted)',marginTop:4}}>Invoices are created when orders are placed</div>
              </div>
            ) : (
              <table style={{width:'100%',borderCollapse:'collapse'}}>
                <thead><tr>
                  {['Invoice No','Customer','Order','Invoice Date','Due Date','Total','Paid','Balance','Status','Actions'].map(h=>(
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {data.map((r:any)=>{
                    const isOverdue = r.status!=='PAID' && new Date(r.dueDate)<new Date();
                    return (
                      <tr key={r.id}
                        onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,.02)'}
                        onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='transparent'}>
                        <td style={{...td,fontWeight:800,color:'#a5b4fc'}}>{r.invoiceNo || r.id.slice(0,8)}</td>
                        <td style={{...td,fontWeight:700,color:'var(--text-primary)'}}>{r.customer?.name||'—'}</td>
                        <td style={{...td,fontSize:11,color:'#6366f1'}}>{r.order?.orderNo||'—'}</td>
                        <td style={{...td,fontSize:11,color:'var(--text-muted)'}}>{r.invoiceDate?new Date(r.invoiceDate).toLocaleDateString():new Date(r.createdAt).toLocaleDateString()}</td>
                        <td style={{...td,fontSize:11,color:isOverdue?'#ef4444':'var(--text-muted)',fontWeight:isOverdue?700:400}}>
                          {new Date(r.dueDate).toLocaleDateString()}{isOverdue&&' ⚠️'}
                        </td>
                        <td style={{...td,fontWeight:700,color:'var(--text-primary)'}}>{fmt(r.totalAmount)}</td>
                        <td style={{...td,color:'#10b981',fontWeight:700}}>{fmt(r.paidAmount)}</td>
                        <td style={{...td,color:r.balance>0?'#f59e0b':'#10b981',fontWeight:700}}>{fmt(r.balance)}</td>
                        <td style={td}><Badge status={r.status}/></td>
                        <td style={td}>
                          {r.status!=='PAID' && (
                            <button onClick={()=>openPay(r)}
                              style={{padding:'4px 12px',borderRadius:6,border:'1px solid #10b981',background:'rgba(16,185,129,.1)',color:'#10b981',fontSize:11,fontWeight:700,cursor:'pointer',whiteSpace:'nowrap'}}>
                              💳 Record Payment
                            </button>
                          )}
                          {r.status==='PAID' && <span style={{fontSize:11,color:'#10b981',fontWeight:600}}>✓ Paid</span>}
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

      {/* AGING REPORT TAB */}
      {tab==='aging' && aging && (
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12}}>
            {[
              ['Current (not due)',  aging.current||0, '#10b981'],
              ['1–30 Days',         aging.days30||0,   '#06b6d4'],
              ['31–60 Days',        aging.days60||0,   '#f59e0b'],
              ['61–90 Days',        aging.days90||0,   '#f97316'],
              ['Over 90 Days',      aging.over90||0,   '#ef4444'],
            ].map(([l,v,c])=>(
              <div key={l as string} className="card" style={{padding:'1.2rem',borderLeft:`4px solid ${c}`,display:'flex',flexDirection:'column',gap:6}}>
                <div style={{fontSize:11,color:'var(--text-muted)',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.08em'}}>{l}</div>
                <div style={{fontSize:22,fontWeight:900,color:c as string}}>{fmt(v as number)}</div>
                <div style={{height:4,background:'rgba(255,255,255,.06)',borderRadius:4,overflow:'hidden'}}>
                  <div style={{height:'100%',background:c as string,width:`${Math.min(100,(v as number)/(aging.current+aging.days30+aging.days60+aging.days90+aging.over90||1)*100)}%`,borderRadius:4,transition:'width 0.6s ease'}}/>
                </div>
              </div>
            ))}
          </div>
          <div className="card" style={{padding:'1.2rem'}}>
            <div style={{fontSize:13,fontWeight:700,color:'var(--text-primary)',marginBottom:8}}>📊 Aging Summary</div>
            <div style={{display:'flex',gap:16,flexWrap:'wrap',fontSize:13,color:'var(--text-secondary)'}}>
              <span>Total outstanding: <strong style={{color:'#f59e0b'}}>{fmt((aging.current||0)+(aging.days30||0)+(aging.days60||0)+(aging.days90||0)+(aging.over90||0))}</strong></span>
              <span>High risk (60+ days): <strong style={{color:'#ef4444'}}>{fmt((aging.days60||0)+(aging.days90||0)+(aging.over90||0))}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      <Modal open={modal} onClose={()=>setModal(false)} title="Record Payment" icon="💳" width={440}>
        {selected && (
          <div>
            <div style={{padding:'10px 14px',borderRadius:8,background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.08)',marginBottom:16,fontSize:12,color:'var(--text-muted)',display:'flex',gap:16,flexWrap:'wrap'}}>
              <span>Customer: <strong style={{color:'var(--text-primary)'}}>{selected.customer?.name}</strong></span>
              <span>Balance: <strong style={{color:'#f59e0b'}}>{fmt(selected.balance)}</strong></span>
              <span>Invoice: <strong style={{color:'#a5b4fc'}}>{selected.invoiceNo||selected.id.slice(0,8)}</strong></span>
            </div>
            <form onSubmit={handlePay} style={{display:'flex',flexDirection:'column',gap:14}}>
              <div>
                <label style={{fontSize:11,fontWeight:700,color:'var(--text-muted)',display:'block',marginBottom:5,textTransform:'uppercase',letterSpacing:'0.08em'}}>Amount *</label>
                {inp(form.amount,v=>setForm(p=>({...p,amount:v})),{type:'number',min:0.01,max:selected.balance,step:0.01,required:true,placeholder:`Max: ${fmt(selected.balance)}`})}
              </div>
              <div>
                <label style={{fontSize:11,fontWeight:700,color:'var(--text-muted)',display:'block',marginBottom:5,textTransform:'uppercase',letterSpacing:'0.08em'}}>Payment Method *</label>
                <select value={form.method} onChange={e=>setForm(p=>({...p,method:e.target.value}))} required
                  style={{width:'100%',padding:'9px 12px',background:'rgba(255,255,255,.06)',border:'1px solid rgba(255,255,255,.12)',borderRadius:8,color:'var(--text-primary)',fontSize:13,outline:'none',cursor:'pointer'}}>
                  {['BANK_TRANSFER','CASH','CHEQUE','MOBILE_MONEY','CREDIT_CARD'].map(m=>(
                    <option key={m} value={m}>{m.replace(/_/g,' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{fontSize:11,fontWeight:700,color:'var(--text-muted)',display:'block',marginBottom:5,textTransform:'uppercase',letterSpacing:'0.08em'}}>Reference / TXN ID</label>
                {inp(form.reference,v=>setForm(p=>({...p,reference:v})),{placeholder:'e.g. TXN-123456 (optional)'})}
              </div>
              <SubmitBtn loading={saving} label="💳 Record Payment" onCancel={()=>setModal(false)}/>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
