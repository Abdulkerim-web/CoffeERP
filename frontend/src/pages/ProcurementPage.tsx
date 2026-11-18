import { useState, useEffect } from 'react';
import api from '../lib/api';
import { Badge } from '../components/Modal';
import PurchaseRequestForm from '../components/PurchaseRequestForm';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function ProcurementPage() {
  const [data, setData]       = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [open, setOpen]       = useState(false);

  useEffect(()=>{ load(); },[]);
  async function load() {
    setLoad(true);
    try {
      const r = await api.get('/purchasing-requests/manager/all');
      setData(Array.isArray(r.data?.data)?r.data.data:[]);
    } catch { setData([]); } finally { setLoad(false); }
  }
  async function approve(id: string) {
    try { 
      await api.put(`/purchasing-requests/manager/${id}/approve`); 
      load(); 
    } catch (err:any) { 
      alert(err?.response?.data?.message ?? 'Failed to approve. Ensure supplier has accepted first.'); 
    }
  }
  
  function handleFormSuccess() {
    load();
  }

  const totalKg  = data.reduce((s:number,r:any)=>s+(r.quantityKg||0),0);
  const totalEst = data.reduce((s:number,r:any)=>s+(r.totalEstimated||0),0);
  const pending  = data.filter((r:any)=>r.status==='PENDING').length;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🛒 Procurement</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>{data.length} requests · {totalKg.toLocaleString()} kg ordered</p>
        </div>
        <button onClick={()=>setOpen(true)} style={{ padding:'8px 20px', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', border:'none', borderRadius:8, color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>+ New Request</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {[['Requests',data.length,'📋','#6366f1'],['Pending',pending,'⏳','#f59e0b'],['Total Qty',`${(totalKg/1000).toFixed(1)}K kg`,'📦','#10b981'],['Est. Value',`ETB ${(totalEst/1000000).toFixed(1)}M`,'💰','#06b6d4']].map(([l,v,i,c])=>(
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
           data.length===0 ? <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No purchase requests. Click "+ New Request".</div> : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr>{['Request No','Supplier','Origin','Qty (kg)','Price/kg','Total Est.','Supplier Status','Status','Actions'].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{data.map((r:any)=>(
                <tr key={r.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{...td,color:'#6366f1',fontWeight:700,fontSize:'0.75rem'}}>{r.requestNo}</td>
                  <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{r.suppliers?.name||'—'}</td>
                  <td style={td}>{r.coffee_origins?.name||'—'}</td>
                  <td style={{...td,color:'#10b981',fontWeight:700}}>{(r.quantityKg||0).toLocaleString()}</td>
                  <td style={td}>ETB {r.estimatedPricePerKg}</td>
                  <td style={{...td,color:'#f59e0b',fontWeight:700}}>ETB {(r.totalEstimated||0).toLocaleString()}</td>
                  <td style={td}><Badge status={r.supplierStatus||'PENDING'}/></td>
                  <td style={td}><Badge status={r.status}/></td>
                  <td style={td}>
                    {r.status==='PENDING' && r.supplierStatus==='ACCEPTED' && (
                      <button onClick={()=>approve(r.id)} style={{ padding:'4px 10px', fontSize:10, fontWeight:700, borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,.12)', color:'#10b981', cursor:'pointer' }}>✅ Approve</button>
                    )}
                    {r.status==='PENDING' && r.supplierStatus!=='ACCEPTED' && (
                      <span style={{ fontSize:10, color:'var(--text-muted)', fontStyle:'italic' }}>Awaiting supplier</span>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
      <PurchaseRequestForm 
        open={open} 
        onClose={() => setOpen(false)} 
        onSuccess={handleFormSuccess}
      />
    </div>
  );
}
